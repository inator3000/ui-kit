// The push service worker an application gets from `inatorPushServiceWorker()`
// (`@inator3000/ui-kit/vite`): the script the plugin writes is run here against a
// fake service-worker global, with the backend kit's messages
// (`inator_backend_kit.push`: `{"type": "show" | "withdraw", ...}`).
import assert from './support/assert.mjs'
import { mkdtemp, readFile, rm, writeFile } from 'node:fs/promises'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import test, { after } from 'node:test'
import vm from 'node:vm'
import { build } from 'vite'
import { inatorPushServiceWorker, inatorPushServiceWorkerSource } from '../dist/vite.js'

const ORIGIN = 'https://cookinator.example'

/** A service-worker global: notifications on screen, windows, listeners. */
function worker(options = {}, { ignoreTagFilter = false } = {}) {
  const listeners = {}
  const shown = []
  const windows = []
  const opened = []
  const self = {
    location: { origin: ORIGIN },
    addEventListener: (type, listener) => { listeners[type] = listener },
    skipWaiting: () => Promise.resolve(),
    registration: {
      async showNotification(title, init) {
        // A tag replaces the notification with the same tag, as browsers do.
        const at = init.tag ? shown.findIndex(n => n.tag === init.tag) : -1
        // An untagged notification's tag reads as "", as in browsers.
        const notification = { title, ...init, tag: init.tag ?? '', closed: false, close() { this.closed = true; shown.splice(shown.indexOf(this), 1) } }
        if (at >= 0) shown.splice(at, 1, notification)
        else shown.push(notification)
      },
      async getNotifications(filter = {}) {
        return shown.filter(n => ignoreTagFilter || !filter.tag || n.tag === filter.tag)
      },
    },
    clients: {
      claim: () => Promise.resolve(),
      matchAll: async () => windows,
      openWindow: async url => { opened.push(url) },
    },
  }
  vm.runInNewContext(inatorPushServiceWorkerSource(options), { self, URL, Date })

  async function dispatch(type, event) {
    const work = []
    listeners[type]({ ...event, waitUntil: promise => work.push(promise) })
    await Promise.all(work)
  }
  return {
    shown,
    windows,
    opened,
    push: message => dispatch('push', {
      data: message === undefined ? null : { json: () => (typeof message === 'string' ? JSON.parse(message) : message) },
    }),
    click: notification => dispatch('notificationclick', { notification }),
    window(url) {
      const client = { url, focused: false, messages: [], focus: async () => { client.focused = true }, postMessage: m => client.messages.push(m) }
      windows.push(client)
      return client
    },
  }
}

// Objects made inside the worker's context have its prototypes.
const plain = value => JSON.parse(JSON.stringify(value))

const show = (fields) => ({ v: 1, type: 'show', ...fields })

test('a show message puts the notification on screen with its tag and a same-origin click target', async () => {
  const sw = worker({ icon: '/icon-192.png' })
  await sw.push(show({ title: 'Coffee is ready', body: 'Lungo, 110 ml', tag: 'coffee', renotify: true, url: '/coffee', data: { brew: 7 } }))
  const [notification] = sw.shown
  assert.equal(notification.title, 'Coffee is ready')
  assert.equal(notification.body, 'Lungo, 110 ml')
  assert.equal(notification.tag, 'coffee')
  assert.equal(notification.renotify, true)
  assert.equal(notification.icon, '/icon-192.png')
  assert.deepEqual(plain(notification.data), { brew: 7, url: `${ORIGIN}/coffee` })
})

test('a message with the same tag replaces the notification instead of adding one', async () => {
  const sw = worker()
  await sw.push(show({ title: 'Brewing', tag: 'coffee' }))
  await sw.push(show({ title: 'Coffee is ready', tag: 'coffee' }))
  await sw.push(show({ title: 'Timer done', tag: 'timer-1' }))
  assert.deepEqual(sw.shown.map(n => n.title), ['Coffee is ready', 'Timer done'])
})

test('renotify without a tag is dropped, as the Notifications API refuses it', async () => {
  const sw = worker()
  await sw.push(show({ title: 'Refill water', renotify: true }))
  assert.equal(sw.shown[0].renotify, false)
})

for (const ignoreTagFilter of [false, true]) {
  test(`withdraw closes the notifications with exactly that tag${ignoreTagFilter ? ' (an engine that ignores the filter)' : ''}`, async () => {
    const sw = worker({}, { ignoreTagFilter })
    await sw.push(show({ title: 'Coffee is ready', tag: 'coffee' }))
    await sw.push(show({ title: 'Grounds full', tag: 'coffee-grounds' }))
    await sw.push(show({ title: 'Untagged' }))
    await sw.push({ v: 1, type: 'withdraw', tag: 'coffee' })
    assert.deepEqual(sw.shown.map(n => n.title), ['Grounds full', 'Untagged'])
  })
}

test('a withdraw without a tag, an empty push and a malformed one show and close nothing', async () => {
  const sw = worker()
  await sw.push(show({ title: 'Coffee is ready', tag: 'coffee' }))
  await sw.push(show({ title: 'Untagged' }))
  await sw.push({ v: 1, type: 'withdraw' })
  await sw.push({ v: 1, type: 'withdraw', tag: '' })
  await sw.push(undefined)
  await sw.push('{not json')
  await sw.push(show({ title: '' }))
  assert.deepEqual(sw.shown.map(n => n.title), ['Coffee is ready', 'Untagged'])
})

test('a click with no window of the app open opens one at the target', async () => {
  const sw = worker()
  await sw.click({ data: { url: `${ORIGIN}/coffee` }, close() {} })
  assert.deepEqual(sw.opened, [`${ORIGIN}/coffee`])
})

test('a click focuses an open window and asks it to go to the target', async () => {
  const sw = worker()
  const other = sw.window('https://elsewhere.example/')
  const app = sw.window(`${ORIGIN}/recipes`)
  let closed = false
  await sw.click({ data: { url: `${ORIGIN}/coffee` }, close() { closed = true } })
  assert.equal(closed, true)
  assert.equal(app.focused, true)
  assert.deepEqual(plain(app.messages), [{ type: 'inator-push:navigate', url: `${ORIGIN}/coffee` }])
  assert.equal(other.focused, false)
  assert.deepEqual(sw.opened, [])
})

test('a window already at the target is focused without a navigation', async () => {
  const sw = worker()
  sw.window(`${ORIGIN}/recipes`)
  const there = sw.window(`${ORIGIN}/coffee`)
  await sw.click({ data: { url: `${ORIGIN}/coffee` }, close() {} })
  assert.equal(there.focused, true)
  assert.deepEqual(there.messages, [])
})

test('a target on another origin is never opened; the click goes to the default page', async () => {
  const sw = worker({ defaultUrl: '/today' })
  await sw.push(show({ title: 'Coffee', url: 'https://evil.example/phish' }))
  assert.equal(sw.shown[0].data.url, `${ORIGIN}/today`)
  await sw.click({ data: { url: 'https://evil.example/phish' }, close() {} })
  assert.deepEqual(sw.opened, [`${ORIGIN}/today`])
})

const root = await mkdtemp(join(tmpdir(), 'inator-push-sw-'))
after(() => rm(root, { recursive: true, force: true }))
await writeFile(join(root, 'index.html'), '<script type="module" src="./main.js"></script>')
await writeFile(join(root, 'main.js'), 'document.title = "app"\n')

test('the build writes the worker at the site root under the configured name', async () => {
  const outDir = join(root, 'dist')
  await build({
    root,
    configFile: false,
    logLevel: 'silent',
    plugins: [inatorPushServiceWorker({ fileName: 'push-sw.js', icon: '/icon-192.png' })],
    build: { outDir, emptyOutDir: true },
  })
  const written = await readFile(join(outDir, 'push-sw.js'), 'utf8')
  assert.equal(written, inatorPushServiceWorkerSource({ icon: '/icon-192.png' }))
})

test('the dev server answers the worker path and passes everything else on', () => {
  let handler
  inatorPushServiceWorker().configureServer({ middlewares: { use: h => { handler = h } } })
  const response = { headers: {}, body: null, setHeader(name, value) { this.headers[name] = value }, end(body) { this.body = body } }
  let passed = 0
  handler({ url: '/sw.js?v=2' }, response, () => { passed += 1 })
  handler({ url: '/sw.json' }, { setHeader() {}, end() {} }, () => { passed += 1 })
  assert.match(response.headers['Content-Type'], /javascript/)
  assert.equal(response.body, inatorPushServiceWorkerSource())
  assert.equal(passed, 1)
})

test('a worker file name outside the site root is refused', () => {
  assert.throws(() => inatorPushServiceWorker({ fileName: '../sw.js' }), /site root/)
  assert.throws(() => inatorPushServiceWorker({ fileName: 'nested/sw.js' }), /site root/)
})
