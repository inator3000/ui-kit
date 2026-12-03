// Settings → Notifications, the daily notices: where the server answers
// `daily`, a "Time of the day's notices" row picks their time in half hours
// and saves it at once; under it, and under quiet hours, the zone the server
// uses ("Times in America/New York · change in Preferences"), linked to the
// Preferences' Time zone. Without `daily` there is no row.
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

function dailyApi({ daily = { send_at: '09:00:00', time_zone: 'America/New_York' }, quietZone = 'Asia/Tokyo', refuse = false } = {}) {
  const puts = []
  let state = {
    events: [{ key: 'dates.digest', label: 'Daily digest', description: '', channels: { inbox: false, push: true } }],
    channels: [
      { key: 'inbox', label: 'In app', available: true },
      { key: 'push', label: 'Push', available: true },
    ],
    quiet_hours: { from: '22:00:00', to: '07:00:00', time_zone: quietZone },
    ntfy: null,
    daily,
  }
  return {
    puts,
    async get() { return state },
    async post() { return {} },
    async put(path, body) {
      puts.push([path, structuredClone(body)])
      if (refuse) throw new Error('refused')
      state = structuredClone(state)
      if (body.daily) state.daily.send_at = `${body.daily.send_at}:00`
      return state
    },
  }
}

const dailySelect = () => document.querySelector('select[aria-label="Time of the day\'s notices"]')
const chosen = select => select.options[select.selectedIndex].textContent.trim()
const rowOf = select => select.closest('.ik-settings-row')

async function pick(select, label) {
  const option = [...select.options].find(item => item.textContent.trim() === label)
  select.value = option.value
  select.dispatchEvent(new window.Event('change', { bubbles: true }))
  await settle()
}

test('without daily notices there is no time row', async () => {
  mounted = mount(NotificationPreferences, { api: dailyApi({ daily: null }) })
  await settle()
  assert.equal(dailySelect(), null)
  assert.doesNotMatch(document.body.textContent, /Time of the day/)
})

test('the row shows the saved time in half hours, the application\'s words and the server\'s zone', async () => {
  mounted = mount(NotificationPreferences, {
    api: dailyApi(),
    labels: { dailyDescription: 'Due and overdue entries, and the digest, come at this time.' },
  })
  await settle()
  const select = dailySelect()
  assert.equal(chosen(select), '09:00')
  const values = [...select.options].filter(item => !item.hidden).map(item => item.textContent.trim())
  assert.equal(values.length, 48)
  assert.equal(values[0], '00:00')
  assert.equal(values[47], '23:30')
  const row = rowOf(select)
  assert.match(row.textContent, /Due and overdue entries, and the digest, come at this time\./)
  assert.match(row.textContent, /Times in America\/New York · change in Preferences/)
  assert.equal(row.querySelector('a').getAttribute('href'), '/settings/preferences#time-zone')
})

test('a time saved off the half hours stays listed and chosen', async () => {
  mounted = mount(NotificationPreferences, { api: dailyApi({ daily: { send_at: '07:15:00', time_zone: 'Europe/Kyiv' } }) })
  await settle()
  const select = dailySelect()
  assert.equal(chosen(select), '07:15')
  const values = [...select.options].map(item => item.textContent.trim())
  assert.ok(values.indexOf('07:00') < values.indexOf('07:15') && values.indexOf('07:15') < values.indexOf('07:30'))
})

test('picking a time saves it at once and shows what the server kept', async () => {
  const api = dailyApi()
  const saved = []
  mounted = mount(NotificationPreferences, { api, onSaved: prefs => saved.push(prefs.daily.send_at) })
  await settle()
  await pick(dailySelect(), '06:30')
  assert.deepEqual(api.puts, [['/notifications/preferences', { daily: { send_at: '06:30' } }]])
  assert.equal(chosen(dailySelect()), '06:30')
  assert.deepEqual(saved, ['06:30:00'])
})

test('a refused time is put back', async () => {
  const api = dailyApi({ refuse: true })
  mounted = mount(NotificationPreferences, { api })
  await settle()
  await pick(dailySelect(), '06:30')
  assert.equal(api.puts.length, 1)
  assert.equal(chosen(dailySelect()), '09:00')
})

test('quiet hours name the zone the server holds them by, not the browser\'s', async () => {
  mounted = mount(NotificationPreferences, { api: dailyApi({ daily: null, quietZone: 'Pacific/Chatham' }) })
  await settle()
  const quiet = document.querySelector('input[role="switch"]').closest('.ik-settings-row')
  assert.match(quiet.textContent, /Times in Pacific\/Chatham · change in Preferences/)
})

test('before backend-kit 2.27 (no daily field) quiet hours name their zone without a Preferences link', async () => {
  const api = dailyApi({ quietZone: 'Europe/Kyiv' })
  const get = api.get
  api.get = async () => {
    const { daily: _, ...older } = await get()
    return older
  }
  mounted = mount(NotificationPreferences, { api })
  await settle()
  const quiet = document.querySelector('input[role="switch"]').closest('.ik-settings-row')
  assert.match(quiet.textContent, /Times in Europe\/Kyiv/)
  assert.equal(quiet.querySelector('a'), null)
  assert.equal(dailySelect(), null)
})

test('the zone link follows the settings base path, or is left out', async () => {
  mounted = mount(NotificationPreferences, { api: dailyApi(), settingsBasePath: '/account' })
  await settle()
  assert.equal(rowOf(dailySelect()).querySelector('a').getAttribute('href'), '/account/preferences#time-zone')
  mounted.unmount()
  mounted = mount(NotificationPreferences, { api: dailyApi(), zoneLink: null })
  await settle()
  const row = rowOf(dailySelect())
  assert.equal(row.querySelector('a'), null)
  assert.match(row.textContent, /Times in America\/New York/)
  assert.doesNotMatch(row.textContent, /change in Preferences/)
})
