// An app that builds its transport outside `createInatorApiContext` and
// never calls `provideAccountAvatars`: its avatars have nothing to load the
// API's pictures through. They show the initials rather than an <img> that
// can only answer 401, and in development and tests the kit says once what
// is missing. Its own file: no API context may have been made in this page.
import assert from './support/assert.mjs'
import test, { after, afterEach } from 'node:test'
import { closeDom, loadModule, mount, settle } from './support/dom.mjs'

const { AccountAvatar, WorkspaceAvatar } = await loadModule('/dist/v2.js')
const { defineComponent, h } = await import('vue')
after(closeDom)

let mounted
afterEach(async () => {
  mounted?.unmount()
  mounted = undefined
  await settle()
  document.body.innerHTML = ''
})

function render(content) {
  mounted = mount(defineComponent({ setup: () => () => content() }))
}

function capturingErrors() {
  const errors = []
  const original = console.error
  console.error = (...args) => { errors.push(args.map(String).join(' ')) }
  return { errors, restore: () => { console.error = original } }
}

// First: the once-per-page error must not have been spent yet.
test('a production build shows the initials without a word on the console', async () => {
  const captured = capturingErrors()
  const mode = process.env.NODE_ENV
  process.env.NODE_ENV = 'production'
  try {
    render(() => h(AccountAvatar, { name: 'Misaka Mikoto', url: '/api/avatars/u1/0123456789abcdef' }))
    await settle()
  } finally {
    if (mode === undefined) delete process.env.NODE_ENV
    else process.env.NODE_ENV = mode
    captured.restore()
  }
  assert.equal(document.querySelector('.ik-avatar img'), null)
  assert.deepEqual(captured.errors, [])
})

test('an API picture with no images shows the initials and names the fix once', async () => {
  const captured = capturingErrors()
  try {
    render(() => [
      h(AccountAvatar, { name: 'Misaka Mikoto', url: '/api/avatars/u1/0123456789abcdef' }),
      h(WorkspaceAvatar, { name: 'Home', url: '/api/workspaces/7/avatar/fedcba9876543210' }),
      h(AccountAvatar, { name: 'Kuroko Shirai', url: 'http://localhost/api/avatars/u2/0123456789abcdef' }),
    ])
    await settle()
    assert.equal(document.querySelector('.ik-avatar img'), null, 'no <img> that would answer 401')
    assert.equal(document.querySelectorAll('.ik-avatar__initials').length, 3, 'each shows its initials')
    mounted.unmount()
    render(() => h(AccountAvatar, { name: 'Misaka Mikoto', url: '/api/avatars/u3/0123456789abcdef' }))
    await settle()
  } finally {
    captured.restore()
  }
  assert.equal(captured.errors.length, 1)
  assert.match(captured.errors[0], /createInatorApiContext/)
  assert.match(captured.errors[0], /provideAccountAvatars/)
})

test('pictures that need no credentials are still shown as they are', async () => {
  const captured = capturingErrors()
  try {
    render(() => [
      h(AccountAvatar, { name: 'Misaka Mikoto', url: 'https://lh3.example-sso.test/a/picture' }),
      h(AccountAvatar, { name: 'Kuroko Shirai', url: '/static/kuroko.png' }),
    ])
    await settle()
  } finally {
    captured.restore()
  }
  assert.deepEqual(
    [...document.querySelectorAll('.ik-avatar img')].map(img => img.getAttribute('src')),
    ['https://lh3.example-sso.test/a/picture', '/static/kuroko.png'],
  )
  assert.deepEqual(captured.errors, [])
})
