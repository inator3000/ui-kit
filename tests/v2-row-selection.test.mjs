import assert from './support/assert.mjs'
import test, { after } from 'node:test'
import { closeDom, loadModule } from './support/dom.mjs'

// The selection of a paged list says what "all" reaches: with the server
// finding more than is loaded, `loadedOf` reads "N loaded of M" and
// `partial` is true; once all are loaded (or the total is unknown) it says
// nothing. A selection mode leaves a click in an application's own check
// cell (`checkSelector`) to the checkbox, not the row.
const { useRowSelection, useSelectionMode } = await loadModule('/dist/v2.js')
const { nextTick, ref } = await import('vue')
after(closeDom)

const rows = n => Array.from({ length: n }, (_, i) => ({ id: `t${i}` }))

test('loadedOf says N loaded of M while the server finds more, nothing once all are loaded', async () => {
  const found = ref(rows(8))
  const total = ref(214)
  const sel = useRowSelection(found, found, () => true, { total })
  assert.equal(sel.partial.value, true)
  assert.equal(sel.loadedOf.value, '8 loaded of 214')
  sel.pickAll(true)
  assert.equal(sel.picked.value.size, 8, 'all = the loaded ones')
  found.value = rows(214)
  await nextTick()
  assert.equal(sel.partial.value, false)
  assert.equal(sel.loadedOf.value, '')
  total.value = null
  assert.equal(sel.loadedOf.value, '', 'an unknown total says nothing')
  const own = useRowSelection(ref(rows(2)), ref(rows(2)), () => true, { total: 5, loadedOfText: (a, b) => `${a} з ${b}` })
  assert.equal(own.loadedOf.value, '2 з 5')
  assert.equal(useRowSelection(found, found).loadedOf.value, '', 'without a total, as before')
})

test('a click in an application check cell is the checkbox, not the row', () => {
  const found = ref(rows(3))
  const sel = useRowSelection(found, found)
  const opened = []
  const mode = useSelectionMode(sel, ref(false), item => opened.push(item.id), { checkSelector: '.my-check' })
  mode.selecting.value = true
  const cell = document.createElement('td')
  cell.className = 'my-check'
  const box = document.createElement('input')
  cell.append(box)
  mode.onRow({ target: box, shiftKey: false }, found.value[0])
  assert.equal(sel.picked.value.size, 0, 'the row did not pick it a second time')
  const other = document.createElement('td')
  mode.onRow({ target: other, shiftKey: false }, found.value[1])
  assert.deepEqual([...sel.picked.value], ['t1'], 'a click elsewhere on the row picks it')
  const kit = document.createElement('td')
  kit.className = 'ik-data-table__check'
  const defaults = useSelectionMode(sel, ref(false), () => {})
  defaults.selecting.value = true
  defaults.onRow({ target: kit, shiftKey: false }, found.value[2])
  assert.deepEqual([...sel.picked.value], ['t1'], 'the DataTable check cell by default')
  assert.deepEqual(opened, [])
})
