// The bell and Settings → Notifications against backend-kit's
// `/notifications` routes (faked here): what the badge says, what opening
// a row and "Mark all as read" send, that a refused change is put back, and
// that only the channels the server delivers are offered.
import assert from './support/assert.mjs'
import test, { after, afterEach } from 'node:test'
import { button, closeDom, loadModule, mount, settle } from './support/dom.mjs'

const {
  NotificationBell,
  NotificationPreferences,
  useNotificationInbox,
  unreadBadge,
  notificationAge,
  AppScaffold,
} = await loadModule('/dist/v2.js')
const { h, effectScope } = await import('vue')

after(closeDom)

const NOW = new Date('2026-11-22T12:00:00Z')

function row(id, minutesAgo, fields = {}) {
  return {
    id,
    event: 'maintenance.due',
    title: `Entry ${id}`,
    body: 'Due today',
    url: `/things/${id}`,
    workspace_id: null,
    created_at: new Date(NOW.getTime() - minutesAgo * 60_000).toISOString(),
    read_at: null,
    ...fields,
  }
}

/** backend-kit's notification routes over a list of rows, recording calls. */
function backend(rows, { unread = rows.filter(r => !r.read_at).length, refuse = [] } = {}) {
  const calls = []
  return {
    calls,
    posted: () => calls.filter(([method]) => method === 'POST').map(([, path, body]) => [path, body]),
    async get(path) {
      calls.push(['GET', path])
      if (path.endsWith('/unread-count')) return { unread }
      return { items: rows, next_cursor: null }
    },
    async post(path, body) {
      calls.push(['POST', path, body])
      if (refuse.some(part => path.includes(part))) throw new Error('refused')
      if (path.endsWith('/read-all')) return { updated: 1 }
      return undefined
    },
  }
}

let mounted
let scope
afterEach(async () => {
  mounted?.unmount()
  mounted = undefined
  scope?.stop()
  scope = undefined
  await settle()
})

function inboxFor(api, extra = {}) {
  scope = effectScope()
  return scope.run(() => useNotificationInbox({ api, pollMs: 3_600_000, ...extra }))
}

test('the badge is empty at none and stops at 9+', () => {
  assert.deepEqual([0, 1, 9, 10, 250, -1].map(unreadBadge), ['', '1', '9', '9+', '9+', ''])
})

test('a notification\'s age reads in words, just now under a minute', () => {
  assert.equal(notificationAge(new Date(NOW.getTime() - 20_000).toISOString(), NOW, 'en'), 'just now')
  assert.equal(notificationAge(new Date(NOW.getTime() - 5 * 60_000).toISOString(), NOW, 'en'), '5 minutes ago')
  assert.equal(notificationAge(new Date(NOW.getTime() - 26 * 3600_000).toISOString(), NOW, 'en'), 'yesterday')
})

test('the bell says how many are unread, to the eye and to a screen reader', async () => {
  const api = backend([], { unread: 12 })
  const inbox = inboxFor(api)
  mounted = mount(NotificationBell, { inbox, now: NOW })
  await settle()
  const bell = document.querySelector('.ik-notification-bell__button')
  assert.equal(bell.getAttribute('aria-label'), 'Notifications, 12 unread')
  assert.equal(bell.textContent.trim(), '9+')
})

test('opening a row marks it read, closes the panel and goes to its link', async () => {
  const api = backend([row('a', 2), row('b', 90, { read_at: NOW.toISOString() })])
  const went = []
  const inbox = inboxFor(api, { navigate: path => went.push(path) })
  mounted = mount(NotificationBell, { inbox, now: NOW })
  await settle()
  document.querySelector('.ik-notification-bell__button').click()
  await settle()
  const rows = [...document.querySelectorAll('.ik-notification-list__row')]
  assert.equal(rows.length, 2)
  assert.ok(rows[0].classList.contains('ik-notification-list__row--unread'))
  rows[0].querySelector('.ik-notification-list__open').click()
  await settle()
  assert.deepEqual(went, ['/things/a'])
  assert.deepEqual(api.posted(), [['/notifications/a/read', undefined]])
  assert.equal(inbox.unread.value, 0)
  assert.equal(document.querySelector('.ik-notification-list'), null)
})

test('mark all as read sends the newest row it showed, so a later one stays unread', async () => {
  const api = backend([row('new', 1), row('old', 30)])
  const inbox = inboxFor(api)
  await inbox.load()
  await inbox.markAllRead()
  assert.deepEqual(api.posted(), [['/notifications/read-all', { up_to: 'new' }]])
  assert.ok(inbox.items.value.every(item => item.read_at))
})

test('a read change the server refuses is put back, count and all', async () => {
  const api = backend([row('a', 2)], { refuse: ['/read'] })
  const inbox = inboxFor(api)
  await inbox.load()
  assert.equal(inbox.unread.value, 1)
  await inbox.setRead(inbox.items.value[0], true)
  assert.equal(inbox.items.value[0].read_at, null)
  assert.equal(inbox.unread.value, 1)
})

test('the empty panel says so', async () => {
  const inbox = inboxFor(backend([]))
  mounted = mount(NotificationBell, { inbox, now: NOW })
  await settle()
  document.querySelector('.ik-notification-bell__button').click()
  await settle()
  assert.match(document.querySelector('.ik-notification-list').textContent, /Nothing yet/)
  assert.equal(button('Mark all as read'), undefined)
})

function prefsApi({ pushAvailable, ntfy = null, ntfyAnswer = { sent: true } }) {
  const puts = []
  const posts = []
  let state = {
    events: [
      { key: 'maintenance.due', label: 'Maintenance due', description: '', channels: { inbox: true, push: false } },
    ],
    channels: [
      { key: 'inbox', label: 'In app', available: true },
      { key: 'push', label: 'Push', available: pushAvailable },
    ],
    quiet_hours: { from: null, to: null, time_zone: 'Europe/Kyiv' },
    ntfy,
  }
  return {
    puts,
    posts,
    async get() { return state },
    async post(path, body) {
      posts.push([path, body])
      if (ntfyAnswer instanceof Error) throw ntfyAnswer
      return ntfyAnswer
    },
    async put(path, body) {
      puts.push([path, body])
      state = structuredClone(state)
      for (const [key, channels] of Object.entries(body.events ?? {})) {
        Object.assign(state.events.find(event => event.key === key).channels, channels)
      }
      if (body.quiet_hours) state.quiet_hours = body.quiet_hours
      return state
    },
  }
}

test('settings offer only the channels this server delivers', async () => {
  mounted = mount(NotificationPreferences, { api: prefsApi({ pushAvailable: false }) })
  await settle()
  const labels = [...document.querySelectorAll('.ik-notification-prefs__channels label')].map(l => l.textContent.trim())
  assert.deepEqual(labels, ['In app'])
})

test('a ticked channel saves that one choice at once', async () => {
  const api = prefsApi({ pushAvailable: true })
  mounted = mount(NotificationPreferences, { api })
  await settle()
  const boxes = [...document.querySelectorAll('.ik-notification-prefs__channels input[type="checkbox"]')]
  assert.equal(boxes.length, 2)
  boxes[1].click()
  await settle()
  assert.deepEqual(api.puts, [['/notifications/preferences', { events: { 'maintenance.due': { push: true } } }]])
})

test('the shell shows its actions beside the account block only when given some', async () => {
  const shell = (slots) => mount({
    render: () => h(AppScaffold, { authenticated: true, nav: [], brandName: 'Testinator' }, slots),
  })
  mounted = shell({ default: () => h('p', 'page') })
  await settle()
  assert.equal(document.querySelector('.ik-app__actions'), null)
  mounted.unmount()
  mounted = shell({ default: () => h('p', 'page'), actions: () => h('button', { class: 'bell' }, 'bell') })
  await settle()
  assert.ok(document.querySelector('.ik-app__actions .bell'))
})

const TOPIC = {
  server: 'https://ntfy.example',
  topic: 'thinginator-0123456789abcdef01234567',
  subscribe_url: 'https://ntfy.example/thinginator-0123456789abcdef01234567',
}

test('settings show the caller their own ntfy topic to subscribe to, and nothing when ntfy is off', async () => {
  mounted = mount(NotificationPreferences, { api: prefsApi({ pushAvailable: false, ntfy: TOPIC }) })
  await settle()
  const group = document.querySelector('.ik-notification-prefs__ntfy')
  assert.ok(group, 'the ntfy group is shown')
  assert.match(group.textContent, /thinginator-0123456789abcdef01234567/)
  assert.match(group.textContent, /ntfy\.example/)
  const open = group.querySelector('a[href]')
  assert.equal(open.getAttribute('href'), TOPIC.subscribe_url)
  assert.equal(open.getAttribute('target'), '_blank')
  assert.match(open.getAttribute('rel'), /noopener/)
  mounted.unmount()
  mounted = mount(NotificationPreferences, { api: prefsApi({ pushAvailable: false }) })
  await settle()
  assert.equal(document.querySelector('.ik-notification-prefs__ntfy'), null)
})

test('Send test asks the server to publish to the topic and says whether it went', async () => {
  const api = prefsApi({ pushAvailable: false, ntfy: TOPIC })
  mounted = mount(NotificationPreferences, { api })
  await settle()
  button('Send test').click()
  await settle()
  assert.deepEqual(api.posts, [['/notifications/ntfy/test', undefined]])
  assert.match(document.querySelector('.ik-notification-prefs__ntfy').textContent, /Sent/)
  mounted.unmount()
  mounted = mount(NotificationPreferences, { api: prefsApi({ pushAvailable: false, ntfy: TOPIC, ntfyAnswer: { sent: false } }) })
  await settle()
  button('Send test').click()
  await settle()
  assert.match(document.querySelector('.ik-notification-prefs__ntfy').textContent, /did not take it/)
})

test('a refused save puts the box back the way it was saved', async () => {
  const api = prefsApi({ pushAvailable: true })
  api.put = async () => { throw new Error('refused') }
  mounted = mount(NotificationPreferences, { api })
  await settle()
  const push = () => document.querySelectorAll('.ik-notification-prefs__channels input[type="checkbox"]')[1]
  assert.equal(push().checked, false)
  push().click()
  await settle()
  assert.equal(push().checked, false, 'the refused tick is undone')
  const quiet = () => document.querySelector('input[role="switch"]')
  quiet().click()
  await settle()
  assert.equal(quiet().checked, false, 'the refused quiet hours switch is undone')
})

test('without a router, opening a row marks it read before the page goes', async () => {
  let release
  const order = []
  const api = backend([row('a', 2)])
  const post = api.post.bind(api)
  api.post = async (path, body) => {
    await new Promise(resolve => { release = resolve })
    order.push('read sent')
    return post(path, body)
  }
  const inbox = inboxFor(api, { fullNavigation: url => order.push(`went ${url}`) })
  await inbox.load()
  const opening = inbox.open(inbox.items.value[0])
  await settle()
  assert.deepEqual(order, [], 'nothing leaves before the read is answered')
  release()
  await opening
  assert.deepEqual(order, ['read sent', 'went /things/a'])
})

test('Escape still closes the panel after Mark all as read took the focus with it', async () => {
  const inbox = inboxFor(backend([row('a', 2), row('b', 3)]))
  mounted = mount(NotificationBell, { inbox, now: NOW })
  await settle()
  document.querySelector('.ik-notification-bell__button').click()
  await settle()
  button('Mark all as read').focus()
  button('Mark all as read').click()
  await settle()
  assert.equal(button('Mark all as read'), undefined)
  document.body.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape', bubbles: true }))
  await settle()
  assert.equal(document.querySelector('.ik-notification-list'), null, 'the panel closed')
})
