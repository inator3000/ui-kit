import assert from './support/assert.mjs'
import test, { after } from 'node:test'
import { closeDom, loadModule } from './support/dom.mjs'

// A list's selection on a phone, pressed by fingers. A long press picks a row
// and the browser sends no click as the finger lifts: the next row's tap
// picks it the first time; a click the browser does send as it lifts is not
// a second pick and does not open the row. Each finger is its own press: two
// tapping at once, one down before the other is up (a browser sends no click
// for either), pick their own rows once each as they lift, and neither is a
// long press; one finger's tap is left to its click. A finger that scrolls
// picks nothing.
const { useRowSelection, useSelectionMode } = await loadModule('/dist/v2.js')
const { ref } = await import('vue')
after(closeDom)

const sleep = ms => new Promise(resolve => setTimeout(resolve, ms))
const HELD = 600

function list() {
  const found = ref(['a', 'b', 'c'].map(id => ({ id })))
  const sel = useRowSelection(found, found)
  const opened = []
  const mode = useSelectionMode(sel, ref(true), item => opened.push(item.id))
  const rows = Object.fromEntries(found.value.map(item => {
    const el = document.createElement('div')
    document.body.append(el)
    el.addEventListener('pointerdown', event => mode.press(item, event))
    el.addEventListener('pointerup', mode.unpress)
    el.addEventListener('pointercancel', mode.unpress)
    el.addEventListener('click', event => mode.onRow(event, item))
    return [item.id, el]
  }))
  const pointer = (type, row, pointerId, more = {}) =>
    rows[row].dispatchEvent(new PointerEvent(type, { bubbles: true, pointerType: 'touch', pointerId, isPrimary: true, clientX: 10, clientY: 10, ...more }))
  const click = row => rows[row].dispatchEvent(new MouseEvent('click', { bubbles: true }))
  // A finger down while another is: not the primary pointer.
  const second = { isPrimary: false }
  const picked = () => [...sel.picked.value].sort()
  return { sel, mode, opened, pointer, click, picked, second }
}

test('after a long press that sends no click, one tap picks the next row', async () => {
  const { mode, pointer, click, picked } = list()
  pointer('pointerdown', 'a', 1)
  await sleep(HELD)
  pointer('pointerup', 'a', 1)
  assert.deepEqual(picked(), ['a'])
  assert.equal(mode.selecting.value, true)
  pointer('pointerdown', 'b', 2)
  pointer('pointerup', 'b', 2)
  click('b')
  assert.deepEqual(picked(), ['a', 'b'], 'the first tap on b picks it')
  pointer('pointerdown', 'b', 3)
  pointer('pointerup', 'b', 3)
  click('b')
  assert.deepEqual(picked(), ['a'], 'the next tap lets it go')
})

test('a press without its pointer: after a long press with no click, the next click picks', async () => {
  const found = ref(['a', 'b'].map(id => ({ id })))
  const sel = useRowSelection(found, found)
  const mode = useSelectionMode(sel, ref(true), () => {})
  mode.press(found.value[0])
  await sleep(HELD)
  mode.unpress()
  mode.onRow({ target: document.body, shiftKey: false }, found.value[1])
  assert.deepEqual([...sel.picked.value].sort(), ['a', 'b'])
})

test('a long press: the click as it lifts neither lets the row go nor opens it', async () => {
  const { opened, pointer, click, picked } = list()
  pointer('pointerdown', 'a', 1)
  await sleep(HELD)
  pointer('pointerup', 'a', 1)
  click('a')
  assert.deepEqual(picked(), ['a'])
  assert.deepEqual(opened, [])
})

test('two fingers tapping at once, one down before the other is up: each row toggles once', async () => {
  const { mode, pointer, picked, second } = list()
  mode.selecting.value = true
  pointer('pointerdown', 'a', 1)
  pointer('pointerdown', 'b', 2, second)
  pointer('pointerup', 'a', 1)
  pointer('pointerup', 'b', 2)
  assert.deepEqual(picked(), ['a', 'b'])
  await sleep(HELD)
  assert.deepEqual(picked(), ['a', 'b'], 'no long press picks one afterwards')
  pointer('pointerdown', 'b', 3)
  pointer('pointerdown', 'c', 4, second)
  pointer('pointerup', 'c', 4, second)
  pointer('pointerup', 'b', 3)
  assert.deepEqual(picked(), ['a', 'c'], 'lifted in the other order, the same')
})

test('a second finger down makes no long press of the first, nor of its own', async () => {
  const { mode, pointer, picked, second } = list()
  pointer('pointerdown', 'a', 1)
  await sleep(100)
  pointer('pointerdown', 'b', 2, second)
  await sleep(HELD)
  assert.deepEqual(picked(), [])
  assert.equal(mode.selecting.value, false)
  pointer('pointerup', 'b', 2, second)
  pointer('pointerup', 'a', 1)
  assert.deepEqual(picked(), [], 'out of selection mode a tap picks nothing')
})

test('a finger that moves past a few pixels scrolls and picks nothing', async () => {
  const { mode, pointer, picked } = list()
  pointer('pointerdown', 'a', 1)
  pointer('pointermove', 'a', 1, { clientY: 40 })
  await sleep(HELD)
  assert.deepEqual(picked(), [])
  mode.selecting.value = true
  pointer('pointerdown', 'b', 2)
  pointer('pointermove', 'b', 2, { clientY: 40 })
  pointer('pointerup', 'b', 2, { clientY: 40 })
  assert.deepEqual(picked(), [])
})

test('two fingers at once, one on a check cell: that tap is the checkbox\'s, not a pick on lift', () => {
  const { mode, pointer, picked, second } = list()
  mode.selecting.value = true
  const check = document.createElement('span')
  check.setAttribute('data-selection-check', '')
  document.body.lastElementChild.append(check)
  pointer('pointerdown', 'a', 1)
  check.dispatchEvent(new PointerEvent('pointerdown', { bubbles: true, pointerType: 'touch', pointerId: 2, isPrimary: false }))
  check.dispatchEvent(new PointerEvent('pointerup', { bubbles: true, pointerType: 'touch', pointerId: 2, isPrimary: false }))
  pointer('pointerup', 'a', 1)
  assert.deepEqual(picked(), ['a'])
  void second
})

test('one finger\'s tap is the browser\'s click: a tap whose click never reaches the row picks nothing', () => {
  const { mode, pointer, click, picked } = list()
  mode.selecting.value = true
  pointer('pointerdown', 'a', 1)
  pointer('pointerup', 'a', 1)
  assert.deepEqual(picked(), [], 'a button in the row kept its click')
  pointer('pointerdown', 'b', 2)
  pointer('pointerup', 'b', 2)
  click('b')
  assert.deepEqual(picked(), ['b'])
})

test('a second finger down anywhere, off the rows too, makes no long press of the first', async () => {
  const { pointer, picked } = list()
  pointer('pointerdown', 'a', 1)
  document.body.dispatchEvent(new PointerEvent('pointerdown', { bubbles: true, pointerType: 'touch', pointerId: 2, isPrimary: false }))
  await sleep(HELD)
  assert.deepEqual(picked(), [])
})

test('a press whose lift never reached the page (its row drawn anew) leaves the next long press be', async () => {
  const { mode, pointer, picked } = list()
  pointer('pointerdown', 'a', 1)
  await sleep(HELD)
  assert.deepEqual(picked(), ['a'])
  // The row is replaced while the finger is down: its pointerup goes nowhere.
  const lost = document.createElement('div')
  lost.dispatchEvent(new PointerEvent('pointerup', { bubbles: true, pointerType: 'touch', pointerId: 1 }))
  mode.toggleSelecting()
  pointer('pointerdown', 'c', 2)
  await sleep(HELD)
  pointer('pointerup', 'c', 2)
  assert.deepEqual(picked(), ['c'], 'the next finger alone on the screen is a long press')
})

test('a click well after a long press on the same row is a new one: it lets the row go', async () => {
  const found = ref([{ id: 'a' }])
  const sel = useRowSelection(found, found)
  const mode = useSelectionMode(sel, ref(true), () => {})
  mode.press(found.value[0])
  await sleep(HELD)
  mode.unpress()
  await sleep(1100)
  mode.onRow({ target: document.body, shiftKey: false }, found.value[0])
  assert.deepEqual([...sel.picked.value], [])
})

test('a pointer\'s long press: a click a second after its lift lets the row go', async () => {
  const { pointer, click, picked } = list()
  pointer('pointerdown', 'a', 1)
  await sleep(HELD)
  pointer('pointerup', 'a', 1)
  await sleep(1100)
  click('a')
  assert.deepEqual(picked(), [])
})

test('a tap on the long-pressed row right after its lift is a new one: it lets the row go', async () => {
  const { pointer, click, picked } = list()
  pointer('pointerdown', 'a', 1)
  await sleep(HELD)
  pointer('pointerup', 'a', 1)
  pointer('pointerdown', 'a', 2)
  pointer('pointerup', 'a', 2)
  click('a')
  assert.deepEqual(picked(), [], 'one tap, not two')
})

test('two fingers\' taps picked on lift: a click a browser still sends for one is not a second pick', () => {
  const { mode, pointer, click, picked, second } = list()
  mode.selecting.value = true
  pointer('pointerdown', 'a', 1)
  pointer('pointerdown', 'b', 2, second)
  pointer('pointerup', 'a', 1)
  pointer('pointerup', 'b', 2, second)
  click('a')
  click('b')
  assert.deepEqual(picked(), ['a', 'b'])
})

test('a press without its pointer: a tap on the long-pressed row right after is a new one: it lets the row go', async () => {
  const found = ref([{ id: 'a' }])
  const sel = useRowSelection(found, found)
  const mode = useSelectionMode(sel, ref(true), () => {})
  mode.press(found.value[0])
  await sleep(HELD)
  mode.unpress()
  mode.press(found.value[0])
  mode.unpress()
  mode.onRow({ target: document.body, shiftKey: false }, found.value[0])
  assert.deepEqual([...sel.picked.value], [], 'one tap, not two')
})
