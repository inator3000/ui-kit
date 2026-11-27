// `usePushNotifications` and `PushNotificationsRow`: what the backend kit's
// push routes are sent when a user turns a device's notifications on and
// off, and what the row tells them where the platform says no. The browser's
// Push API is faked: a push manager that hands out subscriptions bound to the
// key it was given, and a permission prompt with a chosen answer.
import assert from './support/assert.mjs'
import test, { after, afterEach, beforeEach } from 'node:test'
import vm from 'node:vm'
import { createHash } from 'node:crypto'
import { closeDom, loadModule, mount, settle } from './support/dom.mjs'
import { inatorPushServiceWorkerSource } from '../dist/vite.js'

const SERVER_KEY = new Uint8Array(65).map((_, index) => (index === 0 ? 4 : index))
const OTHER_KEY = new Uint8Array(65).map((_, index) => (index === 0 ? 4 : 200 - index))
const b64url = bytes => Buffer.from(bytes).toString('base64url')

const browser = {
  permission: 'default',
  answer: 'granted',
  prompts: 0,
  current: null,
  made: 0,
  unsubscribed: [],
  registered: [],
}

class FakeSubscription {
  constructor(key) {
    browser.made += 1
    this.endpoint = `https://fcm.googleapis.com/fcm/send/device-${browser.made}`
    this.options = { applicationServerKey: new Uint8Array(key).buffer, userVisibleOnly: true }
  }

  toJSON() {
    return { endpoint: this.endpoint, expirationTime: null, keys: { p256dh: 'BPublic', auth: 'secret' } }
  }

  async unsubscribe() {
    browser.unsubscribed.push(this.endpoint)
    if (browser.current === this) browser.current = null
    return true
  }
}

const registration = {
  pushManager: {
    getSubscription: async () => browser.current,
    subscribe: async ({ applicationServerKey }) => {
      browser.current = new FakeSubscription(applicationServerKey)
      return browser.current
    },
  },
}
const messageListeners = []
const serviceWorker = {
  register: async (url, options) => {
    browser.registered.push([url, options])
    return registration
  },
  ready: Promise.resolve(registration),
  addEventListener: (type, listener) => { if (type === 'message') messageListeners.push(listener) },
}
const FakeNotification = {
  get permission() { return browser.permission },
  requestPermission: () => {
    browser.prompts += 1
    browser.permission = browser.answer
    return Promise.resolve(browser.answer)
  },
}

function installPushApi() {
  Object.defineProperty(navigator, 'serviceWorker', { value: serviceWorker, configurable: true })
  window.PushManager = function PushManager() {}
  window.Notification = FakeNotification
  globalThis.Notification = FakeNotification
}
installPushApi()

const { usePushNotifications, PushNotificationsRow, PushDeviceList, pushSupport, pushDeviceName, registerPushServiceWorker, ApiError } = await loadModule('/dist/v2.js')
const { h } = await import('vue')
after(closeDom)

const sha256 = text => createHash('sha256').update(text).digest('hex')

function refusal(status, code) {
  const body = { detail: { code, message: code } }
  return new ApiError(new Response(JSON.stringify(body), { status }), code, body, 'POST')
}

/** The backend kit's push routes, recording what they were sent. */
function backend({ key = SERVER_KEY, refuse = null, removed = new Set(), devices = [] } = {}) {
  const calls = []
  return {
    calls,
    key,
    devices,
    posted: path => calls.filter(([method, at]) => method === 'POST' && at === path).map(([, , body]) => body),
    async get(path) {
      calls.push(['GET', path])
      if (path === '/push/devices') return this.devices.map(device => ({ ...device }))
      return { public_key: b64url(this.key) }
    },
    async post(path, body) {
      calls.push(['POST', path, body])
      if (refuse === path) throw new Error('The server is unavailable')
      if (path === '/push/subscribe' && body.resume && removed.has(body.endpoint)) {
        removed.delete(body.endpoint)
        throw refusal(409, 'push_subscription_removed')
      }
      if (path.endsWith('/test')) return { delivered: 1, failed: 0 }
      return undefined
    },
    async patch(path, body) {
      calls.push(['PATCH', path, body])
      const device = this.devices.find(item => path === `/push/devices/${item.id}`)
      device.name = body.name
      return { ...device }
    },
    async delete(path) {
      calls.push(['DELETE', path])
      this.devices = this.devices.filter(item => path !== `/push/devices/${item.id}`)
      return undefined
    },
  }
}

let mounted
beforeEach(() => {
  Object.assign(browser, { permission: 'default', answer: 'granted', prompts: 0, current: null, unsubscribed: [], registered: [] })
})
afterEach(async () => {
  mounted?.unmount()
  mounted = undefined
  await settle()
})

test('enable asks once, subscribes with the server key and gives the backend the subscription', async () => {
  const api = backend()
  const push = usePushNotifications({ api, immediate: false, devices: true })
  const enabling = push.enable()
  // Asked before enable() awaits anything: Safari shows the prompt only
  // inside the click that asked.
  assert.equal(browser.prompts, 1)
  assert.equal(await enabling, true)

  assert.equal(browser.prompts, 1)
  assert.deepEqual([...new Uint8Array(browser.current.options.applicationServerKey)], [...SERVER_KEY])
  const name = pushDeviceName()
  assert.deepEqual(api.posted('/push/subscribe'), [
    { endpoint: browser.current.endpoint, expirationTime: null, keys: { p256dh: 'BPublic', auth: 'secret' }, ...(name ? { name } : {}), resume: false },
  ])
  assert.equal(push.subscribed.value, true)
  assert.equal(push.deviceHash.value, sha256(browser.current.endpoint))
  assert.equal(push.permission.value, 'granted')
})

test('a refused permission subscribes nothing and tells the backend nothing', async () => {
  browser.answer = 'denied'
  const api = backend()
  const push = usePushNotifications({ api, immediate: false })
  assert.equal(await push.enable(), false)
  assert.equal(browser.current, null)
  assert.deepEqual(api.posted('/push/subscribe'), [])
  assert.equal(push.permission.value, 'denied')
  assert.equal(push.subscribed.value, false)
})

test('disable makes the backend forget the endpoint, then drops the browser subscription', async () => {
  const api = backend()
  const push = usePushNotifications({ api, immediate: false })
  await push.enable()
  const endpoint = browser.current.endpoint

  assert.equal(await push.disable(), true)
  assert.deepEqual(api.posted('/push/unsubscribe'), [{ endpoint }])
  assert.deepEqual(browser.unsubscribed, [endpoint])
  assert.equal(push.subscribed.value, false)
})

test('when the backend cannot forget it, the device stays subscribed and says why', async () => {
  const api = backend({ refuse: '/push/unsubscribe' })
  const push = usePushNotifications({ api, immediate: false })
  await push.enable()

  assert.equal(await push.disable(), false)
  assert.notEqual(browser.current, null)
  assert.deepEqual(browser.unsubscribed, [])
  assert.equal(push.subscribed.value, true)
  assert.equal(push.error.value, 'The server is unavailable')
})

test('on start a granted device re-sends its subscription, so a pruned one comes back', async () => {
  const first = backend()
  await usePushNotifications({ api: first, immediate: false }).enable()
  const endpoint = browser.current.endpoint

  const api = backend()
  const push = usePushNotifications({ api, devices: true })
  await settle()
  assert.deepEqual(api.posted('/push/subscribe').map(body => [body.endpoint, body.resume]), [[endpoint, true]])
  assert.equal(push.subscribed.value, true)
})

test('on start a device removed from another device stays off and drops its subscription', async () => {
  await usePushNotifications({ api: backend(), immediate: false }).enable()
  const endpoint = browser.current.endpoint

  const api = backend({ removed: new Set([endpoint]) })
  const push = usePushNotifications({ api, devices: true })
  await settle()
  assert.deepEqual(browser.unsubscribed, [endpoint])
  assert.equal(browser.current, null)
  assert.equal(push.subscribed.value, false)
  assert.equal(push.deviceHash.value, null)
  assert.equal(push.error.value, null)

  // Turning it on again there is the user's choice: a new subscription, no resume.
  assert.equal(await push.enable(), true)
  assert.equal(api.posted('/push/subscribe').at(-1).resume, false)
  assert.equal(push.subscribed.value, true)
})

test('a test from a device that lost its subscription sends nothing and says so', async () => {
  const api = backend()
  const push = usePushNotifications({ api, immediate: false })
  await push.enable()
  browser.current = null
  assert.equal(await push.sendTest(), null)
  assert.deepEqual(api.posted('/push/test'), [])
  assert.equal(push.subscribed.value, false)
  assert.match(push.error.value, /does not get notifications/)
})

test('the subscription it sends names the device by its browser and system', async () => {
  const realAgent = navigator.userAgent
  Object.defineProperty(navigator, 'userAgent', { value: 'Mozilla/5.0 (Linux; Android 14; Pixel 8) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0.0.0 Mobile Safari/537.36', configurable: true })
  try {
    const api = backend()
    await usePushNotifications({ api, immediate: false, devices: true }).enable()
    assert.equal(api.posted('/push/subscribe')[0].name, 'Chrome · Android')
  } finally {
    Object.defineProperty(navigator, 'userAgent', { value: realAgent, configurable: true })
  }
})

test('without devices the subscription is the body a backend before the device list accepts', async () => {
  const realAgent = navigator.userAgent
  Object.defineProperty(navigator, 'userAgent', { value: 'Mozilla/5.0 (Linux; Android 14; Pixel 8) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0.0.0 Mobile Safari/537.36', configurable: true })
  try {
    const api = backend()
    await usePushNotifications({ api, immediate: false }).enable()
    usePushNotifications({ api })
    await settle()
    // backend-kit before 2.9.0 refuses any other field with 422.
    for (const body of api.posted('/push/subscribe')) assert.deepEqual(Object.keys(body).sort(), ['endpoint', 'expirationTime', 'keys'])
    assert.equal(api.posted('/push/subscribe').length, 2)
  } finally {
    Object.defineProperty(navigator, 'userAgent', { value: realAgent, configurable: true })
  }
})

test('a device names itself by its browser and system', () => {
  const agents = {
    'Mozilla/5.0 (Linux; Android 14; Pixel 8) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0.0.0 Mobile Safari/537.36': 'Chrome · Android',
    'Mozilla/5.0 (Linux; Android 14; SM-S911B) AppleWebKit/537.36 (KHTML, like Gecko) SamsungBrowser/26.0 Chrome/122.0.0.0 Mobile Safari/537.36': 'Samsung Internet · Android',
    'Mozilla/5.0 (iPhone; CPU iPhone OS 18_1 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/18.1 Mobile/15E148 Safari/604.1': 'Safari · iOS',
    'Mozilla/5.0 (X11; Linux x86_64; rv:133.0) Gecko/20100101 Firefox/133.0': 'Firefox · Linux',
    'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0.0.0 Safari/537.36 Edg/131.0.0.0': 'Edge · Windows',
    'Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0.0.0 Safari/537.36': 'Chrome · macOS',
    'Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/18.1 Safari/605.1.15': 'Safari · macOS',
    'curl/8.5.0': null,
  }
  for (const [agent, name] of Object.entries(agents)) assert.equal(pushDeviceName(agent, 0), name, agent)
  // An iPad asks for the desktop site: a Mac with a touch screen.
  assert.equal(pushDeviceName('Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/18.1 Safari/605.1.15', 5), 'Safari · iPadOS')
})

test('on start a subscription made with an old server key is replaced by one with the new key', async () => {
  await usePushNotifications({ api: backend({ key: OTHER_KEY }), immediate: false }).enable()
  const stale = browser.current.endpoint

  const api = backend()
  usePushNotifications({ api })
  await settle()
  assert.deepEqual(browser.unsubscribed, [stale])
  assert.deepEqual([...new Uint8Array(browser.current.options.applicationServerKey)], [...SERVER_KEY])
  assert.deepEqual(api.posted('/push/subscribe').map(body => body.endpoint), [browser.current.endpoint])
})

test('on start without a permission nothing is registered or sent', async () => {
  const api = backend()
  const push = usePushNotifications({ api })
  await settle()
  assert.deepEqual(api.calls, [])
  assert.equal(push.subscribed.value, false)
})

test('a notification click hands a same-origin path to the router and ignores anything else', async () => {
  const visited = []
  await registerPushServiceWorker({ navigate: path => visited.push(path) })
  for (const listener of messageListeners) {
    listener({ data: { type: 'inator-push:navigate', url: `${window.location.origin}/coffee?brew=7` } })
    listener({ data: { type: 'inator-push:navigate', url: 'https://evil.example/coffee' } })
    listener({ data: { type: 'something-else', url: '/x' } })
  }
  assert.deepEqual(visited, ['/coffee?brew=7'])
})

test('a click in the service worker reaches the router through the page listener', async () => {
  const visited = []
  await registerPushServiceWorker({ navigate: path => visited.push(path) })
  const listeners = {}
  const page = { url: `${window.location.origin}/recipes`, focus: async () => {}, postMessage: data => messageListeners.forEach(listener => listener({ data })) }
  const self = {
    location: { origin: window.location.origin },
    addEventListener: (type, listener) => { listeners[type] = listener },
    clients: { matchAll: async () => [page], openWindow: async () => {} },
    registration: {},
  }
  vm.runInNewContext(inatorPushServiceWorkerSource(), { self, URL, Date })
  const work = []
  listeners.notificationclick({ notification: { data: { url: `${window.location.origin}/coffee` }, close() {} }, waitUntil: promise => work.push(promise) })
  await Promise.all(work)
  assert.deepEqual(visited, ['/coffee'])
})

function withoutPushApi(userAgent, run) {
  const realAgent = navigator.userAgent
  delete navigator.serviceWorker
  delete window.PushManager
  Object.defineProperty(navigator, 'userAgent', { value: userAgent, configurable: true })
  try {
    return run()
  } finally {
    Object.defineProperty(navigator, 'userAgent', { value: realAgent, configurable: true })
    installPushApi()
  }
}

const IPHONE = 'Mozilla/5.0 (iPhone; CPU iPhone OS 18_1 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/18.1 Mobile/15E148 Safari/604.1'

test('an iPhone tab is told to add the app to the Home Screen; another browser without push is unsupported', () => {
  assert.equal(withoutPushApi(IPHONE, pushSupport), 'needs-home-screen')
  assert.equal(withoutPushApi('Mozilla/5.0 (X11; Linux x86_64) Gecko/20100101 Firefox/60.0', pushSupport), 'unsupported')
  assert.equal(pushSupport(), 'supported')
})

const control = () => document.querySelector('[role="switch"]')
// The note is the switch's description, as a screen reader reads it.
const noteText = () => document.getElementById(control().getAttribute('aria-describedby'))?.textContent.trim()

test('the row turns the device on from the switch and offers no test of its own: the device list sends it', async () => {
  const api = backend()
  const push = usePushNotifications({ api, immediate: false })
  mounted = mount(PushNotificationsRow, { push })
  await settle()
  control().click()
  await settle()
  assert.equal(push.subscribed.value, true)
  assert.deepEqual([...document.querySelectorAll('button')].map(item => item.textContent.trim()), [])
  assert.deepEqual(api.posted('/push/test'), [])
})

test('the deprecated test still offers a test under the note once the device is on', async () => {
  const api = backend()
  const push = usePushNotifications({ api, immediate: false })
  mounted = mount(PushNotificationsRow, { push, test: true })
  await settle()
  assert.equal(document.querySelector(`label[for="${control().id}"]`)?.textContent.trim(), 'Notifications on this device')
  // Off and on the note is one line that says what the switch alone does not:
  // it is this browser's, each device turned on by itself. The row keeps its height.
  const offNote = noteText()
  assert.match(offNote, /each browser and phone/i)
  assert.equal(document.querySelector('.ik-push-row__test'), null)

  control().click()
  await settle()
  assert.equal(push.subscribed.value, true)
  assert.equal(control().checked, true)
  assert.equal(noteText(), offNote)

  document.querySelector('.ik-push-row__test button').click()
  await settle()
  // This browser's endpoint: the test reaches it, not the user's other devices.
  assert.deepEqual(api.posted('/push/test'), [{ endpoint: browser.current.endpoint }])
  assert.equal(document.querySelector('.ik-push-row__tested').textContent.trim(), 'Sent. It should arrive in a moment.')
})

test('the row locks the switch and says why when the browser blocked notifications', async () => {
  browser.permission = 'denied'
  const push = usePushNotifications({ api: backend() })
  mounted = mount(PushNotificationsRow, { push, labels: { denied: 'Сповіщення заблоковані.' } })
  await settle()
  assert.equal(control().disabled, true)
  assert.equal(noteText(), 'Сповіщення заблоковані.')
})

test('the row in an iPhone tab locks the switch and explains the Home Screen', async () => {
  const push = withoutPushApi(IPHONE, () => usePushNotifications({ api: backend() }))
  mounted = mount({ render: () => h(PushNotificationsRow, { push }) })
  await settle()
  assert.equal(push.support, 'needs-home-screen')
  assert.equal(control().disabled, true)
  assert.match(noteText(), /Home Screen/)
})

// --- the device list ---------------------------------------------------------

const DAY = 86_400_000
const rows = () => [...document.querySelectorAll('.ik-push-devices__row')]
// Each piece of text once, spaced as a reader hears them.
function rowText(row) {
  const walker = document.createTreeWalker(row, 4)
  const words = []
  while (walker.nextNode()) if (walker.currentNode.textContent.trim()) words.push(walker.currentNode.textContent.trim())
  return words.join(' ')
}
const button = (row, words) => [...row.querySelectorAll('button')].find(item => item.textContent.trim() === words || item.getAttribute('aria-label')?.startsWith(words))

async function listWithThisDevice(extra = {}) {
  const api = backend(extra)
  const push = usePushNotifications({ api, immediate: false, devices: true })
  await push.enable()
  const now = Date.now()
  api.devices = [
    { id: 'laptop', name: 'Firefox · Linux', created_at: new Date(now - 3 * DAY).toISOString(), last_sent_at: null, endpoint_sha256: sha256('https://updates.push.services.mozilla.com/x') },
    { id: 'phone', name: 'Chrome · Android', created_at: new Date(now - 3 * DAY).toISOString(), last_sent_at: new Date(now).toISOString(), endpoint_sha256: sha256(browser.current.endpoint) },
  ]
  mounted = mount(PushDeviceList, { push })
  await settle()
  return { api, push }
}

test('the list marks this device and tells when each was added and last sent', async () => {
  await listWithThisDevice()
  const [first, second] = rows()
  assert.match(rowText(first), /^Chrome · Android This device Added 3 days ago · last sent today/)
  assert.match(rowText(second), /^Firefox · Linux Added 3 days ago · nothing sent yet/)
  assert.doesNotMatch(rowText(second), /This device/)
})

test('a device test goes to that device alone', async () => {
  const { api } = await listWithThisDevice()
  const laptop = rows().find(row => row.dataset.deviceId === 'laptop')
  button(laptop, 'Send test').click()
  await settle()
  assert.deepEqual(api.posted('/push/devices/laptop/test'), [undefined])
  assert.deepEqual(api.posted('/push/test'), [])
  assert.match(rowText(rows().find(row => row.dataset.deviceId === 'laptop')), /Sent\./)
})

test('this device is sent a test from its row in the list', async () => {
  const { api } = await listWithThisDevice()
  const phone = rows().find(row => row.dataset.deviceId === 'phone')
  button(phone, 'Send test').click()
  await settle()
  assert.deepEqual(api.posted('/push/devices/phone/test'), [undefined])
  assert.deepEqual(api.posted('/push/devices/laptop/test'), [])
  assert.match(rowText(rows().find(row => row.dataset.deviceId === 'phone')), /This device.*Sent\./)
})

test('removing another device asks first and removes it on the backend only', async () => {
  const realConfirm = window.confirm
  const asked = []
  window.confirm = message => { asked.push(message); return true }
  try {
    const { api, push } = await listWithThisDevice()
    button(rows().find(row => row.dataset.deviceId === 'laptop'), 'Remove').click()
    await settle()
    assert.match(asked[0], /^Remove Firefox · Linux\?/)
    assert.deepEqual(api.calls.filter(([method]) => method === 'DELETE'), [['DELETE', '/push/devices/laptop']])
    assert.deepEqual(rows().map(row => row.dataset.deviceId), ['phone'])
    assert.equal(push.subscribed.value, true)
    assert.deepEqual(browser.unsubscribed, [])
  } finally {
    window.confirm = realConfirm
  }
})

test('removing this device turns its notifications off as the switch does', async () => {
  const { api, push } = await listWithThisDevice()
  const endpoint = browser.current.endpoint
  button(rows().find(row => row.dataset.deviceId === 'phone'), 'Remove').click()
  await settle()
  assert.deepEqual(api.posted('/push/unsubscribe'), [{ endpoint }])
  assert.deepEqual(browser.unsubscribed, [endpoint])
  assert.equal(push.subscribed.value, false)
  assert.deepEqual(api.calls.filter(([method]) => method === 'DELETE'), [])
})

test('the list refuses a push made without devices: a removal there would undo itself', async () => {
  const api = backend()
  const push = usePushNotifications({ api, immediate: false })
  await push.enable()
  const warn = console.warn
  const warned = []
  console.warn = message => warned.push(message)
  try {
    mounted = mount(PushDeviceList, { push })
    await settle()
  } finally {
    console.warn = warn
  }
  assert.equal(push.devices, false)
  assert.deepEqual(api.calls.filter(([method, path]) => method === 'GET' && path === '/push/devices'), [])
  assert.match(document.querySelector('.ik-push-devices').textContent, /not available/)
  assert.match(warned[0], /devices: true/)
})

test('a list that cannot load says so and loads again on Try again; an empty one says no device', async () => {
  const api = backend()
  const push = usePushNotifications({ api, immediate: false, devices: true })
  const listed = api.get.bind(api)
  let down = true
  api.get = async path => {
    if (path === '/push/devices' && down) {
      api.calls.push(['GET', path])
      throw new Error('The server is unavailable')
    }
    return listed(path)
  }
  mounted = mount(PushDeviceList, { push })
  await settle()
  const empty = () => document.querySelector('.ik-push-devices').textContent
  assert.match(empty(), /The server is unavailable/)
  const retry = [...document.querySelectorAll('.ik-push-devices button')].find(item => item.textContent.trim() === 'Try again')
  down = false
  retry.click()
  await settle()
  assert.equal(api.calls.filter(([method, path]) => method === 'GET' && path === '/push/devices').length, 2)
  assert.match(empty(), /No device gets notifications yet\./)
  assert.equal(document.querySelector('.ik-push-devices button'), null)
})

test('a device is renamed in its row', async () => {
  const { api } = await listWithThisDevice()
  button(rows().find(row => row.dataset.deviceId === 'laptop'), 'Rename').click()
  await settle()
  const input = document.querySelector('.ik-push-devices__rename input')
  assert.equal(document.activeElement, input)
  input.value = 'Work laptop'
  input.dispatchEvent(new window.Event('input'))
  input.closest('form').requestSubmit()
  await settle()
  assert.deepEqual(api.calls.filter(([method]) => method === 'PATCH'), [['PATCH', '/push/devices/laptop', { name: 'Work laptop' }]])
  assert.match(rowText(rows().find(row => row.dataset.deviceId === 'laptop')), /^Work laptop Added/)
})
