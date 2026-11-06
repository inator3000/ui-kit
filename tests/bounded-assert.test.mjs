import test from 'node:test'
import { Window } from 'happy-dom'
import assert from './support/assert.mjs'

// A failing comparison of happy-dom values must cost a short message, not a
// walk of the whole document: with plain node:assert the first case below
// takes seconds and gigabytes, and inside a mounted app it grew one test
// process to 88 GB.

function page() {
  const window = new Window()
  window.document.body.innerHTML = '<main>' + '<p><button class="ik-btn">x</button></p>'.repeat(50) + '</main>'
  return window
}

test('a failing strictEqual on two nodes reports both briefly', () => {
  const window = page()
  const [first, second] = window.document.querySelectorAll('button')
  const before = process.memoryUsage().rss
  assert.throws(
    () => assert.strictEqual(first, second),
    error => error instanceof assert.AssertionError
      && error.message.length < 1000
      && /<button\.ik-btn>#\d+/.test(error.message),
  )
  assert.ok(process.memoryUsage().rss - before < 200e6)
  // A node on an Error (its `target`, its `cause`) is a label there too.
  const failed = new Error('boom', { cause: { node: first } })
  failed.target = second
  assert.throws(
    () => assert.equal({ failed }, {}),
    error => error.message.length < 1000 && /\[Error: boom\] \{\s*target: <button\.ik-btn>#\d+,\s*cause: \{ node: <button\.ik-btn>#\d+ \}/.test(error.message),
  )
  window.happyDOM.close()
})

for (const [name, wrap] of [
  ['an object', node => ({ el: node })],
  ['an array', node => [node]],
  ['a Map', node => new Map([['el', node]])],
  ['a class instance', node => new (class Wrapper { constructor() { this.element = node } })()],
  ['a deep nest', node => ({ a: { b: { c: { d: { e: { f: { g: { h: { i: { el: node } } } } } } } } } })],
]) {
  test(`a failing comparison of nodes inside ${name} reports briefly`, () => {
    const window = page()
    const [first, second] = window.document.querySelectorAll('button')
    const before = process.memoryUsage().rss
    for (const compare of [assert.equal, assert.notEqual]) {
      const actual = wrap(first)
      const expected = compare === assert.equal ? wrap(second) : actual
      assert.throws(
        () => compare(actual, expected),
        error => error instanceof assert.AssertionError && error.message.length < 5000,
      )
    }
    assert.ok(process.memoryUsage().rss - before < 200e6)
    window.happyDOM.close()
  })
}

test('a failure on a broad or shared graph costs bounded work, not only a bounded message', () => {
  // Three arrays sharing one leaf of 40 accessors: rendering must not run
  // an accessor (each may be a document walk of its own) nor copy the
  // leaf once per reference.
  let gets = 0
  const leaf = {}
  for (let i = 0; i < 40; i += 1) Object.defineProperty(leaf, `g${i}`, { enumerable: true, get() { gets += 1; return i } })
  const graph = [0, 1, 2].map(() => Array.from({ length: 40 }, () => leaf))
  const before = process.memoryUsage().rss
  assert.throws(
    () => assert.equal(graph, []),
    error => error instanceof assert.AssertionError && error.message.length < 5000 && /\[Getter\]/.test(error.message),
  )
  assert.equal(gets, 0, 'accessors are not run to render a failure')
  assert.ok(process.memoryUsage().rss - before < 50e6)

  // A million entries behind proxies that count their reads: the copy stops
  // at its item budget, so only a sliver is read.
  let reads = 0
  const counting = { get(target, key, receiver) { reads += 1; return Reflect.get(target, key, receiver) } }
  const wide = Array.from({ length: 1000 }, () => new Proxy(Array.from({ length: 1000 }, (_, i) => i), counting))
  assert.throws(() => assert.deepEqual(wide, [wide[0]]), error => error instanceof assert.AssertionError && /more items/.test(error.message))
  assert.ok(reads < 5000, `a bounded copy reads a bounded number of entries, not ${reads}`)

  // A shared child is rendered in each place it stands, copied once.
  const shared = { id: 'leaf' }
  assert.throws(() => assert.equal({ a: shared, b: shared }, {}), error => (error.message.match(/id: 'leaf'/g) ?? []).length >= 2)

  // One wide object referenced 8000 times (20 × 20 × 20): each reference
  // pays the copy's entries, so the render is cut, not multiplied.
  const wideLeaf = Object.fromEntries(Array.from({ length: 100 }, (_, i) => [`k${i}`, 'x'.repeat(500)]))
  const nested = Array(20).fill(Array(20).fill(Array(20).fill(wideLeaf)))
  const beforeNested = process.memoryUsage().rss
  const started = Date.now()
  // (The 500-char strings fill the 4000-char message before the cut label shows; the bound is the work.)
  assert.throws(() => assert.deepEqual(nested, []), error => error instanceof assert.AssertionError && error.message.length < 5000)
  assert.ok(Date.now() - started < 500, 'a cut render is quick')
  const small = { id: 'leaf', n: 1 }
  const manyRefs = Object.fromEntries(Array.from({ length: 150 }, (_, i) => [`r${i}`, small]))
  assert.throws(() => assert.deepEqual(manyRefs, {}), error => /more entries/.test(error.message) && (error.message.match(/id: 'leaf'/g) ?? []).length < 150, 'a shared value is rendered while the budget lasts, then cut')
  assert.ok(process.memoryUsage().rss - beforeNested < 50e6)

  // A typed array is indexed under the budget, not listed key by key; a
  // huge one still fails as an assertion, not with a RangeError.
  const bytes = new Uint8Array(20_000_000)
  const beforeBytes = process.memoryUsage().rss
  assert.throws(() => assert.deepEqual(bytes, new Uint8Array(1)), error => error instanceof assert.AssertionError && /more items/.test(error.message))
  assert.ok(process.memoryUsage().rss - beforeBytes < 50e6)
  assert.throws(() => assert.deepEqual(new Uint8Array([1, 2, 3]), new Uint8Array(1)), /Uint8Array\(3\) \[ 1, 2, 3 \]/, 'a typed array reads as its own type')
  assert.throws(() => assert.deepEqual(bytes, new Uint8Array(1)), /Uint8Array\(200\) \[[^\]]*\] … 19999800 more items/, 'the taken items as themselves, then the cut')
  assert.throws(() => assert.deepEqual(new DataView(new ArrayBuffer(8)), {}), /DataView\(8\)/)

  // An Error, a function, a Date or a RegExp carrying the wide graph on an
  // own property is walked under the same budget, its header kept: `inspect`
  // left to itself renders those own properties without one.
  const boom = new Error('boom')
  boom.details = nested
  const fn = () => {}
  fn.details = nested
  const stamped = new Date(0)
  stamped.details = nested
  const pattern = /x/g
  pattern.details = nested
  const beforeBoom = process.memoryUsage().rss
  const startedBoom = Date.now()
  assert.throws(() => assert.deepEqual({ e: boom }, {}), error => error instanceof assert.AssertionError && error.message.length < 5000 && /\[Error: boom\] \{\s*details:/.test(error.message))
  assert.throws(() => assert.deepEqual({ fn }, {}), error => error.message.length < 5000 && /\[Function: fn\] \{\s*details:/.test(error.message))
  assert.throws(() => assert.deepEqual({ stamped }, {}), error => error.message.length < 5000 && /1970-01-01T00:00:00\.000Z \{\s*details:/.test(error.message))
  assert.throws(() => assert.deepEqual({ pattern }, {}), error => error.message.length < 5000 && /\/x\/g \{\s*details:/.test(error.message))
  assert.ok(Date.now() - startedBoom < 500, 'an Error, a function, a Date or a RegExp with a wide graph on it renders as quickly as the graph alone')
  assert.ok(process.memoryUsage().rss - beforeBoom < 50e6)
  assert.throws(() => assert.deepEqual({ fn: () => {} }, {}), /fn: \[Function: fn\] \}/, 'a function without own keys is its name alone')
  // The kind of function stays in its header, and an AggregateError's own
  // `errors` (not enumerable, like `cause`) are shown under the budget.
  // A method named `class…` is a function, a class with a comment after the keyword is a class; the kind is read
  // without running an accessor `constructor` or `Symbol.toStringTag` on the function, and a data tag does not spoof it.
  let constructorReads = 0
  const f = () => {}
  Object.defineProperty(f, 'constructor', { get() { constructorReads++; throw new Error('constructor read') } })
  const t = () => {}
  Object.defineProperty(t, Symbol.toStringTag, { get() { constructorReads++; throw new Error('tag read') } })
  const u = () => {}
  u[Symbol.toStringTag] = 'Fake'
  const commented = { class/*c*/() {} }
  // A built-in constructor has a non-writable `prototype` too; without the keyword it is a function (`[Function: Map]`).
  const kinds = { af: async function af() {}, g: function* g() {}, ag: async function* ag() {}, Bar: class Bar {}, Q: class/*c*/Q {}, E: class extends Error {}, M: Map, classify() {}, class() {}, cm: commented.class, f, t, u }
  assert.throws(() => assert.deepEqual(kinds, {}), error => error instanceof assert.AssertionError && /af: \[AsyncFunction: af\],\s*g: \[GeneratorFunction: g\],\s*ag: \[AsyncGeneratorFunction: ag\],\s*Bar: \[class Bar\],\s*Q: \[class Q\],\s*E: \[class E\],\s*M: \[Function: Map\],\s*classify: \[Function: classify\],\s*class: \[Function: class\],\s*cm: \[Function: class\],\s*f: \[Function: f\],\s*t: \[Function: t\],\s*u: \[Function: u\]/.test(error.message))
  assert.equal(constructorReads, 0, 'the accessor constructor and Symbol.toStringTag are never run')
  const agg = new AggregateError([new Error('a1'), new Error('a2')], 'agg')
  assert.throws(() => assert.deepEqual({ agg }, {}), /\[AggregateError: agg\] \{\s*errors: \[ \[Error: a1\], \[Error: a2\] \]/)

  // A plain object of a million keys: the keys are listed once (one array),
  // a descriptor is read for the taken ones only, never a million of them.
  const many = Object.fromEntries(Array.from({ length: 1_000_000 }, (_, i) => [`k${i}`, i]))
  const beforeMany = process.memoryUsage().rss
  assert.throws(() => assert.deepEqual(many, {}), error => error instanceof assert.AssertionError && /more keys/.test(error.message))
  assert.ok(process.memoryUsage().rss - beforeMany < 120e6, 'no descriptor per key before the budget applies')
})

test('node comparisons keep their meaning', () => {
  const window = page()
  const [first, second] = window.document.querySelectorAll('button')
  assert.strictEqual(first, first)
  assert.notStrictEqual(first, second)
  assert.throws(() => assert.equal(first, null), assert.AssertionError)
  assert.deepEqual([first, second], [first, second])
  assert.deepEqual({ target: first }, { target: first })
  window.happyDOM.close()
})

test('a custom message replaces the generated one', () => {
  assert.throws(() => assert.equal({}, {}, 'custom'), error => error.message.startsWith('custom\n') && !error.generatedMessage)
  const own = new Error('own')
  assert.throws(() => assert.deepEqual({ a: 1 }, { a: 2 }, own), error => error === own)
})

test('a failure names both values', () => {
  assert.throws(
    () => assert.deepEqual({ count: 1 }, { count: 2 }),
    error => /count: 1/.test(error.message) && /count: 2/.test(error.message),
  )
})

test('an element without a tag name is still labelled', () => {
  const stub = { nodeType: 1 }
  assert.equal(stub, stub)
  assert.throws(() => assert.equal(stub, { nodeType: 1 }), /<node>#\d+/)
})

test('values that are not DOM nodes compare as before', () => {
  assert.deepEqual({ a: [1, 2] }, { a: [1, 2] })
  assert.throws(() => assert.equal(1, 2), /1 !== 2/)
  assert.throws(() => assert.deepEqual([1], [2]), assert.AssertionError)
})

test('equal on objects still means the same object', () => {
  const item = { id: 'a' }
  assert.equal(item, item)
  assert.throws(() => assert.equal({ id: 'a' }, { id: 'a' }), assert.AssertionError)
  assert.throws(() => assert.equal([item], [item]), assert.AssertionError)
})

test('test files take assert from the bounded helper', async () => {
  const { readdir, readFile } = await import('node:fs/promises')
  const dir = new URL('./', import.meta.url)
  const offenders = []
  for (const file of await readdir(dir)) {
    if (!file.endsWith('.test.mjs')) continue
    const source = await readFile(new URL(file, dir), 'utf8')
    if (/(from\s*|import\s*\(\s*|require\s*\(\s*)['"](node:)?assert(\/strict)?['"]/.test(source)) offenders.push(file)
  }
  assert.deepEqual(offenders, [], 'import assert from ./support/assert.mjs: a failing node:assert on a happy-dom value renders the whole document')
})
