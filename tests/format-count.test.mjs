import assert from 'node:assert/strict'
import test, { after, afterEach } from 'node:test'
import { closeDom, loadModule, mount, settle } from './support/dom.mjs'

const { h } = await import('vue')
const { MetricCard, formatCount } = await loadModule('/dist/index.js')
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
