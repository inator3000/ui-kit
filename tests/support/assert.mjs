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

// Two parts rendered one after the other: a value's own header (an Error's
// `[Error: boom]`, a typed array's first items) and what follows it (its
// keys, the cut label).
class Rendered {
  constructor(head, tail) { this.head = head; this.tail = tail }
  [inspect.custom](depth, options, inspectFn = inspect) {
    const nested = { ...options, depth }
    return `${inspectFn(this.head, nested)} ${inspectFn(this.tail, nested)}`
  }
}

// A value `inspect` renders with a header of its own, kept as a bare copy
// (or a label) so that its own keys go through the object branch like any
// other's: an Error's `details`, a function's statics, a Date's extra
// field would otherwise be rendered by `inspect` with no budget and no DOM
// labels. An Error keeps `name: message`; its stack is not a value. A
// function keeps its kind (`[AsyncFunction: af]`, `[class Bar]`), read
// from its prototype against the intrinsic ones, not from a `constructor`
// or `Symbol.toStringTag` property that may be an accessor or a spoof;
// `name` and `message` are property reads.
const functionKinds = new Map([
  [Object.getPrototypeOf(async function () {}), 'AsyncFunction'],
  [Object.getPrototypeOf(function* () {}), 'GeneratorFunction'],
  [Object.getPrototypeOf(async function* () {}), 'AsyncGeneratorFunction'],
])
function header(value) {
  if (typeof value === 'function') {
    // A class starts with the keyword and has an own non-writable `prototype`; a method named `class` (with or
    // without a comment before its parentheses) and `classify(){}` have no own `prototype`. The source text alone
    // cannot tell `class/*c*/Q{}` from `class/*c*/(){}`.
    const isClass = /^class\b/.test(Function.prototype.toString.call(value)) && Object.getOwnPropertyDescriptor(value, 'prototype')?.writable === false
    const kind = isClass ? 'class' : functionKinds.get(Object.getPrototypeOf(value)) ?? 'Function'
    return new Label(isClass ? `[class ${value.name || '(anonymous)'}]` : `[${kind}: ${value.name || '(anonymous)'}]`)
  }
  if (value instanceof Error) return new Label(`[${String(value.name)}: ${String(value.message).slice(0, 500)}]`)
  if (value instanceof Date) return new Date(value.getTime())
  if (value instanceof RegExp) return new RegExp(value.source, value.flags)
  return null
}

const DEPTH = 4
const MAX_LENGTH = 4000
// Entries (array items, Map and Set entries, object keys) copied for one
// rendered value, all its containers together: the work a failure costs is
// bounded before its message is, not only the message's length.
const MAX_ITEMS = 200

// A copy for rendering only: DOM values become labels in every container
// shape the copy walks into, anything deeper than DEPTH is cut off, and
// the copy stops at MAX_ITEMS entries. Accessors are not run (a getter may
// be a document walk of its own); a value reached twice is copied once,
// and each further reference pays the copy's entries again (`inspect`
// renders it again there), so a value shared widely is cut, not multiplied.
function printable(root) {
  let budget = MAX_ITEMS
  const copies = new Map()
  const walking = new Set()
  const take = count => {
    const taken = Math.min(count, budget)
    budget -= taken
    return taken
  }
  const cut = (left, what) => new Label(`… ${left} more ${what}`)
  function walk(value, depth) {
    if (value === null || (typeof value !== 'object' && typeof value !== 'function')) return value
    if (isDomValue(value)) return new Label(label(value))
    if (walking.has(value)) return new Label('[Circular]')
    if (copies.has(value)) {
      const { copy, cost } = copies.get(value)
      if (cost > budget) return cut(cost, 'entries')
      budget -= cost
      return copy
    }
    const own = header(value)
    if (depth >= DEPTH) return own ?? new Label(Array.isArray(value) ? '[Array]' : `[${value.constructor?.name ?? 'Object'}]`)
    walking.add(value)
    const before = budget
    const next = item => walk(item, depth + 1)
    let copy
    if (ArrayBuffer.isView(value)) {
      // A typed array or a Buffer: its items are primitives, so the first
      // ones under the budget render as themselves (`Uint8Array(200) [ … ]`),
      // never its million own keys listed; a DataView has no items to show.
      if (value instanceof DataView) {
        copy = new Label(`DataView(${value.byteLength})`)
      } else {
        const taken = take(value.length)
        const head = value.subarray(0, taken)
        copy = taken < value.length ? new Rendered(head, cut(value.length - taken, 'items')) : head
      }
    } else if (Array.isArray(value)) {
      const length = value.length
      const taken = take(length)
      copy = []
      for (let at = 0; at < taken; at += 1) copy.push(next(value[at]))
      if (taken < length) copy.push(cut(length - taken, 'items'))
    } else if (value instanceof Map || value instanceof Set) {
      const taken = take(value.size)
      copy = value instanceof Map ? new Map() : new Set()
      let at = 0
      for (const entry of value) {
        if (at >= taken) break
        if (copy instanceof Map) copy.set(next(entry[0]), next(entry[1]))
        else copy.add(next(entry))
        at += 1
      }
      if (taken < value.size) {
        if (copy instanceof Map) copy.set(new Label('…'), cut(value.size - taken, 'entries'))
        else copy.add(cut(value.size - taken, 'entries'))
      }
    } else {
      const fields = {}
      // The keys alone (one list), then a descriptor for each taken key
      // only. An Error's `cause` and an AggregateError's `errors` are its
      // own but not enumerable.
      const keys = Object.keys(value)
      if (value instanceof Error) {
        for (const key of ['cause', 'errors']) if (Object.hasOwn(value, key) && !keys.includes(key)) keys.push(key)
      }
      const taken = take(keys.length)
      for (const key of keys.slice(0, taken)) {
        const descriptor = Object.getOwnPropertyDescriptor(value, key)
        fields[key] = descriptor && 'value' in descriptor ? next(descriptor.value) : new Label('[Getter]')
      }
      if (taken < keys.length) fields['…'] = cut(keys.length - taken, 'keys')
      if (own) {
        copy = keys.length ? new Rendered(own, fields) : own
      } else {
        copy = fields
        const name = value.constructor?.name
        if (name && name !== 'Object') Object.defineProperty(copy, Symbol.toStringTag, { value: name })
      }
    }
    walking.delete(value)
    copies.set(value, { copy, cost: before - budget })
    return copy
  }
  return walk(root, 0)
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
  // Each operand rendered once, for the message and the error's own fields.
  const shownActual = render(actual)
  const shownExpected = render(expected)
  const values = `actual: ${shownActual}\nexpected: ${shownExpected}`
  // operator 'fail' keeps node:assert from appending its own diff of the
  // two rendered strings; the real operator is restored afterwards.
  const error = new strict.AssertionError({
    message: message === undefined ? `${descriptions[name]}\n\n${values}` : `${message}\n\n${values}`,
    actual: shownActual,
    expected: shownExpected,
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
