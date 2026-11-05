// `node:assert/strict` with failure messages that stay small when a value
// is a happy-dom node, window or event.
//
// On failure node:assert renders both values with `getters: true` and a
// depth of 1000, which walks the whole happy-dom document through every
// getter. One failing `strictEqual(document.activeElement, button)` grows
// the test process by gigabytes, and inside a mounted app by tens of
// gigabytes until the kernel kills it. Here such values are replaced by a
// short label (`<button#save.ik-btn>#3`) before node:assert compares them.
// The label carries a per-object number, so two distinct nodes never
// compare equal and the same node always does.
import strict from 'node:assert/strict'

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
    const tag = value.tagName.toLowerCase()
    const elementId = value.id ? `#${value.id}` : ''
    const classes = typeof value.className === 'string' && value.className.trim()
      ? `.${value.className.trim().split(/\s+/).join('.')}`
      : ''
    return `<${tag}${elementId}${classes}>#${id}`
  }
  if (typeof value.nodeType === 'number') return `${value.nodeName}#${id}`
  if (typeof Event === 'function' && value instanceof Event) return `${value.constructor.name}(${value.type})#${id}`
  return `Window#${id}`
}

/**
 * Replace DOM values, also inside arrays and plain objects, by their labels.
 * A container without a DOM value inside is returned as it is.
 */
function bounded(value, depth = 0) {
  if (isDomValue(value)) return label(value)
  if (depth > 8 || value === null || typeof value !== 'object') return value
  let entries
  if (Array.isArray(value)) entries = value.map((item, index) => [index, item])
  else {
    const proto = Object.getPrototypeOf(value)
    if (proto !== Object.prototype && proto !== null) return value
    entries = Object.entries(value)
  }
  let changed = false
  const mapped = entries.map(([key, item]) => {
    const next = bounded(item, depth + 1)
    if (next !== item) changed = true
    return [key, next]
  })
  if (!changed) return value
  return Array.isArray(value) ? mapped.map(([, item]) => item) : Object.fromEntries(mapped)
}

// These compare by reference, so only a DOM value itself is labelled: a
// container must stay the very object the test passed.
const identity = ['equal', 'notEqual', 'strictEqual', 'notStrictEqual']
const structural = ['deepEqual', 'notDeepEqual', 'deepStrictEqual', 'notDeepStrictEqual', 'partialDeepStrictEqual']

function assert(value, message) {
  return strict(value, message)
}
Object.assign(assert, strict)
for (const name of identity) {
  assert[name] = function (actual, expected, message) {
    const own = value => (isDomValue(value) ? label(value) : value)
    return strict[name](own(actual), own(expected), message)
  }
}
for (const name of structural) {
  if (typeof strict[name] !== 'function') continue
  assert[name] = function (actual, expected, message) {
    return strict[name](bounded(actual), bounded(expected), message)
  }
}
assert.strict = assert

export default assert
