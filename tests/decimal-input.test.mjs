import assert from './support/assert.mjs'
import test from 'node:test'

const { parseDecimalInput } = await import('../dist/runtime.js')

// A decimal typed with a comma (phone keypads, most European locales) is the
// same number as one typed with a point.
test('a point or a comma reads as the decimal mark', () => {
  for (const [typed, value] of [
    ['80,5', 80.5], ['78.5', 78.5], [' 36,65 ', 36.65], [',5', 0.5], ['-1,5', -1.5], ['0,500', 0.5], ['120', 120],
  ]) {
    assert.deepEqual(parseDecimalInput(typed), { valid: true, value }, typed)
  }
})

test('blank is no value, and a number passes through', () => {
  assert.deepEqual(parseDecimalInput('  '), { valid: true, value: null })
  assert.deepEqual(parseDecimalInput(null), { valid: true, value: null })
  assert.deepEqual(parseDecimalInput(80.5), { valid: true, value: 80.5 })
  assert.deepEqual(parseDecimalInput(Number.NaN), { valid: false })
})

// Saving a different number than the one meant is worse than asking again.
test('text that is not one plain number is invalid', () => {
  for (const typed of ['80,5,1', '1,000', '12,345', '1.000,5', '1e3', '80 5', 'abc', '5,', '--1']) {
    assert.deepEqual(parseDecimalInput(typed), { valid: false }, typed)
  }
})
