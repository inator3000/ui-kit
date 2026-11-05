// `node:assert/strict` with failure messages that stay small when a value
// is, or contains, a happy-dom node, window or event.
//
// On failure node:assert renders both values with `getters: true` and a
// depth of 1000, which walks the whole happy-dom document through every
// getter. One failing `strictEqual(document.activeElement, button)` grows
// the test process by gigabytes, and inside a mounted app by tens of
// gigabytes until the kernel kills it.
//
// The comparisons here keep node:assert's semantics exactly: they run on
// the original values. Only the failure is different: when either value is
// an object, the error carries a bounded rendering in which DOM values
// appear as short labels (`<button#save.ik-btn>#3`, numbered per object).
// Failures on primitives are left to node:assert and read as before.
import strict from 'node:assert/strict'
import { inspect, isDeepStrictEqual } from 'node:util'

const ids = new WeakMap()
let nextId = 1

function isDomValue(value) {
  if (value === null || typeof value !== 'object') return false
  if (typeof value.nodeType === 'number') return true
  if (typeof Event === 'function' && value instanceof Event) return true
  return 'happyDOM' in value
}

function label(value) {
  if (!ids.has(value)) ids.set(value, nextId++)
  const id = ids.get(value)
  if (value.nodeType === 1) {
    const tag = String(value.tagName ?? value.nodeName ?? 'node').toLowerCase()
    const elementId = typeof value.id === 'string' && value.id ? `#${value.id}` : ''
    const classes = typeof value.className === 'string' && value.className.trim()
      ? `.${value.className.trim().split(/\s+/).join('.')}`
      : ''
    return `<${tag}${elementId}${classes}>#${id}`
  }
  if (typeof value.nodeType === 'number') return `${value.nodeName ?? 'node'}#${id}`
  if (typeof Event === 'function' && value instanceof Event) return `${value.constructor.name}(${value.type})#${id}`
  return `Window#${id}`
}

class Label {
  constructor(text) { this.text = text }
  [inspect.custom]() { return this.text }
}

const DEPTH = 4
const MAX_LENGTH = 4000

// A copy for rendering only: DOM values become labels in every container
// shape the copy walks into, and anything deeper is cut off.
function printable(value, depth = 0, seen = new WeakSet()) {
  if (value === null || (typeof value !== 'object' && typeof value !== 'function')) return value
  if (isDomValue(value)) return new Label(label(value))
  if (typeof value === 'function') return value
  if (seen.has(value)) return new Label('[Circular]')
  if (depth >= DEPTH) return new Label(Array.isArray(value) ? '[Array]' : `[${value.constructor?.name ?? 'Object'}]`)
  seen.add(value)
  const next = item => printable(item, depth + 1, seen)
  let copy
  if (Array.isArray(value)) copy = value.map(next)
  else if (value instanceof Map) copy = new Map([...value].map(([key, item]) => [next(key), next(item)]))
  else if (value instanceof Set) copy = new Set([...value].map(next))
  else if (value instanceof Date || value instanceof RegExp || value instanceof Error) copy = value
  else {
    copy = {}
    for (const key of Object.keys(value)) {
      try { copy[key] = next(value[key]) } catch { copy[key] = new Label('[Throws]') }
    }
    const name = value.constructor?.name
    if (name && name !== 'Object') Object.defineProperty(copy, Symbol.toStringTag, { value: name })
  }
  seen.delete(value)
  return copy
}

function render(value) {
  const text = inspect(printable(value), { depth: DEPTH + 1, getters: false, maxArrayLength: 20, maxStringLength: 500, breakLength: 100 })
  return text.length > MAX_LENGTH ? `${text.slice(0, MAX_LENGTH)}… (${text.length - MAX_LENGTH} more characters)` : text
}

const isObject = value => value !== null && (typeof value === 'object' || typeof value === 'function')

const descriptions = {
  equal: 'Expected values to be strictly equal:',
  strictEqual: 'Expected values to be strictly equal:',
  notEqual: 'Expected "actual" to be strictly unequal to:',
  notStrictEqual: 'Expected "actual" to be strictly unequal to:',
  deepEqual: 'Expected values to be strictly deep-equal:',
  deepStrictEqual: 'Expected values to be strictly deep-equal:',
  notDeepEqual: 'Expected "actual" not to be strictly deep-equal to:',
  notDeepStrictEqual: 'Expected "actual" not to be strictly deep-equal to:',
}

const comparisons = {
  equal: Object.is,
  strictEqual: Object.is,
  notEqual: (a, b) => !Object.is(a, b),
  notStrictEqual: (a, b) => !Object.is(a, b),
  deepEqual: isDeepStrictEqual,
  deepStrictEqual: isDeepStrictEqual,
  notDeepEqual: (a, b) => !isDeepStrictEqual(a, b),
  notDeepStrictEqual: (a, b) => !isDeepStrictEqual(a, b),
}

function fail(name, actual, expected, message, stackStartFn) {
  if (message instanceof Error) throw message
  const values = `actual: ${render(actual)}\nexpected: ${render(expected)}`
  // operator 'fail' keeps node:assert from appending its own diff of the
  // two rendered strings; the real operator is restored afterwards.
  const error = new strict.AssertionError({
    message: message === undefined ? `${descriptions[name]}\n\n${values}` : `${message}\n\n${values}`,
    actual: render(actual),
    expected: render(expected),
    operator: 'fail',
    stackStartFn,
  })
  error.operator = name
  error.generatedMessage = message === undefined
  throw error
}

function assert(value, message) {
  return strict(value, message)
}
Object.assign(assert, strict)
for (const [name, passes] of Object.entries(comparisons)) {
  assert[name] = function compare(actual, expected, message) {
    if (!isObject(actual) && !isObject(expected)) return strict[name](actual, expected, message)
    if (!passes(actual, expected)) fail(name, actual, expected, message, compare)
  }
}
// partialDeepStrictEqual has no util counterpart; it is unused here, and
// failing loudly beats rendering a document if someone reaches for it.
assert.partialDeepStrictEqual = () => {
  throw new Error('partialDeepStrictEqual is not bounded by tests/support/assert.mjs; use deepEqual')
}
assert.strict = assert

export default assert
