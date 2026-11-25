// DateTimeFormatSettings, the drop-in Settings card for the date and time
// format (ui-kit#129): choosing 24h or a date format stores it and every date
// on the open page changes at once, the example shows the choice, and the
// hint says the choice is per browser and per application.
import assert from './support/assert.mjs'
import test, { after, afterEach } from 'node:test'
import { accessibleName, closeDom, loadModule, mount, settle } from './support/dom.mjs'
import { useBuiltStyles } from './support/styles.mjs'

localStorage.clear()
const { DateTimeFormatSettings, FilterDateRange, formatDateTime, formatDate, useDateTimeFormat } = await loadModule('/dist/index.js')
const { h } = await import('vue')
useBuiltStyles()
after(closeDom)

let mounted
afterEach(async () => {
  mounted?.unmount()
  mounted = undefined
  const { time, date } = useDateTimeFormat()
  time.value = 'auto'
  date.value = 'auto'
  await settle()
})

const STAMP = '2026-10-24T15:05:00Z'

// A page beside the settings: a date the application formats with the kit.
const Page = {
  render: () => h('div', [
    h(DateTimeFormatSettings),
    h('output', { id: 'stamp' }, formatDateTime(STAMP, { locale: 'en-US', timeZone: 'UTC' })),
  ]),
}

const radio = (group, label) => [...document.querySelectorAll(`[role="radiogroup"][aria-label="${group}"] [role="radio"]`)]
  .find(option => option.textContent.trim() === label)
const checked = group => document.querySelector(`[role="radiogroup"][aria-label="${group}"] [aria-checked="true"]`)?.textContent.trim()
const stamp = () => document.getElementById('stamp').textContent
const example = () => document.querySelector('.ak-datetime-format-example__value').textContent

test('the card offers Auto, 24h and 12h, and Auto and three dates named by today', async () => {
  mounted = mount(Page)
  await settle()
  const options = group => [...document.querySelectorAll(`[role="radiogroup"][aria-label="${group}"] [role="radio"]`)]
    .map(option => option.textContent.trim())
  assert.deepEqual(options('Time format'), ['Auto', '24h', '12h'])
  const today = Date.now()
  assert.deepEqual(options('Date format'), [
    'Auto',
    formatDate(today, { preference: { date: 'named' } }),
    formatDate(today, { preference: { date: 'dotted' } }),
    formatDate(today, { preference: { date: 'iso' } }),
  ])
  assert.equal(checked('Time format'), 'Auto')
  assert.equal(checked('Date format'), 'Auto')
  // Each picker is a fieldset named by its caption.
  assert.equal(document.querySelectorAll('fieldset legend').length, 2)
  assert.match(document.body.textContent, /Saved in this browser for this app only: set it once in each app\./)
})

test('choosing 24h and a date format stores them and changes the open page and the example', async () => {
  mounted = mount(Page)
  await settle()
  assert.equal(stamp(), 'Oct 24, 2026, 3:05 PM')

  radio('Time format', '24h').click()
  await settle()
  assert.equal(checked('Time format'), '24h')
  assert.equal(localStorage.getItem('inator.timeFormat'), '24h')
  assert.equal(stamp(), 'Oct 24, 2026, 15:05')
  assert.doesNotMatch(example(), /[AP]M/)

  radio('Date format', formatDate(Date.now(), { preference: { date: 'dotted' } })).click()
  await settle()
  assert.equal(localStorage.getItem('inator.dateFormat'), 'dotted')
  assert.equal(stamp(), '24.10.2026, 15:05')
  assert.match(example(), /^\d{2}\.\d{2}\.\d{4}, \d{2}:\d{2}$/)

  radio('Time format', '12h').click()
  await settle()
  assert.equal(stamp(), '24.10.2026, 3:05 PM')
  assert.match(example(), /[AP]M$/)
})

test('a change made in another tab of the application reaches this page', async () => {
  mounted = mount(Page)
  await settle()
  localStorage.setItem('inator.timeFormat', '24h')
  window.dispatchEvent(new window.StorageEvent('storage', { key: 'inator.timeFormat', newValue: '24h' }))
  await settle()
  assert.equal(checked('Time format'), '24h')
  assert.equal(stamp(), 'Oct 24, 2026, 15:05')
})

test('the radio groups have accessible names', async () => {
  mounted = mount(Page)
  await settle()
  const groups = [...document.querySelectorAll('[role="radiogroup"]')].map(group => accessibleName(group))
  assert.deepEqual(groups, ['Time format', 'Date format'])
})

test('FilterDateRange writes its days in the page date format', async () => {
  const start = new Date(2026, 9, 24).getTime()
  const end = new Date(2026, 9, 31).getTime()
  mounted = mount(FilterDateRange, { start, end })
  await settle()
  const fields = () => [...document.querySelectorAll('.inator-filter-date-range input')].map(input => input.value)
  assert.deepEqual(fields(), ['2026-10-24', '2026-10-31'])
  useDateTimeFormat().date.value = 'dotted'
  await settle()
  assert.deepEqual(fields(), ['24.10.2026', '31.10.2026'])
  useDateTimeFormat().date.value = 'named'
  await settle()
  assert.deepEqual(fields(), ['24 Oct 2026', '31 Oct 2026'])
})

test('signed in, the card says the choice is the account\'s, not this browser\'s', async () => {
  const { connectAccountPreferences, disconnectAccountPreferences } = await loadModule('/dist/v2.js')
  const account = { date_format: 'auto', clock: 'auto', week_start: 'auto', time_zone: null, detected_time_zone: 'UTC', detected_locale: 'en-US' }
  await connectAccountPreferences({ preferences: account, save: async patch => ({ ...account, ...patch }), timeZone: 'UTC', locale: 'en-US' })
  try {
    mounted = mount(Page)
    await settle()
    assert.match(document.body.textContent, /Saved on your account/)
    assert.doesNotMatch(document.body.textContent, /Saved in this browser/)
  } finally {
    disconnectAccountPreferences()
  }
  await settle()
  assert.match(document.body.textContent, /Saved in this browser for this app only/)
})
