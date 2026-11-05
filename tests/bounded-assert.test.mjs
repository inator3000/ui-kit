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

test('node comparisons keep their meaning', () => {
  const window = page()
  const [first, second] = window.document.querySelectorAll('button')
  assert.strictEqual(first, first)
  assert.notStrictEqual(first, second)
  assert.throws(() => assert.equal(first, null), assert.AssertionError)
  assert.deepEqual([first, second], [first, second])
  assert.throws(() => assert.deepEqual([first, second], [second, first]), assert.AssertionError)
  assert.deepEqual({ target: first }, { target: first })
  window.happyDOM.close()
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
