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
