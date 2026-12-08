// The MeasurementExplorer chart's x axis in the page's date and time format
// (ui-kit#129): a span of two days or less carries the time (24h is 17:59,
// never 05:59 PM), a longer one the day, a year or more a short year, and
// eighteen months or more the month.
import assert from './support/assert.mjs'
import test, { after, afterEach } from 'node:test'
import { closeDom, loadModule } from './support/dom.mjs'

const { buildMeasurementChart } = await loadModule('/src/v2/measurements/measurementChart.ts')
const { useDateTimePreferences: useDateTimeFormat } = await loadModule('/src/v2/datetime/preferences.ts')
after(closeDom)

const preference = useDateTimeFormat()
afterEach(() => {
  preference.time.value = 'auto'
  preference.date.value = 'auto'
})

function axis(dateFrom, dateTo, date, time = 'auto') {
  preference.date.value = date
  preference.time.value = time
  return buildMeasurementChart({
    width: 900, members: [], events: [], seriesColors: ['#ff7a1a'], dateFrom, dateTo, timeZone: 'UTC',
  }).xTicks.map(tick => tick.label)
}

test('a day: the date and the time in the chosen hour cycle', () => {
  // The day runs to 23:59:59.999, so the inner ticks fall a minute early.
  assert.deepEqual(axis('2026-10-24', '2026-10-24', 'dotted', '24h').slice(0, 4), [
    '24.10 00:00', '24.10 05:59', '24.10 11:59', '24.10 17:59',
  ])
  assert.deepEqual(axis('2026-10-24', '2026-10-24', 'named', '12h').slice(0, 4), [
    '24 Oct 12:00 AM', '24 Oct 05:59 AM', '24 Oct 11:59 AM', '24 Oct 05:59 PM',
  ])
  assert.deepEqual(axis('2026-10-24', '2026-10-24', 'iso', '24h').slice(2, 4), ['10-24 11:59', '10-24 17:59'])
  // Auto dates keep the locale's, with the chosen hour cycle.
  assert.match(axis('2026-10-24', '2026-10-24', 'auto', '24h')[3], /17:59/)
  assert.doesNotMatch(axis('2026-10-24', '2026-10-24', 'auto', '24h').join(' '), /[AP]M/)
})

test('weeks: the day and month', () => {
  assert.equal(axis('2026-01-01', '2026-02-15', 'named')[0], '1 Jan')
  assert.equal(axis('2026-01-01', '2026-02-15', 'dotted')[0], '01.01')
  assert.equal(axis('2026-01-01', '2026-02-15', 'iso')[0], '01-01')
})

test('a year: the day with the year', () => {
  assert.equal(axis('2025-01-01', '2026-01-15', 'named')[0], '1 Jan 25')
  assert.equal(axis('2025-01-01', '2026-01-15', 'dotted')[0], '01.01.25')
  assert.equal(axis('2025-01-01', '2026-01-15', 'iso')[0], '2025-01-01')
})

test('years: the month', () => {
  assert.equal(axis('2024-01-01', '2026-01-01', 'named')[0], 'Jan 2024')
  assert.equal(axis('2024-01-01', '2026-01-01', 'dotted')[0], '01.2024')
  assert.equal(axis('2024-01-01', '2026-01-01', 'iso')[0], '2024-01')
})
