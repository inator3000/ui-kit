import assert from './support/assert.mjs'
import test, { after, afterEach } from 'node:test'
import { closeDom, loadModule, mount, settle } from './support/dom.mjs'

// Settings → Account has a Preferences group out of the box, and what is
// picked there is what the page writes; the kit's calendar starts its week
// on the chosen day.
const { SettingsAccountPage, DateCalendar, useDateTimePreferences, disconnectAccountPreferences, formatDateTime } = await loadModule('/dist/v2.js')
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
  mounted = mount(SettingsAccountPage, { user: { name: 'misaka' } })
  await settle()
  assert.ok(groupTitles().includes('Preferences'), groupTitles().join(', '))
  const rows = [...document.querySelectorAll('.ik-datetime-prefs .ik-settings-row')].map(row => row.textContent)
  assert.ok(rows.some(text => text.includes('Date format')))
  assert.ok(rows.some(text => text.includes('First day of the week')))
  assert.ok(rows.some(text => text.includes('Time zone')))
  mounted.unmount()
  mounted = mount(SettingsAccountPage, { user: { name: 'misaka' }, preferences: false })
  await settle()
  assert.ok(!groupTitles().includes('Preferences'))
})

test('picking a date format there changes how the page writes dates', async () => {
  mounted = mount(SettingsAccountPage, { user: { name: 'misaka' } })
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
