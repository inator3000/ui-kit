// Images an API serves only with its credentials: createAuthedImages fetches
// them through the application's transport, useAuthedImage shows cached
// thumbnails and useOwnedObjectUrl holds one large original at a time.
import assert from './support/assert.mjs'
import test, { after, beforeEach } from 'node:test'
import { closeDom, loadModule, settle } from './support/dom.mjs'

const { createAuthedImages, useAuthedImage, useOwnedObjectUrl } = await loadModule('/src/v2/composables/useAuthedImage.ts')
const { effectScope, ref } = await import('vue')
after(closeDom)

let created
let revoked
beforeEach(() => {
  created = []
  revoked = []
  URL.createObjectURL = () => {
    const url = `blob:image-${created.length}`
    created.push(url)
    return url
  }
  URL.revokeObjectURL = (url) => { revoked.push(url) }
})

/** A transport double that records requests; `hold` keeps answers until released. */
function transport({ hold = false } = {}) {
  const requests = []
  const pending = []
  return {
    requests,
    /** Answer the held requests, the newest first with `newestFirst`. */
    release: ({ newestFirst = false } = {}) => {
      const held = pending.splice(0)
      ;(newestFirst ? held.reverse() : held).forEach(resolve => resolve(new Blob(['bytes'])))
    },
    request(path, options) {
      requests.push({ path, responseType: options?.responseType })
      if (!hold) return Promise.resolve(new Blob(['bytes']))
      return new Promise(resolve => pending.push(resolve))
    },
  }
}

test('an image URL under the API base is requested through the transport as a blob', async () => {
  const api = transport()
  const images = createAuthedImages(api, { baseUrl: '/api' })
  await images.blob('/api/things/t/photos/a/thumbnail')
  await images.blob('/files/elsewhere.jpg')
  assert.deepEqual(api.requests, [
    { path: '/things/t/photos/a/thumbnail', responseType: 'blob' },
    { path: '/files/elsewhere.jpg', responseType: 'blob' },
  ])
})

test('a thumbnail is fetched once however often it is shown', async () => {
  const api = transport()
  const images = createAuthedImages(api)
  const scope = effectScope()
  const [first, second] = scope.run(() => [
    useAuthedImage(images, () => '/api/photos/a/thumbnail'),
    useAuthedImage(images, ref('/api/photos/a/thumbnail')),
  ])
  await settle()
  assert.equal(first.value, 'blob:image-0')
  assert.equal(second.value, 'blob:image-0')
  assert.equal(api.requests.length, 1)
  scope.stop()
})

test('the cache releases the least recently used image past its size, and all on clear', async () => {
  const images = createAuthedImages(transport(), { maxCached: 2 })
  await images.objectUrl('/a')
  await images.objectUrl('/b')
  await images.objectUrl('/a')
  await images.objectUrl('/c')
  await settle()
  assert.deepEqual(revoked, ['blob:image-1'])
  images.clear()
  await settle()
  assert.deepEqual(revoked.sort(), ['blob:image-0', 'blob:image-1', 'blob:image-2'])
})

test('an original is released when the URL moves on and when its scope ends', async () => {
  const images = createAuthedImages(transport())
  const scope = effectScope()
  const url = ref('/api/photos/a/original')
  const src = scope.run(() => useOwnedObjectUrl(images, url))
  await settle()
  assert.equal(src.value, 'blob:image-0')

  url.value = '/api/photos/b/original'
  await settle()
  assert.deepEqual(revoked, ['blob:image-0'])
  assert.equal(src.value, 'blob:image-1')

  url.value = null
  await settle()
  assert.equal(src.value, '')

  url.value = '/api/photos/c/original'
  await settle()
  scope.stop()
  assert.deepEqual(revoked, ['blob:image-0', 'blob:image-1', 'blob:image-2'])
})

test('a slow earlier original never replaces the one the lightbox moved on to', async () => {
  const api = transport({ hold: true })
  const images = createAuthedImages(api)
  const scope = effectScope()
  const url = ref('/api/photos/a/original')
  const src = scope.run(() => useOwnedObjectUrl(images, url))
  url.value = '/api/photos/b/original'
  await settle()
  api.release()
  await settle()
  assert.equal(created.length, 1)
  assert.equal(src.value, created[0])
  scope.stop()
})

test('a slow earlier thumbnail never replaces the one shown after it', async () => {
  const api = transport({ hold: true })
  const images = createAuthedImages(api)
  const scope = effectScope()
  const url = ref('/api/photos/a/thumbnail')
  const src = scope.run(() => useAuthedImage(images, url))
  url.value = '/api/photos/b/thumbnail'
  await settle()
  // b answers first, then the earlier a.
  api.release({ newestFirst: true })
  await settle()
  // Both loaded (a stays cached), but b is the one shown.
  assert.equal(created.length, 2)
  assert.equal(src.value, created[0])
  scope.stop()
})

test('without an image source the URL is shown as it is', async () => {
  const scope = effectScope()
  const [thumb, original] = scope.run(() => [
    useAuthedImage(null, () => 'https://cdn.example/a.jpg'),
    useOwnedObjectUrl(undefined, () => 'https://cdn.example/a-full.jpg'),
  ])
  await settle()
  assert.equal(thumb.value, 'https://cdn.example/a.jpg')
  assert.equal(original.value, 'https://cdn.example/a-full.jpg')
  scope.stop()
  assert.deepEqual(revoked, [])
})
