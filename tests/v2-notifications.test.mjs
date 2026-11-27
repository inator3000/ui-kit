// The bell and Settings → Notifications against backend-kit's
// `/notifications` routes (faked here): what the badge says, what opening
// a row and "Mark all as read" send, that a refused change is put back, and
// that only the channels the server delivers are offered.
import assert from './support/assert.mjs'
import test, { after, afterEach } from 'node:test'
import { button, closeDom, loadModule, mount, settle, type } from './support/dom.mjs'

const {
  NotificationBell,
  NotificationList,
  NotificationPreferences,
  useNotificationInbox,
  unreadBadge,
  notificationAge,
  formatDateTime,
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

/**
 * backend-kit's notification routes over a list of rows, recording calls:
 * pages of `limit` rows behind a cursor, read state kept as the server
 * would (`unread` pins the count instead).
 */
function backend(rows, { unread, refuse = [] } = {}) {
  const calls = []
  let state = rows.slice()
  let held = null
  let heldNewest = null
  let failNewest = 0
  let failOlder = 0
  const mark = (ids, readAt) => {
    state = state.map(r => ids.includes(r.id) ? { ...r, read_at: readAt } : r)
  }
  return {
    calls,
    /** A notification arriving: the newest row. */
    arrive: (one) => { state = [one, ...state] },
    /** Hold the next newest-page answer (no cursor) until the returned function is called. */
    holdNewest: () => {
      let release
      heldNewest = new Promise((resolve) => { release = resolve })
      return () => release()
    },
    /** Refuse the next newest-page fetch. */
    failNewest: () => { failNewest += 1 },
    /** Refuse the next older-page fetch. */
    failOlder: () => { failOlder += 1 },
    /** Hold the next older page's answer until the returned function is called. */
    holdOlder: () => {
      let release
      held = new Promise((resolve) => { release = resolve })
      return () => release()
    },
    posted: () => calls.filter(([method]) => method === 'POST').map(([, path, body]) => [path, body]),
    async get(path) {
      calls.push(['GET', path])
      if (path.endsWith('/unread-count')) return { unread: unread ?? state.filter(r => !r.read_at).length }
      const query = new URLSearchParams(path.split('?')[1] ?? '')
      if (!query.get('cursor') && failNewest) {
        failNewest -= 1
        throw new Error('down')
      }
      if (!query.get('cursor') && heldNewest) {
        // The answer is what the server had when asked; it only arrives later.
        const answer = { items: state.slice(0, Number(query.get('limit') ?? 20)), next_cursor: null }
        answer.next_cursor = answer.items.length < state.length ? String(answer.items.length) : null
        const wait = heldNewest
        heldNewest = null
        await wait
        return answer
      }
      if (query.get('cursor') && failOlder) {
        failOlder -= 1
        throw new Error('down')
      }
      if (query.get('cursor') && held) {
        const wait = held
        held = null
        await wait
      }
      const from = Number(query.get('cursor') ?? 0)
      const to = from + Number(query.get('limit') ?? 20)
      return { items: state.slice(from, to), next_cursor: to < state.length ? String(to) : null }
    },
    async post(path, body) {
      calls.push(['POST', path, body])
      if (refuse.some(part => path.includes(part))) throw new Error('refused')
      const now = NOW.toISOString()
      if (path.endsWith('/read-all')) {
        const upTo = state.findIndex(r => r.id === body.up_to)
        mark(state.slice(upTo).filter(r => !r.read_at).map(r => r.id), now)
        return { updated: 1 }
      }
      const [, id, change] = path.match(/\/([^/]+)\/(read|unread)$/)
      mark([decodeURIComponent(id)], change === 'read' ? now : null)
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

test('the narrow age is the short one: 12m ago, 2h ago, yesterday', () => {
  const at = minutes => new Date(NOW.getTime() - minutes * 60_000).toISOString()
  assert.deepEqual(
    [at(12), at(120), at(26 * 60)].map(iso => notificationAge(iso, NOW, 'en', 'narrow')),
    ['12m ago', '2h ago', 'yesterday'],
  )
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
  assert.equal(rows.length, 1, 'Unread, the default tab, holds the unread one')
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
  assert.match(document.querySelector('.ik-notification-list').textContent, /No notifications/)
  assert.equal(named('Mark all as read'), undefined)
})

function prefsApi({ pushAvailable, ntfy = null, ntfyAnswer = { sent: true, error: null }, refuseNtfy = null }) {
  const puts = []
  const posts = []
  let state = {
    events: [
      { key: 'maintenance.due', label: 'Maintenance due', description: '', channels: { inbox: true, push: false } },
    ],
    channels: [
      { key: 'inbox', label: 'In app', available: true },
      { key: 'push', label: 'Push', available: pushAvailable },
      ...(ntfy ? [{ key: 'ntfy', label: 'ntfy', available: true }] : []),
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
      if (body.ntfy) {
        if (refuseNtfy) throw refuseNtfy
        const url = body.ntfy.url || null
        const tokenSet = url == null
          ? false
          : 'token' in body.ntfy ? Boolean(body.ntfy.token) : state.ntfy.token_set
        state.ntfy = { url, token_set: tokenSet }
      }
      return state
    },
  }
}

test('settings offer only the channels this server delivers', async () => {
  mounted = mount(NotificationPreferences, { api: prefsApi({ pushAvailable: false }) })
  await settle()
  const boxes = [...document.querySelectorAll('.ik-notification-prefs__channels input[type="checkbox"]')].map(box => box.getAttribute('aria-label'))
  assert.deepEqual(boxes, ['Maintenance due via App'])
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

test('the shell shows its actions only when given some', async () => {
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

const NTFY_GROUP = '.ik-notification-prefs__ntfy'
const topicInput = () => document.querySelector(`${NTFY_GROUP} input[type="url"]`)
const tokenInput = () => document.querySelector(`${NTFY_GROUP} input[type="password"]`)
const ntfyText = () => document.querySelector(NTFY_GROUP).textContent

test('the ntfy group shows the saved topic URL, the token only as Set, and nothing without ntfy', async () => {
  mounted = mount(NotificationPreferences, {
    api: prefsApi({ pushAvailable: false, ntfy: { url: 'https://ntfy.example.com/things', token_set: true } }),
  })
  await settle()
  assert.equal(topicInput().value, 'https://ntfy.example.com/things')
  assert.equal(tokenInput().value, '')
  assert.match(ntfyText(), /Set\b/)
  const open = document.querySelector(`${NTFY_GROUP} a[href]`)
  assert.equal(open.getAttribute('href'), 'https://ntfy.example.com/things')
  assert.equal(open.getAttribute('target'), '_blank')
  mounted.unmount()
  mounted = mount(NotificationPreferences, { api: prefsApi({ pushAvailable: false }) })
  await settle()
  assert.equal(document.querySelector(NTFY_GROUP), null)
})

test('Generate fills a random 24-character topic on ntfy.sh and saves nothing by itself', async () => {
  const api = prefsApi({ pushAvailable: false, ntfy: { url: null, token_set: false } })
  mounted = mount(NotificationPreferences, { api })
  await settle()
  button('Generate topic').click()
  await settle()
  const first = topicInput().value
  assert.match(first, /^https:\/\/ntfy\.sh\/[A-Za-z0-9]{24}$/)
  button('Generate topic').click()
  await settle()
  assert.notEqual(topicInput().value, first)
  assert.deepEqual(api.puts, [])
})

test('Save sends the topic URL, and the token only when one was typed or removed', async () => {
  const api = prefsApi({ pushAvailable: false, ntfy: { url: null, token_set: false } })
  mounted = mount(NotificationPreferences, { api })
  await settle()
  type(topicInput(), 'https://ntfy.example.com/things')
  await settle()
  button('Save').click()
  await settle()
  type(tokenInput(), 'tk_mine')
  await settle()
  button('Save').click()
  await settle()
  assert.equal(tokenInput().value, '', 'the typed token is not kept in the page')
  assert.match(ntfyText(), /Set\b/)
  button('Remove token').click()
  await settle()
  assert.deepEqual(api.puts.map(([, body]) => body), [
    { ntfy: { url: 'https://ntfy.example.com/things' } },
    { ntfy: { url: 'https://ntfy.example.com/things', token: 'tk_mine' } },
    { ntfy: { url: 'https://ntfy.example.com/things', token: null } },
  ])
  assert.doesNotMatch(ntfyText(), /Set\b/)
})

test('a refused topic URL says why and keeps what was typed', async () => {
  const refusal = Object.assign(new Error('The topic URL must use https'), {
    status: 400,
    detail: 'The topic URL must use https',
  })
  const api = prefsApi({ pushAvailable: false, ntfy: { url: null, token_set: false }, refuseNtfy: refusal })
  mounted = mount(NotificationPreferences, { api })
  await settle()
  type(topicInput(), 'http://ntfy.sh/mine')
  await settle()
  button('Save').click()
  await settle()
  assert.match(ntfyText(), /must use https/)
  assert.equal(topicInput().value, 'http://ntfy.sh/mine')
})

test('Send test saves a changed topic first, then publishes and says whether it went', async () => {
  const api = prefsApi({ pushAvailable: false, ntfy: { url: null, token_set: false } })
  mounted = mount(NotificationPreferences, { api })
  await settle()
  assert.equal(button('Send test').disabled, true, 'nothing to test without a topic')
  type(topicInput(), 'https://ntfy.sh/my-random-topic')
  await settle()
  button('Send test').click()
  await settle()
  assert.deepEqual(api.puts.map(([, body]) => body), [{ ntfy: { url: 'https://ntfy.sh/my-random-topic' } }])
  assert.deepEqual(api.posts, [['/notifications/ntfy/test', undefined]])
  assert.match(ntfyText(), /Sent/)
  mounted.unmount()
  mounted = mount(NotificationPreferences, {
    api: prefsApi({
      pushAvailable: false,
      ntfy: { url: 'https://ntfy.example.com/things', token_set: false },
      ntfyAnswer: { sent: false, error: 'ntfy refused it (401)' },
    }),
  })
  await settle()
  button('Send test').click()
  await settle()
  assert.match(ntfyText(), /did not take it/)
  assert.match(ntfyText(), /401/)
})

test('the ntfy boxes wait for a topic URL', async () => {
  const ntfyBox = () => document.querySelector('input[aria-label="Maintenance due via ntfy"]')
  mounted = mount(NotificationPreferences, { api: prefsApi({ pushAvailable: false, ntfy: { url: null, token_set: false } }) })
  await settle()
  assert.equal(ntfyBox().disabled, true)
  mounted.unmount()
  mounted = mount(NotificationPreferences, {
    api: prefsApi({ pushAvailable: false, ntfy: { url: 'https://ntfy.sh/mine', token_set: false } }),
  })
  await settle()
  assert.equal(ntfyBox().disabled, false)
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

test('Escape still closes the panel when the focused control went away and focus fell to the page', async () => {
  const inbox = inboxFor(backend([row('a', 2), row('b', 3)]))
  mounted = mount(NotificationBell, { inbox, now: NOW })
  await settle()
  document.querySelector('.ik-notification-bell__button').click()
  await settle()
  document.activeElement?.blur()
  document.body.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape', bubbles: true }))
  await settle()
  assert.equal(document.querySelector('.ik-notification-list'), null, 'the panel closed')
  assert.equal(document.activeElement, document.querySelector('.ik-notification-bell__button'), 'the bell has the focus back')
})

test('Try again after an older page failed fetches that page and keeps the rows shown', async () => {
  let olderFails = true
  const gets = []
  const api = {
    async get(path) {
      gets.push(path)
      if (path.endsWith('/unread-count')) return { unread: 3 }
      if (!path.includes('cursor=')) return { items: [row('a', 1), row('b', 2)], next_cursor: 'older' }
      if (olderFails) {
        olderFails = false
        throw new Error('down')
      }
      return { items: [row('c', 3)], next_cursor: null }
    },
    async post() { return undefined },
  }
  const inbox = inboxFor(api)
  await inbox.load()
  await inbox.loadMore()
  mounted = mount(NotificationList, { inbox })
  await settle()
  const shown = () => [...document.querySelectorAll('.ik-notification-list__row')].map(li => li.textContent)
  assert.equal(shown().length, 2, 'the rows already loaded stay in view beside the notice')
  button('Try again').click()
  await settle()
  assert.deepEqual(inbox.items.value.map(item => item.id), ['a', 'b', 'c'])
  assert.equal(shown().length, 3)
  assert.equal(button('Try again'), undefined, 'the notice is gone')
  assert.equal(gets.filter(path => !path.endsWith('/unread-count') && !path.includes('cursor=')).length, 1)
})

test('a ntfy Save waits for a channel save still on its way, so the older answer cannot undo it', async () => {
  const api = prefsApi({ pushAvailable: true, ntfy: { url: 'https://ntfy.sh/old', token_set: false } })
  const put = api.put.bind(api)
  let release
  const sent = []
  api.put = async (path, body) => {
    sent.push(Object.keys(body)[0])
    if (body.events) await new Promise(resolve => { release = resolve })
    return put(path, body)
  }
  mounted = mount(NotificationPreferences, { api })
  await settle()
  document.querySelectorAll('.ik-notification-prefs__channels input[type="checkbox"]')[1].click()
  await settle()
  type(topicInput(), 'https://ntfy.sh/new')
  await settle()
  button('Save').click()
  await settle()
  assert.deepEqual(sent, ['events'], 'the ntfy save is not sent while the channel save is out')
  release()
  await settle()
  assert.deepEqual(sent, ['events', 'ntfy'])
  assert.equal(topicInput().value, 'https://ntfy.sh/new')
  assert.equal(document.querySelector(`${NTFY_GROUP} a[href]`).getAttribute('href'), 'https://ntfy.sh/new')
})

test('the token field tells password managers it is not the account password', async () => {
  mounted = mount(NotificationPreferences, { api: prefsApi({ pushAvailable: false, ntfy: { url: 'https://ntfy.sh/mine', token_set: false } }) })
  await settle()
  assert.equal(tokenInput().getAttribute('autocomplete'), 'new-password')
})

// The panel's head actions are icons: found by their accessible name.
function named(label) {
  return document.querySelector(`button[aria-label="${label}"]`) ?? undefined
}
const titles = () => [...document.querySelectorAll('.ik-notification-list__name')].map(n => n.textContent)
const tabNamed = name => [...document.querySelectorAll('[role="tab"]')].find(t => t.textContent.trim().startsWith(name))

async function openBell(rows, props = {}, { pageSize } = {}) {
  const api = backend(rows)
  const inbox = inboxFor(api, pageSize ? { pageSize } : {})
  mounted = mount(NotificationBell, { inbox, now: NOW, ...props })
  await settle()
  document.querySelector('.ik-notification-bell__button').click()
  await settle()
  return { inbox, api }
}

test('the panel opens on Unread, which lists only the unread; All lists every one', async () => {
  await openBell([row('a', 2), row('b', 30, { read_at: NOW.toISOString() })])
  assert.equal(tabNamed('Unread').getAttribute('aria-selected'), 'true')
  assert.deepEqual(titles(), ['Entry a'])
  tabNamed('All').click()
  await settle()
  assert.deepEqual(titles(), ['Entry a', 'Entry b'])
})

test('Mark all as read empties Unread to All caught up and takes its own button away', async () => {
  const { api } = await openBell([row('a', 2), row('b', 5)])
  named('Mark all as read').click()
  await settle()
  assert.deepEqual(api.posted(), [['/notifications/read-all', { up_to: 'a' }]])
  assert.deepEqual(titles(), [])
  assert.match(document.querySelector('.ik-notification-list').textContent, /All caught up/)
  assert.equal(named('Mark all as read'), undefined)
})

test('Unread with nothing unread says all caught up, with no button to press', async () => {
  await openBell([row('a', 2, { read_at: NOW.toISOString() })])
  const caughtUp = document.querySelector('.ik-notification-list__caught-up')
  assert.match(caughtUp.textContent, /All caught up/)
  assert.match(caughtUp.textContent, /Nothing unread/)
  assert.equal(caughtUp.querySelector('button, a'), null)
  assert.equal(named('Mark all as read'), undefined)
  tabNamed('All').click()
  await settle()
  assert.deepEqual(titles(), ['Entry a'])
})

test('a row marked read by its dot stays in Unread, so it can be undone', async () => {
  const { inbox } = await openBell([row('a', 2), row('b', 5)])
  document.querySelector('.ik-notification-list__mark').click()
  await settle()
  assert.ok(inbox.items.value[0].read_at)
  assert.deepEqual(titles(), ['Entry a', 'Entry b'])
  assert.equal(document.querySelector('.ik-notification-list__mark').getAttribute('aria-label'), 'Mark as unread')
})

test('a row of another workspace has that workspace\'s name after its body, on the same line', async () => {
  await openBell([
    row('a', 2, { workspace_id: '2' }),
    row('b', 3, { workspace_id: '1' }),
    row('c', 4, { workspace_id: '2', body: '' }),
  ], { workspaces: { 1: 'Home', 2: 'Office' }, currentWorkspace: '1' })
  const lines = [...document.querySelectorAll('.ik-notification-list__row')]
    .map(li => [...li.querySelectorAll('.ik-notification-list__body-text')].map(one => one.textContent.trim()))
  assert.deepEqual(lines, [['Due today · Office'], ['Due today'], ['Office']])
})

test('a withdrawn row says so after its body, also to a screen reader, and the label is the application\'s', async () => {
  await openBell([
    row('a', 2, { read_at: NOW.toISOString(), withdrawn_at: NOW.toISOString() }),
    row('b', 3, { read_at: NOW.toISOString(), withdrawn_at: NOW.toISOString(), body: '' }),
    row('c', 4, { read_at: NOW.toISOString(), withdrawn_at: null }),
  ], { labels: { withdrawn: 'Cleared' } })
  tabNamed('All').click()
  await settle()
  const rows = [...document.querySelectorAll('.ik-notification-list__row')]
  const lines = rows.map(li => [...li.querySelectorAll('.ik-notification-list__sub > span')].map(one => one.textContent.trim()))
  assert.deepEqual(lines, [['Due today', '· Cleared'], ['Cleared'], ['Due today']])
  assert.deepEqual(rows.map(li => li.classList.contains('ik-notification-list__row--withdrawn')), [true, true, false])
})

test('a withdrawn row reads Resolved without a label of the application\'s', async () => {
  await openBell([row('a', 2, { read_at: NOW.toISOString(), withdrawn_at: NOW.toISOString() })])
  tabNamed('All').click()
  await settle()
  assert.deepEqual([...document.querySelectorAll('.ik-notification-list__sub > span')].map(one => one.textContent.trim()), ['Due today', '· Resolved'])
})

test('a row\'s age is the short one, the long one and the exact moment in its title', async () => {
  await openBell([row('a', 12)])
  const age = document.querySelector('.ik-notification-list__age')
  const at = row('a', 12).created_at
  assert.equal(age.textContent.trim(), notificationAge(at, NOW, undefined, 'narrow'))
  // The moment in the page's date and time preference (Settings → Account → Preferences).
  assert.equal(age.getAttribute('title'), `${notificationAge(at, NOW)} · ${formatDateTime(at)}`)
  assert.notEqual(age.textContent.trim(), age.getAttribute('title'))
})

test('rows of today and of before stand under Today and Earlier', async () => {
  await openBell([row('a', 2), row('b', 60 * 24 * 3)])
  const days = [...document.querySelectorAll('.ik-notification-list__group')]
    .map(group => [group.querySelector('h3').textContent.trim(), group.querySelectorAll('.ik-notification-list__row').length])
  assert.deepEqual(days, [['Today', 1], ['Earlier', 1]])
})

test('the desktop panel has no close button', async () => {
  await openBell([row('a', 2)])
  const panel = document.querySelector('.ik-notification-bell__panel')
  const names = [...panel.querySelectorAll('button')].map(one => one.getAttribute('aria-label') || one.textContent.trim())
  assert.ok(!names.some(name => /close/i.test(name)), names.join(', '))
})

test('the gear is offered only to a listener, and pressing it closes the panel and tells it', async () => {
  await openBell([row('a', 2)])
  assert.equal(named('Settings'), undefined)
  mounted.unmount()
  scope.stop()
  let opened = 0
  await openBell([row('a', 2)], { onSettings: () => { opened += 1 } })
  named('Settings').click()
  await settle()
  assert.equal(opened, 1)
  assert.equal(document.querySelector('.ik-notification-list'), null)
})

test('Unread counts the server\'s unread: unread rows past the newest page are behind Show older, not "All caught up"', async () => {
  const read = { read_at: NOW.toISOString() }
  await openBell([row('a', 1, read), row('b', 2, read), row('c', 3), row('d', 4)], {}, { pageSize: 2 })
  assert.equal(tabNamed('Unread').textContent.replace(/\s+/g, ''), 'Unread2', 'the badge\'s number')
  assert.equal(document.querySelector('.ik-notification-list__caught-up'), null)
  assert.ok(named('Mark all as read'), 'there is something to mark')
  button('Show older').click()
  await settle()
  assert.deepEqual(titles(), ['Entry c', 'Entry d'])
  assert.equal(button('Show older'), undefined, 'no more pages')
})

test('Unread with every unread row loaded offers no Show older; All does while there are older rows', async () => {
  const read = { read_at: NOW.toISOString() }
  await openBell([row('a', 1), row('b', 2, read), row('c', 3, read)], {}, { pageSize: 2 })
  assert.deepEqual(titles(), ['Entry a'])
  assert.equal(button('Show older'), undefined)
  tabNamed('All').click()
  await settle()
  assert.ok(button('Show older'))
})

test('Mark all as read empties the badge at once, older pages too, and a refusal puts it back', async () => {
  const api = backend([row('a', 1), row('b', 2), row('c', 3)])
  const inbox = inboxFor(api, { pageSize: 1 })
  await inbox.load()
  assert.equal(inbox.unread.value, 3)
  const marking = inbox.markAllRead()
  assert.equal(inbox.unread.value, 0, 'before the answer')
  await marking
  assert.equal(inbox.unread.value, 0, 'the server marked the older pages too')
  // Refused, and the count cannot be asked again either: the badge is put back by itself.
  const refusing = backend([row('a', 1), row('b', 2)], { refuse: ['/read-all'] })
  let down = false
  const get = refusing.get
  refusing.get = path => down && path.endsWith('/unread-count') ? Promise.reject(new Error('down')) : get(path)
  scope.stop()
  const other = inboxFor(refusing)
  await other.load()
  down = true
  await other.markAllRead()
  assert.equal(other.unread.value, 2)
  assert.ok(other.items.value.every(item => !item.read_at))
})

test('the tabs take the name a sheet gives them when the list has no title of its own', async () => {
  const inbox = inboxFor(backend([row('a', 1)]))
  await inbox.load()
  mounted = mount(NotificationList, { inbox, labels: { title: '' }, tabsLabel: 'Benachrichtigungen' })
  await settle()
  assert.equal(document.querySelector('[role="tablist"]').getAttribute('aria-label'), 'Benachrichtigungen')
  assert.equal(document.querySelector('.ik-notification-list__title'), null)
})

test('a notification arriving while the panel is open is fetched with the newest page, not looked for among older ones', async () => {
  const read = { read_at: NOW.toISOString() }
  const { inbox, api } = await openBell([row('a', 10, read), row('b', 20, read), row('c', 30, read)], {}, { pageSize: 2 })
  assert.ok(document.querySelector('.ik-notification-list__caught-up'))
  api.arrive(row('new', 1))
  await inbox.refreshCount()
  await settle()
  assert.deepEqual(titles(), ['Entry new'])
  assert.equal(tabNamed('Unread').textContent.replace(/\s+/g, ''), 'Unread1')
  assert.equal(button('Show older'), undefined)
  assert.equal(document.querySelector('.ik-notification-list__caught-up'), null)
})

test('with no rows loaded there is no Mark all as read to press, whatever the count', async () => {
  const api = {
    async get(path) {
      if (path.endsWith('/unread-count')) return { unread: 2 }
      throw new Error('down')
    },
    async post() { throw new Error('nothing should be posted') },
  }
  const inbox = inboxFor(api)
  mounted = mount(NotificationBell, { inbox, now: NOW })
  await settle()
  document.querySelector('.ik-notification-bell__button').click()
  await settle()
  assert.ok(button('Try again'), 'the load failed')
  assert.equal(named('Mark all as read'), undefined)
})

test('an arrival goes on top of what is loaded: the older pages and a row held by its dot stay', async () => {
  const { inbox, api } = await openBell(['a', 'b', 'c', 'd', 'e'].map((id, at) => row(id, 10 + at)), {}, { pageSize: 2 })
  button('Show older').click()
  await settle()
  button('Show older').click()
  await settle()
  assert.deepEqual(titles(), ['Entry a', 'Entry b', 'Entry c', 'Entry d', 'Entry e'])
  const marks = document.querySelectorAll('.ik-notification-list__mark')
  marks[marks.length - 1].click()
  await settle()
  api.arrive(row('new', 1))
  await inbox.refreshCount()
  await settle()
  assert.deepEqual(titles(), ['Entry new', 'Entry a', 'Entry b', 'Entry c', 'Entry d', 'Entry e'])
  const last = [...document.querySelectorAll('.ik-notification-list__mark')].at(-1)
  assert.equal(last.getAttribute('aria-label'), 'Mark as unread', 'the held row can still be undone')
  assert.equal(inbox.hasMore.value, false, 'the cursor stays at the end')
})

test('an arrival while an older page is on its way is fetched once that page is in', async () => {
  const read = { read_at: NOW.toISOString() }
  const { inbox, api } = await openBell([row('a', 10, read), row('b', 20, read), row('c', 30, read)], {}, { pageSize: 2 })
  tabNamed('All').click()
  await settle()
  const release = api.holdOlder()
  button('Show older').click()
  await settle()
  api.arrive(row('new', 1))
  await inbox.refreshCount()
  await settle()
  release()
  await settle()
  tabNamed('Unread').click()
  await settle()
  assert.deepEqual(titles(), ['Entry new'])
  assert.equal(document.querySelector('.ik-notification-list__caught-up'), null)
})

test('refreshNewest puts only the rows not loaded on top, and starts over when the newest page shares none', async () => {
  const api = backend([row('a', 10), row('b', 20), row('c', 30)])
  const inbox = inboxFor(api, { pageSize: 2 })
  await inbox.load()
  await inbox.loadMore()
  api.arrive(row('new', 1))
  await inbox.refreshNewest()
  assert.deepEqual(inbox.items.value.map(item => item.id), ['new', 'a', 'b', 'c'])
  api.arrive(row('x', 0.5))
  api.arrive(row('y', 0.2))
  await inbox.refreshNewest()
  assert.deepEqual(inbox.items.value.map(item => item.id), ['y', 'x'], 'a gap: the first page again')
  assert.equal(inbox.hasMore.value, true)
})

test('a failed fetch of an arrival is said above the rows, never "All caught up" under the count; Try again fetches it', async () => {
  const read = { read_at: NOW.toISOString() }
  const { inbox, api } = await openBell([row('a', 10, read), row('b', 20, read)])
  api.arrive(row('new', 1))
  api.failNewest()
  await inbox.refreshCount()
  await settle()
  assert.equal(inbox.error.value, 'newest')
  assert.match(document.querySelector('.ik-notification-list').textContent, /New notifications could not be loaded/)
  assert.equal(document.querySelector('.ik-notification-list__caught-up'), null)
  assert.equal(tabNamed('Unread').textContent.replace(/\s+/g, ''), 'Unread1')
  tabNamed('All').click()
  await settle()
  assert.deepEqual(titles(), ['Entry a', 'Entry b'], 'the rows loaded stay')
  button('Try again').click()
  await settle()
  assert.deepEqual(titles(), ['Entry new', 'Entry a', 'Entry b'])
  assert.equal(button('Try again'), undefined)
  assert.equal(inbox.error.value, null)
})

test('a row arriving while the newest page is on its way is fetched too', async () => {
  const read = { read_at: NOW.toISOString() }
  const { inbox, api } = await openBell([row('a', 10, read)])
  const release = api.holdNewest()
  api.arrive(row('n1', 2))
  await inbox.refreshCount()
  await settle()
  api.arrive(row('n2', 1))
  await inbox.refreshCount()
  await settle()
  release()
  await settle()
  assert.deepEqual(titles(), ['Entry n2', 'Entry n1'])
  assert.equal(tabNamed('Unread').textContent.replace(/\s+/g, ''), 'Unread2')
})

test('a newest page still missing stays said while Show older fails and then loads, and its Try again still fetches it', async () => {
  const read = { read_at: NOW.toISOString() }
  const { inbox, api } = await openBell([row('a', 10, read), row('b', 20, read), row('c', 30, read), row('d', 40, read)], {}, { pageSize: 2 })
  api.arrive(row('new', 1))
  api.failNewest()
  await inbox.refreshCount()
  await settle()
  tabNamed('All').click()
  await settle()
  const said = () => /New notifications could not be loaded/.test(document.querySelector('.ik-notification-list').textContent)
  assert.ok(said())
  api.failOlder()
  button('Show older').click()
  await settle()
  assert.equal(inbox.error.value, 'newest', 'the older page failing does not hide it')
  assert.ok(said())
  button('Show older').click()
  await settle()
  assert.equal(inbox.error.value, 'newest', 'nor the older page loading')
  assert.ok(said())
  // The fake's cursor is an offset, so the arrival moved its next page by one row.
  assert.deepEqual(titles(), ['Entry a', 'Entry b', 'Entry c'])
  button('Try again').click()
  await settle()
  assert.deepEqual(titles(), ['Entry new', 'Entry a', 'Entry b', 'Entry c'])
  assert.equal(said(), false)
})

test('Unread counting more than its rows hold, with nothing to fetch, says so and Reload brings the first page again', async () => {
  const read = { read_at: NOW.toISOString() }
  const { inbox, api } = await openBell([row('a', 10, read), row('b', 20, read)])
  // Another device marks a row unread that is loaded here as read.
  await api.post('/notifications/a/unread')
  await inbox.refreshCount()
  await settle()
  assert.equal(tabNamed('Unread').textContent.replace(/\s+/g, ''), 'Unread1')
  assert.equal(document.querySelector('.ik-notification-list__caught-up'), null)
  assert.match(document.querySelector('.ik-notification-list').textContent, /Some unread notifications are not shown/)
  button('Reload').click()
  await settle()
  assert.deepEqual(titles(), ['Entry a'])
  assert.equal(button('Reload'), undefined)
})

test('an empty Unread shows the rows\' shape while an arrival is on its way, not a note about missing rows', async () => {
  const read = { read_at: NOW.toISOString() }
  const { inbox, api } = await openBell([row('a', 10, read)])
  const release = api.holdNewest()
  api.arrive(row('new', 1))
  await inbox.refreshCount()
  await settle()
  assert.ok(document.querySelector('.ik-notification-list__row--ghost'), 'the rows\' shape')
  assert.doesNotMatch(document.querySelector('.ik-notification-list').textContent, /not shown|All caught up/)
  release()
  await settle()
  assert.deepEqual(titles(), ['Entry new'])
  assert.equal(document.querySelector('.ik-notification-list__row--ghost'), null)
})

test('reopening after an arrival shows the rows\' shape while the first page comes, not a note about missing rows', async () => {
  const read = { read_at: NOW.toISOString() }
  const { inbox, api } = await openBell([row('a', 10, read), row('b', 20, read)])
  const bell = document.querySelector('.ik-notification-bell__button')
  bell.click()
  await settle()
  assert.equal(document.querySelector('.ik-notification-list'), null, 'closed')
  api.arrive(row('new', 1))
  await inbox.refreshCount()
  const release = api.holdNewest()
  bell.click()
  await settle()
  assert.ok(document.querySelector('.ik-notification-list__row--ghost'), 'the rows\' shape')
  assert.doesNotMatch(document.querySelector('.ik-notification-list').textContent, /not shown|All caught up/)
  assert.equal(button('Reload'), undefined)
  release()
  await settle()
  assert.deepEqual(titles(), ['Entry new'])
  assert.equal(document.querySelector('.ik-notification-list__row--ghost'), null)
})

// -- quiet hours pause push and ntfy -----------------------------------------
// backend-kit answers `quiet_hours.active_until` (when the window holding push
// and ntfy now ends) and `next_start` (when the next one begins), both UTC, by
// the rule its delivery worker holds them by. The page says so under the
// events' heading, naming the held channels; the in-app list is never named.

const BOTH = { inbox: true, push: true, ntfy: true }
const NTFY_ONLY = { inbox: true, push: false, ntfy: true }

function quietApi(answers, ticked = [BOTH, { inbox: false, push: false, ntfy: true }], ntfyUrl = 'https://ntfy.sh/mine') {
  const gets = []
  const calls = []
  let current = 0
  let held = null
  let holdGets = false
  const heldGets = []
  const answer = () => ({
    events: [
      { key: 'maintenance.due', label: 'Maintenance due', description: '', channels: ticked[0] },
      { key: 'maintenance.digest', label: 'Daily digest', description: '', channels: ticked[1] },
    ],
    channels: [
      { key: 'inbox', label: 'In app', available: true },
      { key: 'push', label: 'Push', available: true },
      { key: 'ntfy', label: 'ntfy', available: true },
    ],
    quiet_hours: answers[current],
    ntfy: { url: ntfyUrl, token_set: false },
  })
  return {
    gets,
    /** `get` and `put` in the order they were sent. */
    calls,
    /** Answer the held save. */
    release() { held?.() },
    /** From now on hold each read's answer until `releaseGets()`. */
    holdReads() { holdGets = true },
    /** Answer the held reads, with what the server had when each was sent. */
    releaseGets() { heldGets.splice(0).forEach(answerRead => answerRead()) },
    /** Answer the next GET with `answers[index]`. */
    turn(index) { current = index },
    async get(path) {
      gets.push(path)
      calls.push('get')
      if (answers[current] === 'refuse') throw Object.assign(new Error('offline'), { status: 503 })
      const then = answer()
      return holdGets ? new Promise(resolve => heldGets.push(() => resolve(then))) : then
    },
    async post() { return {} },
    /** A save is held until `release()`, which ticks what it sent: a read meanwhile answers the old ticks. */
    put(path, body) {
      calls.push('put')
      return new Promise(resolve => {
        held = () => {
          for (const [key, channels] of Object.entries(body.events ?? {})) {
            const at = key === 'maintenance.due' ? 0 : 1
            ticked = Object.assign([...ticked], { [at]: { ...ticked[at], ...channels } })
          }
          resolve(answer())
        }
      })
    },
  }
}

/** The muted line under "What you are told about"; '' without one. */
function pausedLine() {
  const events = [...document.querySelectorAll('.ik-settings-group')]
    .find(group => group.querySelector('.ik-settings-group__title')?.textContent.trim() === 'What you are told about')
  assert.ok(events, 'the events group is drawn')
  return events.querySelector('.ik-settings-group__description')?.textContent.trim() ?? ''
}

// Under mocked timers `settle` (setTimeout 0) would never return.
async function flush() {
  const { nextTick } = await import('vue')
  for (let i = 0; i < 10; i += 1) {
    await Promise.resolve()
    await nextTick()
  }
}

const wrapping = {
  from: '22:00:00', to: '07:00:00', time_zone: 'Europe/Kyiv',
  active_until: '2026-11-23T05:00:00Z', next_start: '2026-11-23T20:00:00Z',
}

test('inside quiet hours that wrap midnight the held channels say until when, on the zone and in the locale', async (t) => {
  // 23:30 in Kyiv.
  t.mock.timers.enable({ apis: ['Date'], now: Date.parse('2026-11-22T21:30:00Z') })
  mounted = mount(NotificationPreferences, { api: quietApi([wrapping]), locale: 'en-GB' })
  await settle()
  assert.equal(pausedLine(), 'Push and ntfy: Paused until 07:00 · quiet hours')
  mounted.unmount()
  mounted = mount(NotificationPreferences, { api: quietApi([wrapping]), locale: 'en-US' })
  await settle()
  assert.equal(pausedLine(), 'Push and ntfy: Paused until 7:00 AM · quiet hours')
  mounted.unmount()
  // Only what some event has ticked is held; the in-app list never is.
  mounted = mount(NotificationPreferences, { api: quietApi([wrapping], [NTFY_ONLY, NTFY_ONLY]), locale: 'en-GB' })
  await settle()
  assert.equal(pausedLine(), 'ntfy: Paused until 07:00 · quiet hours')
  mounted.unmount()
  const inboxOnly = { inbox: true, push: false, ntfy: false }
  mounted = mount(NotificationPreferences, { api: quietApi([wrapping], [inboxOnly, inboxOnly]), locale: 'en-GB' })
  await settle()
  assert.equal(pausedLine(), '')
  mounted.unmount()
  // Without a topic URL there is no ntfy for the user, ticked or not.
  mounted = mount(NotificationPreferences, { api: quietApi([wrapping], undefined, null), locale: 'en-GB' })
  await settle()
  assert.equal(pausedLine(), 'Push: Paused until 07:00 · quiet hours')
})

test('the end is said on the quiet hours zone, not the browser\'s', async (t) => {
  // 12:00 in New York.
  t.mock.timers.enable({ apis: ['Date'], now: Date.parse('2026-11-22T17:00:00Z') })
  const daytime = {
    from: '09:00:00', to: '13:30:00', time_zone: 'America/New_York',
    active_until: '2026-11-22T18:30:00Z', next_start: '2026-11-23T14:00:00Z',
  }
  mounted = mount(NotificationPreferences, { api: quietApi([daytime]), locale: 'en-GB' })
  await settle()
  assert.equal(pausedLine(), 'Push and ntfy: Paused until 13:30 · quiet hours')
})

test('outside quiet hours, or without them, nothing says paused', async (t) => {
  // 14:00 in Kyiv.
  t.mock.timers.enable({ apis: ['Date'], now: Date.parse('2026-11-22T12:00:00Z') })
  const outside = { from: '22:00:00', to: '07:00:00', time_zone: 'Europe/Kyiv', active_until: null, next_start: '2026-11-22T20:00:00Z' }
  const none = { from: null, to: null, time_zone: 'Europe/Kyiv', active_until: null, next_start: null }
  for (const quiet of [outside, none]) {
    mounted = mount(NotificationPreferences, { api: quietApi([quiet]), locale: 'en-GB' })
    await settle()
    assert.equal(pausedLine(), '')
    assert.doesNotMatch(document.body.textContent, /Paused/)
    mounted.unmount()
    mounted = undefined
  }
})

// A mocked `setTimeout` left on would hang `afterEach`'s `settle`: every
// test that mocks it releases it in `finally`, a failing assert included.
async function withClock(t, now, body) {
  t.mock.timers.enable({ apis: ['setTimeout', 'Date'], now })
  try {
    await body()
  } finally {
    mounted?.unmount()
    mounted = undefined
    t.mock.timers.reset()
  }
}

const outsideKyiv = { from: '22:00:00', to: '07:00:00', time_zone: 'Europe/Kyiv', active_until: null, next_start: '2026-11-22T20:00:00Z' }
const insideKyiv = { ...outsideKyiv, active_until: '2026-11-23T05:00:00Z', next_start: '2026-11-23T20:00:00Z' }
const HOUR = 60 * 60 * 1000

test('the note comes when the window starts and goes when it ends, with the page open', async (t) => {
  // 21:00 in Kyiv: quiet hours 22:00–07:00 start in an hour.
  await withClock(t, Date.parse('2026-11-22T19:00:00Z'), async () => {
    const ended = { ...outsideKyiv, next_start: '2026-11-23T20:00:00Z' }
    const api = quietApi([outsideKyiv, insideKyiv, ended])
    mounted = mount(NotificationPreferences, { api, locale: 'en-GB' })
    await flush()
    assert.equal(pausedLine(), '')
    api.turn(1)
    t.mock.timers.tick(HOUR + 1000)
    await flush()
    assert.equal(pausedLine(), 'Push and ntfy: Paused until 07:00 · quiet hours')
    api.turn(2)
    t.mock.timers.tick(9 * HOUR)
    await flush()
    assert.equal(pausedLine(), '')
    assert.equal(api.gets.length, 3)
    mounted.unmount()
    mounted = undefined
    // Gone with the page: nothing is asked for after it.
    t.mock.timers.tick(48 * HOUR)
    await flush()
    assert.equal(api.gets.length, 3)
  })
})

test('a server not yet at the start is asked again half a minute later', async (t) => {
  await withClock(t, Date.parse('2026-11-22T19:59:00Z'), async () => {
    // Its clock is behind the browser's: at 22:00 it still answers "outside".
    const api = quietApi([outsideKyiv, insideKyiv])
    mounted = mount(NotificationPreferences, { api, locale: 'en-GB' })
    await flush()
    t.mock.timers.tick(60 * 1000 + 1000)
    await flush()
    assert.equal(api.gets.length, 2)
    assert.equal(pausedLine(), '')
    api.turn(1)
    t.mock.timers.tick(29 * 1000)
    await flush()
    assert.equal(api.gets.length, 2)
    t.mock.timers.tick(1000)
    await flush()
    assert.equal(api.gets.length, 3)
    assert.equal(pausedLine(), 'Push and ntfy: Paused until 07:00 · quiet hours')
  })
})

test('the note goes at the window\'s end even when reading the preferences again fails', async (t) => {
  // 06:59 in Kyiv.
  await withClock(t, Date.parse('2026-11-23T04:59:00Z'), async () => {
    const api = quietApi([insideKyiv, 'refuse'])
    mounted = mount(NotificationPreferences, { api, locale: 'en-GB' })
    await flush()
    assert.equal(pausedLine(), 'Push and ntfy: Paused until 07:00 · quiet hours')
    api.turn(1)
    t.mock.timers.tick(60 * 1000 + 1000)
    await flush()
    assert.equal(api.gets.length, 2)
    assert.equal(pausedLine(), '')
  })
})

test('the read at a boundary waits for a save on its way, so its answer cannot undo the save', async (t) => {
  await withClock(t, Date.parse('2026-11-22T19:59:00Z'), async () => {
    const api = quietApi([outsideKyiv, insideKyiv])
    mounted = mount(NotificationPreferences, { api, locale: 'en-GB' })
    await flush()
    // Daily digest's Push, ticked a minute before 22:00; the server holds the answer.
    const digestPush = document.querySelectorAll('.ik-notification-prefs__channels')[1].querySelectorAll('input[type="checkbox"]')[1]
    digestPush.click()
    await flush()
    api.turn(1)
    // A read sent now would answer the old tick, and arrive after the save's answer.
    api.holdReads()
    t.mock.timers.tick(60 * 1000 + 1000)
    await flush()
    assert.deepEqual(api.calls, ['get', 'put'])
    api.release()
    await flush()
    assert.deepEqual(api.calls, ['get', 'put', 'get'])
    api.releaseGets()
    await flush()
    assert.equal(pausedLine(), 'Push and ntfy: Paused until 07:00 · quiet hours')
    assert.equal(document.querySelectorAll('.ik-notification-prefs__channels')[1].querySelectorAll('input[type="checkbox"]')[1].checked, true)
  })
})
