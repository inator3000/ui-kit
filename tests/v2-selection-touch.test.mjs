import assert from './support/assert.mjs'
import test, { after } from 'node:test'
import { closeDom, loadModule } from './support/dom.mjs'

// A list's selection on a phone, pressed by fingers. A long press picks a row
// and the browser sends no click as the finger lifts: the next row's tap
// picks it the first time; a click the browser does send as it lifts is not
// a second pick and does not open the row.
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
  const picked = () => [...sel.picked.value].sort()
  return { sel, mode, opened, pointer, click, picked }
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
