// Account and workspace pictures with no `provideAccountAvatars` in the app:
// backend-kit serves them only with the API's credentials, which an <img>
// cannot send. The API context the app already makes owns the images they
// load through, so an app that never wires them still shows its pictures,
// and signing out releases them. An explicit provider still wins, and a
// picture on another site is shown as it is.
import assert from './support/assert.mjs'
import test, { after, afterEach, beforeEach } from 'node:test'
import { closeDom, loadModule, mount, settle } from './support/dom.mjs'

const { AccountAvatar, WorkspaceAvatar, createAuthedImages, provideAccountAvatars } = await loadModule('/dist/v2.js')
const { createInatorApiContext } = await loadModule('/dist/api.js')
const { defineComponent, h } = await import('vue')
after(closeDom)

let made
let revoked
let mounted
beforeEach(() => {
  made = 0
  revoked = []
  URL.createObjectURL = () => `blob:avatar-${made++}`
  URL.revokeObjectURL = (url) => { revoked.push(url) }
})
afterEach(async () => {
  mounted?.unmount()
  mounted = undefined
  await settle()
  document.body.innerHTML = ''
})

function storage() {
  const values = new Map()
  return {
    getItem: key => values.get(key) ?? null,
    setItem: (key, value) => values.set(key, value),
    removeItem: key => values.delete(key),
  }
}

/**
 * An API context on a fetch that behaves as backend-kit's picture routes do:
 * the bytes with `Authorization: Bearer <token>`, 401 without. Records what
 * reached the network.
 */
function signedIn(token, { make = createInatorApiContext, images } = {}) {
  const requests = []
  const context = make({
    images,
    storageNamespace: `avatars-${token}`,
    storage: storage(),
    workspaceStorage: storage(),
    authExpiry: false,
    // No other tabs here, and an open channel would keep the test process alive.
    browserSession: { crossTab: false },
    fetch: async (input, init = {}) => {
      const authorization = new Headers(init.headers).get('authorization')
      requests.push({ url: String(input), authorization })
      if (authorization !== `Bearer ${token}`) return new Response('', { status: 401 })
      return new Response(new Blob(['webp'], { type: 'image/webp' }), { status: 200, headers: { 'content-type': 'image/webp' } })
    },
  })
  context.setTokensFromResponse({ access_token: token })
  return { context, requests }
}

function render(content, setup = () => {}) {
  mounted = mount(defineComponent({
    setup() {
      setup()
      return () => content()
    },
  }))
}

const pictures = () => [...document.querySelectorAll('.ik-avatar img')].map(img => img.getAttribute('src'))

test('with no provider, the API context the app made loads account and workspace pictures with its credentials', async () => {
  const { context, requests } = signedIn('only-token')
  assert.ok(context.images, 'the context hands out its images for photos as well')
  render(() => [
    h(AccountAvatar, { name: 'Misaka Mikoto', url: '/api/avatars/u1/0123456789abcdef' }),
    h(WorkspaceAvatar, { name: 'Home', url: '/api/workspaces/7/avatar/fedcba9876543210' }),
  ])
  await settle()
  assert.deepEqual(requests, [
    { url: '/api/avatars/u1/0123456789abcdef', authorization: 'Bearer only-token' },
    { url: '/api/workspaces/7/avatar/fedcba9876543210', authorization: 'Bearer only-token' },
  ])
  assert.deepEqual(pictures(), ['blob:avatar-0', 'blob:avatar-1'])
})

test("signing out releases the pictures the context's images hold", async () => {
  const { context } = signedIn('sign-out-token')
  render(() => h(AccountAvatar, { name: 'Misaka Mikoto', url: '/api/avatars/u1/0123456789abcdef' }))
  await settle()
  assert.deepEqual(pictures(), ['blob:avatar-0'])
  assert.deepEqual(revoked, [])

  context.clearTokens()
  await settle()
  assert.deepEqual(revoked, ['blob:avatar-0'])
})

test('with several contexts the last one made loads the pictures, and an explicit provider overrides it', async () => {
  const first = signedIn('first-token')
  const second = signedIn('second-token')

  render(() => h(AccountAvatar, { name: 'Misaka Mikoto', url: '/api/avatars/u1/0123456789abcdef' }))
  await settle()
  assert.deepEqual(first.requests, [])
  assert.deepEqual(second.requests.map(r => r.authorization), ['Bearer second-token'])
  mounted.unmount()
  mounted = undefined

  const provided = []
  const own = createAuthedImages({
    request(path, options) {
      provided.push([path, options.responseType])
      return Promise.resolve(new Blob(['webp']))
    },
  })
  render(
    () => h(AccountAvatar, { name: 'Misaka Mikoto', url: '/api/avatars/u2/0123456789abcdef' }),
    () => provideAccountAvatars(own),
  )
  await settle()
  assert.deepEqual(provided, [['/avatars/u2/0123456789abcdef', 'blob']])
  assert.equal(second.requests.length, 1, 'the default images were not asked')
  assert.match(pictures()[0], /^blob:avatar-/)
})

test("a picture on another site (an SSO account's avatar_url) is shown as it is, without our credentials", async () => {
  const { requests } = signedIn('off-site-token')
  const offSite = 'https://lh3.example-sso.test/a/picture=s96-c'
  render(() => [
    h(AccountAvatar, { name: 'Misaka Mikoto', url: offSite }),
    h(AccountAvatar, { name: 'Kuroko Shirai', url: '//cdn.example-sso.test/kuroko.png' }),
  ])
  await settle()
  assert.deepEqual(requests, [])
  assert.deepEqual(pictures(), [offSite, '//cdn.example-sso.test/kuroko.png'])
})

test("an app's own images pass a picture on another site through as well", async () => {
  const asked = []
  const images = createAuthedImages({
    request(path) {
      asked.push(path)
      return Promise.reject(new TypeError('Cross-origin requests require auth: false and workspace: false'))
    },
  })
  assert.equal(await images.objectUrl('https://lh3.example-sso.test/a/picture'), 'https://lh3.example-sso.test/a/picture')
  // The API's own address, absolute, still goes through the transport.
  await assert.rejects(images.objectUrl('http://localhost/api/avatars/u1/0123456789abcdef'))
  assert.equal(asked.length, 1)
})

test("the context's cache size is its images option: past it the oldest picture is released", async () => {
  signedIn('small-cache-token', { images: { maxCached: 1 } })
  render(() => [
    h(AccountAvatar, { name: 'Misaka Mikoto', url: '/api/avatars/u1/0123456789abcdef' }),
    h(AccountAvatar, { name: 'Kuroko Shirai', url: '/api/avatars/u2/0123456789abcdef' }),
  ])
  await settle()
  assert.deepEqual(revoked, ['blob:avatar-0'])
})

test('a context made from another copy of the kit (a bundler that splits the entries) is still the avatars\' default', async () => {
  // Node's own loader: a second instance of every dist module, beside the one
  // the components above were loaded from.
  const other = await import(new URL('../dist/api.js', import.meta.url))
  assert.notEqual(other.createInatorApiContext, createInatorApiContext)
  const { requests } = signedIn('other-copy-token', { make: other.createInatorApiContext })
  render(() => h(AccountAvatar, { name: 'Misaka Mikoto', url: '/api/avatars/u1/0123456789abcdef' }))
  await settle()
  assert.deepEqual(requests.map(r => r.authorization), ['Bearer other-copy-token'])
  assert.deepEqual(pictures(), ['blob:avatar-0'])
})
