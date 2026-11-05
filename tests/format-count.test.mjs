import assert from './support/assert.mjs'
import test, { after, afterEach } from 'node:test'
import { closeDom, loadModule, mount, settle } from './support/dom.mjs'

const { h } = await import('vue')
const { MetricCard, formatCount, formatDuration } = await loadModule('/dist/index.js')
const runtime = await loadModule('/dist/runtime.js')
after(closeDom)

let mounted
afterEach(async () => {
  mounted?.unmount()
  mounted = undefined
  await settle()
})

test('formatCount groups a count for the locale', () => {
  assert.equal(formatCount(1234567, { locale: 'en-US' }), '1,234,567')
  assert.equal(formatCount(1234567, { locale: 'de-DE' }), '1.234.567')
  assert.equal(formatCount(0, { locale: 'en-US' }), '0')
  assert.equal(formatCount(-1234, { locale: 'en-US' }), '-1,234')
})

test('formatCount uses the reader\'s locale by default, like toLocaleString()', () => {
  assert.equal(formatCount(1234567), (1234567).toLocaleString())
})

test('formatCount shows a dash, or the given text, for a missing count', () => {
  for (const value of [null, undefined, Number.NaN, Number.POSITIVE_INFINITY]) {
    assert.equal(formatCount(value), '—')
  }
  assert.equal(formatCount(null, { empty: 'n/a' }), 'n/a')
})

test('formatCount names the unit in the plural the count needs', () => {
  const events = { locale: 'en-US', unit: ['event', 'events'] }
  // "1 events" and "1 active months" were hand-written plurals in apps.
  assert.equal(formatCount(1, events), '1 event')
  assert.equal(formatCount(0, events), '0 events')
  assert.equal(formatCount(2, events), '2 events')
  assert.equal(formatCount(1234, events), '1,234 events')
  assert.equal(formatCount(-1, events), '-1 event')
})

test('formatCount takes a unit per plural category for languages with more than two', () => {
  const files = { locale: 'uk-UA', unit: { one: 'файл', few: 'файли', many: 'файлів', other: 'файлу' } }
  assert.equal(formatCount(1, files), '1 файл')
  assert.equal(formatCount(3, files), '3 файли')
  assert.equal(formatCount(5, files), '5 файлів')
  assert.equal(formatCount(21, files), '21 файл')
  assert.equal(formatCount(1.5, files), '1,5 файлу')
  // A category the record leaves out falls back to `other`.
  assert.equal(formatCount(5, { locale: 'uk-UA', unit: { one: 'файл', other: 'файлів' } }), '5 файлів')
})

test('formatCount keeps the empty text without a unit for a missing count', () => {
  assert.equal(formatCount(null, { unit: ['event', 'events'] }), '—')
})

test('formatCount is also exported from @inator/ui-kit/runtime', () => {
  assert.equal(runtime.formatCount(1234, { locale: 'en-US' }), '1,234')
})

function metricValue() {
  return document.querySelector('.inator-metric-card__value')?.textContent.trim()
}

test('MetricCard shows a numeric value as a grouped count', async () => {
  mounted = mount(MetricCard, { label: 'Accounts', value: 1234 })
  await settle()

  assert.equal(metricValue(), (1234).toLocaleString())
})

test('MetricCard shows a text value as given and a null value as a dash', async () => {
  mounted = mount({ render: () => [h(MetricCard, { label: 'Rate', value: '98%' }), h(MetricCard, { label: 'Free', value: null })] })
  await settle()

  const values = [...document.querySelectorAll('.inator-metric-card__value')].map(node => node.textContent.trim())
  assert.deepEqual(values, ['98%', '—'])
})

test('MetricCard keeps the value slot over the value prop, and renders no value without either', async () => {
  mounted = mount({
    render: () => [
      h(MetricCard, { label: 'Balance', value: 1 }, { value: () => '€10.00' }),
      h(MetricCard, { label: 'Nothing' }),
    ],
  })
  await settle()

  const values = [...document.querySelectorAll('.inator-metric-card__value')].map(node => node.textContent.trim())
  assert.deepEqual(values, ['€10.00'])
})

test('formatCount takes the unit plural from copyLocale and the digits from locale', () => {
  // English copy on every account: the plural follows English, not the reader's
  // number locale ("1 watches" in ja-JP, "21 watch" in uk-UA were the bugs).
  const watches = unit => locale => formatCount(unit, { locale, copyLocale: 'en', unit: ['watch', 'watches'] })
  assert.equal(watches(1)('en-US'), '1 watch')
  assert.equal(watches(1234)('en-US'), '1,234 watches')
  assert.equal(watches(1)('ja-JP'), '1 watch')
  assert.equal(watches(2)('ja-JP'), '2 watches')
  assert.equal(watches(21)('uk-UA'), '21 watches')
  assert.equal(watches(1234)('uk-UA'), '1\u00a0234 watches')
  assert.equal(watches(1)('de-DE'), '1 watch')
  assert.equal(watches(1234)('de-DE'), '1.234 watches')
  assert.equal(watches(1.5)('de-DE'), '1,5 watches')
})

test('formatCount without copyLocale keeps taking the plural from locale', () => {
  const files = { locale: 'uk-UA', unit: { one: 'файл', few: 'файли', many: 'файлів', other: 'файлу' } }
  assert.equal(formatCount(21, files), '21 файл')
  assert.equal(formatCount(21, { ...files, copyLocale: 'uk-UA' }), '21 файл')
})

test('formatDuration writes minutes as hours and minutes, dropping a zero part', () => {
  const en = { locale: 'en-US' }
  assert.equal(formatDuration(222, en), '3h 42m')
  assert.equal(formatDuration(180, en), '3h')
  assert.equal(formatDuration(42, en), '42m')
  assert.equal(formatDuration(0, en), '0m')
  assert.equal(formatDuration(74_045, en), '1,234h 5m')
  assert.equal(formatDuration(41.6, en), '42m')
  assert.equal(formatDuration(-90, en), '-1h 30m')
})

test('formatDuration takes the unit words from copyLocale and the digits from locale', () => {
  const english = locale => minutes => formatDuration(minutes, { locale, copyLocale: 'en' })
  assert.equal(english('uk-UA')(222), '3h 42m')
  assert.equal(english('uk-UA')(74_045), '1\u00a0234h 5m')
  assert.equal(english('ja-JP')(74_045), '1,234h 5m')
  assert.equal(english('de-DE')(74_045), '1.234h 5m')
  assert.equal(english('ar-EG')(74_045), '١٬٢٣٤h ٥m')
  assert.equal(formatDuration(222, { locale: 'de-DE', copyLocale: 'en', unitDisplay: 'long' }), '3 hours 42 minutes')
  assert.equal(formatDuration(61, { locale: 'de-DE', copyLocale: 'en', unitDisplay: 'long' }), '1 hour 1 minute')
})

test('formatDuration without copyLocale words the units in the number locale', () => {
  assert.equal(formatDuration(222, { locale: 'uk-UA' }), '3г 42х')
  assert.equal(formatDuration(222, { locale: 'de-DE', unitDisplay: 'long' }), '3 Stunden 42 Minuten')
  assert.equal(formatDuration(222, { locale: 'ja-JP', unitDisplay: 'short' }), '3 時間 42 分')
})

test('formatDuration shows a dash, or the given text, for a missing duration', () => {
  for (const value of [null, undefined, Number.NaN, Number.NEGATIVE_INFINITY]) {
    assert.equal(formatDuration(value), '—')
  }
  assert.equal(formatDuration(null, { empty: 'n/a' }), 'n/a')
})

test('formatDuration is also exported from @inator/ui-kit/runtime', () => {
  assert.equal(runtime.formatDuration(222, { locale: 'en-US' }), '3h 42m')
})
