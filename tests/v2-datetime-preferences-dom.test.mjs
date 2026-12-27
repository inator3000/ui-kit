import assert from './support/assert.mjs'
import test, { after, afterEach } from 'node:test'
import { closeDom, loadModule, mount, settle } from './support/dom.mjs'

const { h } = await import('vue')

// Settings → Account has a Preferences group out of the box, and what is
// picked there is what the page writes; the kit's calendar starts its week
// on the chosen day.
const { SettingsAccountPage, SettingsRow, Toggle, DateCalendar, DateTimePreferencesGroup, useDateTimePreferences, connectAccountPreferences, disconnectAccountPreferences, formatDateTime, formatDayHeading, todayKey, dayRange, timeKey, zoneInstant } = await loadModule('/dist/v2.js')
after(closeDom)

let mounted
afterEach(async () => {
  mounted?.unmount()
  mounted = undefined
  disconnectAccountPreferences()
  const prefs = useDateTimePreferences()
  prefs.date.value = 'auto'
  prefs.time.value = 'auto'
  prefs.weekStart.value = 'auto'
  prefs.timeZone.value = null
  await settle()
  document.body.innerHTML = ''
})

const groupTitles = () => [...document.querySelectorAll('.ik-settings-group')].map(group => group.querySelector('h2, h3, [class*="title"]')?.textContent.trim())

test('Settings → Account has a Preferences group, unless the application turns it off', async () => {
  mounted = mount(SettingsAccountPage, { user: { name: 'jordan' } })
  await settle()
  assert.ok(groupTitles().includes('Preferences'), groupTitles().join(', '))
  const rows = [...document.querySelectorAll('.ik-datetime-prefs .ik-settings-row')].map(row => row.textContent)
  assert.ok(rows.some(text => text.includes('Date format')))
  assert.ok(rows.some(text => text.includes('First day of the week')))
  assert.ok(rows.some(text => text.includes('Time zone')))
  mounted.unmount()
  mounted = mount(SettingsAccountPage, { user: { name: 'jordan' }, preferences: false })
  await settle()
  assert.ok(!groupTitles().includes('Preferences'))
})

// An application's own preference (a scanner's sound) is a row of the same
// Preferences group, after the kit's rows: one group, not a second one
// named alike. Turned off, the kit's rows go and the application's stay.
test("an application's own preference rows sit in the Preferences group, after the kit's", async () => {
  const sound = () => h(SettingsRow, { label: 'Scanner sound', controlId: 'sound' }, () => h(Toggle, { id: 'sound' }))
  const preferenceGroups = () => [...document.querySelectorAll('.ik-settings-group')].filter(group => group.textContent.includes('Preferences'))
  mounted = mount({ render: () => h(SettingsAccountPage, { user: { name: 'jordan' } }, { preferences: sound }) })
  await settle()
  assert.equal(groupTitles().filter(title => title === 'Preferences').length, 1, groupTitles().join(', '))
  const labels = [...document.querySelectorAll('.ik-datetime-prefs .ik-settings-row')].map(row => row.textContent)
  assert.ok(labels.at(-1).includes('Scanner sound'), labels.join(' | '))
  assert.ok(labels.some(text => text.includes('Time zone')))
  mounted.unmount()
  mounted = mount({ render: () => h(SettingsAccountPage, { user: { name: 'jordan' }, preferences: false }, { preferences: sound }) })
  await settle()
  assert.equal(groupTitles().filter(title => title === 'Preferences').length, 1, groupTitles().join(', '))
  const group = preferenceGroups().at(-1)
  assert.ok(group.textContent.includes('Scanner sound'))
  assert.ok(!group.textContent.includes('Date format'))
})

// A refused date or time save is told under the kit's rows, not under the
// application's own last row: the app's switch saves its own way and did not fail.
test("a refused date or time save is told under the kit's rows, above the application's", async () => {
  const account = { date_format: 'auto', clock: 'auto', week_start: 'auto', time_zone: null, detected_time_zone: 'UTC', detected_locale: 'en-US' }
  await connectAccountPreferences({ preferences: account, save: async () => { throw new Error('503') }, timeZone: 'UTC', locale: 'en-US' })
  const sound = () => h(SettingsRow, { label: 'Scanner sound', controlId: 'sound' }, () => h(Toggle, { id: 'sound' }))
  mounted = mount({ render: () => h(SettingsAccountPage, { user: { name: 'jordan' } }, { preferences: sound }) })
  await settle()
  useDateTimePreferences().date.value = 'iso'
  await settle(); await settle()
  const group = document.querySelector('.ik-datetime-prefs')
  const error = [...group.querySelectorAll('*')].find(node => node.children.length === 0 && /could not be saved/.test(node.textContent))
  assert.ok(error, group.textContent.slice(0, 200))
  const appRow = [...group.querySelectorAll('.ik-settings-row')].find(row => row.textContent.includes('Scanner sound'))
  const zoneRow = [...group.querySelectorAll('.ik-settings-row')].find(row => row.textContent.includes('Time zone'))
  assert.ok(zoneRow.compareDocumentPosition(error) & Node.DOCUMENT_POSITION_FOLLOWING, 'the error comes after the kit rows')
  assert.ok(error.compareDocumentPosition(appRow) & Node.DOCUMENT_POSITION_FOLLOWING, 'the application row comes after the error')
})

test('the Preferences group has no line under its heading, signed in or not; an application can still give one', async () => {
  const prefsDescription = () => document.querySelector('.ik-datetime-prefs .ik-settings-group__description')?.textContent.trim()
  mounted = mount(SettingsAccountPage, { user: { name: 'jordan' } })
  await settle()
  assert.equal(prefsDescription(), undefined)
  mounted.unmount()
  const account = { date_format: 'auto', clock: 'auto', week_start: 'auto', time_zone: null, detected_time_zone: 'UTC', detected_locale: 'en-US' }
  await connectAccountPreferences({ preferences: account, save: async patch => ({ ...account, ...patch }), timeZone: 'UTC', locale: 'en-US' })
  assert.equal(useDateTimePreferences().signedIn.value, true)
  mounted = mount(SettingsAccountPage, { user: { name: 'jordan' } })
  await settle()
  assert.equal(prefsDescription(), undefined)
  assert.ok(!document.querySelector('.ik-datetime-prefs').textContent.includes('How dates and times are written'))
  mounted.unmount()
  mounted = mount(DateTimePreferencesGroup, { description: 'Also in the e-mails.' })
  await settle()
  assert.equal(prefsDescription(), 'Also in the e-mails.')
})

// Each row's hint, by the row's name.
const prefsHints = () => Object.fromEntries([...document.querySelectorAll('.ik-datetime-prefs .ik-settings-row')].map(row => [
  row.querySelector('.ik-settings-row__label, label, [class*="label"]')?.textContent.trim(),
  row.querySelector('.ik-settings-row__description')?.textContent.trim() ?? '',
]))

test('on Auto a row\'s hint says what Auto is here and where it comes from', async t => {
  const language = Object.getOwnPropertyDescriptor(navigator, 'language')
  t.after(() => (language ? Object.defineProperty(navigator, 'language', language) : delete navigator.language))
  Object.defineProperty(navigator, 'language', { value: 'en-US', configurable: true })
  // What this machine writes for 15:00 on its own: "15" in it is a 24-hour clock.
  const clock = new Date(2026, 0, 1, 15).toLocaleTimeString(undefined, { hour: 'numeric', minute: '2-digit' }).includes('15') ? '24h' : '12h'
  const zone = new Intl.DateTimeFormat().resolvedOptions().timeZone
  mounted = mount(DateTimePreferencesGroup)
  await settle()
  const hints = prefsHints()
  assert.match(hints['Date format'], /^Now: /)
  assert.equal(hints.Time, `Auto: ${clock}, from browser's language`)
  assert.equal(hints['First day of the week'], 'Auto: Sunday, from browser\'s language')
  assert.equal(hints['Time zone'], `Auto: ${zone}, from this device`)
  mounted.unmount()
  Object.defineProperty(navigator, 'language', { value: 'en-GB', configurable: true })
  mounted = mount(DateTimePreferencesGroup)
  await settle()
  assert.equal(prefsHints()['First day of the week'], 'Auto: Monday, from browser\'s language')
  // A chosen value shows no hint, its line kept: v2-datetime-preferences-layout-browser.test.mjs, where it is seen.
})

test('picking a date format there changes how the page writes dates', async () => {
  mounted = mount(SettingsAccountPage, { user: { name: 'jordan' } })
  await settle()
  const select = document.querySelector('.ik-datetime-prefs select')
  const iso = [...select.options].findIndex(option => /^\d{4}-\d{2}-\d{2}$/.test(option.textContent.trim()))
  assert.ok(iso > 0)
  select.selectedIndex = iso
  select.dispatchEvent(new window.Event('change'))
  await settle()
  assert.equal(useDateTimePreferences().date.value, 'iso')
  assert.equal(formatDateTime('2026-10-24T15:05:00Z', { timeZone: 'UTC', preference: { time: '24h' } }), '2026-10-24 15:05')
  assert.match(document.querySelector('.ik-datetime-prefs__now').textContent, /^\d{4}-\d{2}-\d{2} /)
})

const headers = () => [...document.querySelectorAll('.ik-calendar__weekday')].map(cell => cell.textContent.trim())

test('the calendar\'s week starts on the chosen first day', async () => {
  const prefs = useDateTimePreferences()
  prefs.weekStart.value = 'sun'
  mounted = mount(DateCalendar, { modelValue: '2026-10-24' })
  await settle()
  assert.deepEqual(headers(), ['Su', 'Mo', 'Tu', 'We', 'Th', 'Fr', 'Sa'])
  // October 2026 begins on a Thursday: four days of September lead it.
  assert.equal(document.querySelector('.ik-calendar__day').dataset.day, '2026-09-27')
  prefs.weekStart.value = 'mon'
  await settle()
  assert.deepEqual(headers(), ['Mo', 'Tu', 'We', 'Th', 'Fr', 'Sa', 'Su'])
  assert.equal(document.querySelector('.ik-calendar__day').dataset.day, '2026-09-28')
  prefs.weekStart.value = 'sat'
  await settle()
  assert.equal(headers()[0], 'Sa')
  assert.equal(document.querySelector('.ik-calendar__day').dataset.day, '2026-09-26')
})

test('a day is picked by click and by the keyboard; one outside min–max is off', async () => {
  const picked = []
  mounted = mount(DateCalendar, { modelValue: '2026-10-24', max: '2026-10-25', onPick: value => picked.push(value) })
  await settle()
  document.querySelector('[data-day="2026-10-20"]').click()
  await settle()
  assert.equal(document.querySelector('[data-day="2026-10-26"]').disabled, true)
  const grid = document.querySelector('.ik-calendar__grid')
  grid.dispatchEvent(new window.KeyboardEvent('keydown', { key: 'ArrowRight', bubbles: true }))
  await settle()
  document.activeElement.click()
  await settle()
  assert.deepEqual(picked, ['2026-10-20', '2026-10-21'])
})

// The day it is now on `zone`'s clock, as yyyy-MM-dd.
const dayIn = zone => new Intl.DateTimeFormat('en-CA', { timeZone: zone, year: 'numeric', month: '2-digit', day: '2-digit' }).format(new Date())

test('the calendar\'s today is the chosen zone\'s, as the headings\' Today is', async () => {
  const prefs = useDateTimePreferences()
  // Fourteen hours east and eleven west of UTC: at any moment one of them
  // is on another day than this machine.
  for (const zone of ['Pacific/Kiritimati', 'Pacific/Pago_Pago']) {
    prefs.timeZone.value = zone
    mounted = mount(DateCalendar, {})
    await settle()
    assert.equal(document.querySelector('[aria-current="date"]')?.dataset.day, dayIn(zone), zone)
    assert.equal(todayKey(), dayIn(zone), `todayKey() on ${zone}`)
    assert.equal(formatDayHeading(dayIn(zone)), 'Today', `the heading on ${zone}`)
    mounted.unmount()
    mounted = undefined
  }
  prefs.timeZone.value = null
})

test('the keyboard stops at min and max: the focused day is never one that is off', async () => {
  mounted = mount(DateCalendar, { modelValue: '2026-10-24', min: '2026-10-22', max: '2026-10-25' })
  await settle()
  const grid = document.querySelector('.ik-calendar__grid')
  const press = async key => {
    grid.dispatchEvent(new window.KeyboardEvent('keydown', { key, bubbles: true }))
    await settle()
  }
  const stop = () => [...document.querySelectorAll('.ik-calendar__day[tabindex="0"]')].map(day => [day.dataset.day, day.disabled])
  await press('ArrowRight')
  await press('ArrowRight')
  assert.deepEqual(stop(), [['2026-10-25', false]], 'ArrowRight stops at max')
  assert.equal(document.activeElement.dataset.day, '2026-10-25')
  await press('PageDown')
  assert.deepEqual(stop(), [['2026-10-25', false]], 'PageDown stops at max')
  await press('ArrowUp')
  assert.deepEqual(stop(), [['2026-10-22', false]], 'ArrowUp stops at min')
  await press('Home')
  assert.deepEqual(stop(), [['2026-10-22', false]], 'Home stops at min')
  assert.equal(document.activeElement.dataset.day, '2026-10-22')
})

const tabStop = () => [...document.querySelectorAll('.ik-calendar__day[tabindex="0"]')].map(day => [day.dataset.day, day.disabled])

test('a value outside min–max, at mount or later, focuses the nearest day that is on', async () => {
  const { h, ref } = await import('vue')
  mounted = mount(DateCalendar, { modelValue: '2026-10-28', min: '2026-10-22', max: '2026-10-25' })
  await settle()
  assert.deepEqual(tabStop(), [['2026-10-25', false]], 'at mount')
  mounted.unmount()
  const value = ref('2026-10-24')
  mounted = mount({ render: () => h(DateCalendar, { modelValue: value.value, min: '2026-10-22', max: '2026-10-25' }) })
  await settle()
  value.value = '2026-10-28'
  await settle()
  assert.deepEqual(tabStop(), [['2026-10-25', false]], 'a later value')
  value.value = '2026-10-01'
  await settle()
  assert.deepEqual(tabStop(), [['2026-10-22', false]], 'a later value before min')
})

test('the month arrow into a month cut short by max lands on max, not on a day that is off', async () => {
  mounted = mount(DateCalendar, { modelValue: '2026-11-30', max: '2026-12-10' })
  await settle()
  document.querySelector('.ik-calendar__step[aria-label="Next month"]').click()
  await settle()
  assert.deepEqual(tabStop(), [['2026-12-10', false]])
})

test('dayRange is the chosen zone\'s midnights, as todayKey\'s day; a 25-hour day stays whole', () => {
  const prefs = useDateTimePreferences()
  prefs.timeZone.value = 'Pacific/Kiritimati'
  assert.deepEqual(dayRange('2026-11-25'), { since: '2026-11-24T10:00:00.000Z', until: '2026-11-25T10:00:00.000Z' })
  assert.deepEqual(dayRange('2026-11-24', '2026-11-25'), { since: '2026-11-23T10:00:00.000Z', until: '2026-11-25T10:00:00.000Z' })
  // New York leaves summer time on 1 Nov 2026: that day is 25 hours long.
  prefs.timeZone.value = 'America/New_York'
  assert.deepEqual(dayRange('2026-11-01'), { since: '2026-11-01T04:00:00.000Z', until: '2026-11-02T05:00:00.000Z' })
  assert.deepEqual(dayRange('2026-03-08'), { since: '2026-03-08T05:00:00.000Z', until: '2026-03-09T04:00:00.000Z' })
  // Santiago's clock skips midnight on 6 Sep 2026 (00:00 → 01:00): the day
  // begins at the jump. Havana's repeats it on 1 Nov 2026: the first one.
  assert.deepEqual(dayRange('2026-09-06', '2026-09-06', 'America/Santiago'), { since: '2026-09-06T04:00:00.000Z', until: '2026-09-07T03:00:00.000Z' })
  assert.deepEqual(dayRange('2026-11-01', '2026-11-01', 'America/Havana'), { since: '2026-11-01T04:00:00.000Z', until: '2026-11-02T05:00:00.000Z' })
  // An explicit zone wins; an end before the start, or no day, is null.
  assert.deepEqual(dayRange('2026-11-25', '2026-11-25', 'UTC'), { since: '2026-11-25T00:00:00.000Z', until: '2026-11-26T00:00:00.000Z' })
  assert.equal(dayRange('2026-11-25', '2026-11-24'), null)
  assert.equal(dayRange('2026-02-30'), null)
  prefs.timeZone.value = null
})

test('a typed day and time are the chosen zone\'s, there and back', () => {
  const prefs = useDateTimePreferences()
  prefs.timeZone.value = 'America/Los_Angeles'
  assert.equal(zoneInstant('2026-12-25', '15:30'), '2026-12-25T23:30:00.000Z')
  assert.equal(zoneInstant('2026-07-25', '15:30'), '2026-07-25T22:30:00.000Z')
  const at = Date.parse('2026-12-26T01:15:00Z')
  assert.deepEqual([todayKey(at), timeKey(at)], ['2026-12-25', '17:15'])
  assert.equal(timeKey(new Date(at)), '17:15')
  // The clocks go back at 02:00 on 1 November and forward at 02:00 on 8 March:
  // the first 01:30 of the two, and 02:30, which there is not, an hour later.
  assert.equal(zoneInstant('2026-11-01', '01:30'), '2026-11-01T08:30:00.000Z')
  assert.equal(zoneInstant('2026-03-08', '02:30'), '2026-03-08T10:30:00.000Z')
  // Later on those days the clock has changed, and that offset counts.
  assert.equal(zoneInstant('2026-11-01', '10:00'), '2026-11-01T18:00:00.000Z')
  assert.equal(zoneInstant('2026-03-08', '10:00'), '2026-03-08T17:00:00.000Z')
  // An explicit zone wins, one with half an hour too.
  assert.equal(zoneInstant('2026-12-25', '00:10', 'Asia/Kolkata'), '2026-12-24T18:40:00.000Z')
  assert.equal(timeKey(Date.parse('2026-12-24T18:40:00Z'), 'Asia/Kolkata'), '00:10')
  // A year on its way to 2026 is that year; a day or time there is not is null.
  assert.equal(zoneInstant('0020-12-25', '10:00', 'UTC'), '0020-12-25T10:00:00.000Z')
  // The seconds a TimeInput keeps from a stored value count.
  assert.equal(zoneInstant('2026-12-25', '09:30:15', 'UTC'), '2026-12-25T09:30:15.000Z')
  for (const [day, time] of [['0000-01-01', '00:00'], ['', '10:00'], ['2026-12-25', ''], ['2026-02-30', '10:00'], ['2026-12-25', '24:00'], ['2026-12-25', '9:5']]) {
    assert.equal(zoneInstant(day, time), null, `${day} ${time}`)
  }
  prefs.timeZone.value = null
})
