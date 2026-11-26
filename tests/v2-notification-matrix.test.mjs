// Settings → Notifications, the events' table: one column per channel this
// server delivers, headed App, Push and ntfy, each head with an ⓘ that says
// where that channel goes and an All box for the column (on when every
// event has it, off when none, mixed — a dash — when some), which turns the
// whole column on or off in one save. The boxes in the rows are bare, each
// named "<event> via <channel>" for a screen reader.
import assert from './support/assert.mjs'
import test, { after, afterEach } from 'node:test'
import { closeDom, loadModule, mount, settle } from './support/dom.mjs'

const { NotificationPreferences } = await loadModule('/dist/v2.js')

after(closeDom)

let mounted
afterEach(async () => {
  mounted?.unmount()
  mounted = undefined
  await settle()
})

const EVENTS = [
  { key: 'maintenance.due', label: 'Maintenance due', description: 'When an entry falls due.', channels: { inbox: true, push: true, ntfy: false } },
  { key: 'maintenance.overdue', label: 'Maintenance overdue', description: '', channels: { inbox: true, push: false, ntfy: false } },
  { key: 'maintenance.digest', label: 'Daily maintenance digest', description: '', channels: { inbox: true, push: false, ntfy: false } },
]

function matrixApi({ events = EVENTS, ntfyUrl = 'https://ntfy.sh/mine', push = true, refuse = false } = {}) {
  const puts = []
  let state = {
    events: structuredClone(events),
    channels: [
      { key: 'inbox', label: 'In app', available: true },
      { key: 'push', label: 'Push', available: push },
      { key: 'ntfy', label: 'ntfy', available: true },
    ],
    quiet_hours: { from: null, to: null, time_zone: 'Europe/Kyiv' },
    ntfy: { url: ntfyUrl, token_set: false },
  }
  return {
    puts,
    async get() { return state },
    async post() { return { sent: true, error: null } },
    async put(path, body) {
      puts.push([path, structuredClone(body)])
      if (refuse) throw new Error('refused')
      state = structuredClone(state)
      for (const [key, channels] of Object.entries(body.events ?? {})) {
        Object.assign(state.events.find(event => event.key === key).channels, channels)
      }
      return state
    },
  }
}

const boxNamed = name => document.querySelector(`input[type="checkbox"][aria-label="${name}"]`)
const eventsGroup = () => [...document.querySelectorAll('.ik-settings-group')]
  .find(group => group.querySelector('.ik-settings-group__title')?.textContent.trim() === 'What you are told about')

test('the table heads its columns App, Push and ntfy, each with an ⓘ that says where it goes', async () => {
  mounted = mount(NotificationPreferences, { api: matrixApi() })
  await settle()
  const group = eventsGroup()
  assert.ok(group, 'the events group')
  for (const [name, hint] of [['App', /bell/i], ['Push', /Devices/], ['ntfy', /ntfy topic/i]]) {
    const about = group.querySelector(`button[aria-label="About ${name}"]`)
    assert.ok(about, `an ⓘ for ${name}`)
    const tip = about.closest('.ik-info-tip').querySelector('[role="tooltip"]')
    assert.match(tip.textContent, hint, `${name}'s hint`)
  }
  // The heads read, in order, as the columns: one word each, said once.
  const text = group.textContent
  assert.ok(text.indexOf('App') < text.indexOf('Push') && text.indexOf('Push') < text.indexOf('ntfy'), 'App, then Push, then ntfy')
  assert.equal(group.textContent.includes('In app'), false, 'the head is App, not the server\'s "In app"')
})

test('a column the server does not deliver has no head and no boxes', async () => {
  mounted = mount(NotificationPreferences, { api: matrixApi({ push: false }) })
  await settle()
  const group = eventsGroup()
  assert.equal(group.querySelector('button[aria-label="About Push"]'), null)
  assert.equal(boxNamed('All events via Push'), null)
  assert.equal(boxNamed('Maintenance due via Push'), null)
  assert.ok(boxNamed('Maintenance due via App'))
})

test('the boxes in the rows are bare, each named "<event> via <channel>"', async () => {
  mounted = mount(NotificationPreferences, { api: matrixApi() })
  await settle()
  for (const event of EVENTS) {
    const row = [...eventsGroup().querySelectorAll('[role="group"]')].find(one => one.getAttribute('aria-label') === event.label)
    assert.ok(row, `the row of ${event.label}`)
    const boxes = [...row.querySelectorAll('input[type="checkbox"]')]
    assert.deepEqual(boxes.map(box => box.getAttribute('aria-label')), ['App', 'Push', 'ntfy'].map(channel => `${event.label} via ${channel}`))
    assert.deepEqual(boxes.map(box => box.checked), [event.channels.inbox, event.channels.push, event.channels.ntfy])
    for (const box of boxes) assert.equal(box.closest('label').textContent.trim(), '', 'no words beside the box')
  }
})

test('All is on where every event has the channel, off where none does, mixed where some do', async () => {
  mounted = mount(NotificationPreferences, { api: matrixApi() })
  await settle()
  const app = boxNamed('All events via App')
  const push = boxNamed('All events via Push')
  const ntfy = boxNamed('All events via ntfy')
  assert.ok(app && push && ntfy, 'an All box per column')
  assert.deepEqual([app.checked, app.indeterminate], [true, false], 'App: on')
  assert.deepEqual([push.checked, push.indeterminate], [false, true], 'Push: mixed')
  assert.deepEqual([ntfy.checked, ntfy.indeterminate], [false, false], 'ntfy: off')
})

test('All on a mixed or empty column turns every event on in one save; on a full one, off', async () => {
  const api = matrixApi()
  mounted = mount(NotificationPreferences, { api })
  await settle()
  boxNamed('All events via Push').click()
  await settle()
  assert.deepEqual(api.puts, [['/notifications/preferences', {
    events: { 'maintenance.due': { push: true }, 'maintenance.overdue': { push: true }, 'maintenance.digest': { push: true } },
  }]], 'one save, every event, only Push')
  assert.deepEqual([boxNamed('All events via Push').checked, boxNamed('All events via Push').indeterminate], [true, false])
  assert.deepEqual(EVENTS.map(event => boxNamed(`${event.label} via Push`).checked), [true, true, true])

  boxNamed('All events via App').click()
  await settle()
  assert.equal(api.puts.length, 2)
  assert.deepEqual(api.puts[1][1], {
    events: { 'maintenance.due': { inbox: false }, 'maintenance.overdue': { inbox: false }, 'maintenance.digest': { inbox: false } },
  })
  assert.deepEqual(EVENTS.map(event => boxNamed(`${event.label} via App`).checked), [false, false, false])

  boxNamed('All events via ntfy').click()
  await settle()
  assert.equal(api.puts.length, 3)
  assert.deepEqual(api.puts[2][1].events['maintenance.digest'], { ntfy: true })
  assert.deepEqual([boxNamed('All events via ntfy').checked, boxNamed('All events via ntfy').indeterminate], [true, false])
})

test('one box makes its column\'s All mixed, and the last one makes it full', async () => {
  mounted = mount(NotificationPreferences, { api: matrixApi() })
  await settle()
  boxNamed('Maintenance due via ntfy').click()
  await settle()
  assert.deepEqual([boxNamed('All events via ntfy').checked, boxNamed('All events via ntfy').indeterminate], [false, true])
  boxNamed('Maintenance overdue via Push').click()
  await settle()
  boxNamed('Daily maintenance digest via Push').click()
  await settle()
  assert.deepEqual([boxNamed('All events via Push').checked, boxNamed('All events via Push').indeterminate], [true, false])
})

test('a refused All puts the column back as it was saved, mixed and all', async () => {
  const api = matrixApi({ refuse: true })
  mounted = mount(NotificationPreferences, { api })
  await settle()
  boxNamed('All events via Push').click()
  await settle()
  assert.equal(api.puts.length, 1)
  const push = boxNamed('All events via Push')
  assert.deepEqual([push.checked, push.indeterminate], [false, true], 'still mixed')
  assert.deepEqual(EVENTS.map(event => boxNamed(`${event.label} via Push`).checked), [true, false, false])
})

test('ntfy\'s All waits for a topic URL, as its boxes do', async () => {
  mounted = mount(NotificationPreferences, { api: matrixApi({ ntfyUrl: null }) })
  await settle()
  assert.equal(boxNamed('All events via ntfy').disabled, true)
  assert.equal(boxNamed('Maintenance due via ntfy').disabled, true)
  assert.equal(boxNamed('All events via Push').disabled, false)
})

test('the column heads and the All names follow the labels given', async () => {
  mounted = mount(NotificationPreferences, {
    api: matrixApi(),
    labels: { channelInbox: 'Bell', allVia: 'Everything via {channel}', eventVia: '{event} by {channel}' },
  })
  await settle()
  assert.ok(boxNamed('Everything via Bell'))
  assert.ok(boxNamed('Maintenance due by Bell'))
  assert.ok(eventsGroup().querySelector('button[aria-label="About Bell"]'))
})
