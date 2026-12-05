import assert from './support/assert.mjs'
import test, { after } from 'node:test'
import { closeDom, loadModule } from './support/dom.mjs'

// ui-kit#431 (Rei r1 on #432): while a bulk action runs (`locked`), the
// settings lists' selection mode stays as it is: Select, Done and Esc
// (`toggleSelecting`) neither leave it nor drop the picks the action is
// working on. Unlocked, Done leaves it and drops them, as before.
const { useRowSelection, useSelectionMode } = await loadModule('/dist/v2.js')
const { ref } = await import('vue')
after(closeDom)

const rows = n => Array.from({ length: n }, (_, i) => ({ id: `t${i}` }))

test('locked: toggleSelecting (Done, Esc) keeps the mode and the picks; unlocked it leaves and drops them', () => {
  const found = ref(rows(3))
  const busy = ref(false)
  const sel = useRowSelection(found, found, () => true, { locked: busy })
  const mode = useSelectionMode(sel, ref(false), () => {})
  mode.toggleSelecting()
  sel.pickAll(true)
  assert.equal(mode.selecting.value, true)
  busy.value = true
  mode.toggleSelecting()
  assert.equal(mode.selecting.value, true, 'still selecting')
  assert.equal(sel.picked.value.size, 3, 'the picks kept')
  busy.value = false
  mode.toggleSelecting()
  assert.equal(mode.selecting.value, false)
  assert.equal(sel.picked.value.size, 0)
})

test('locked out of selection mode: Select does not enter it', () => {
  const found = ref(rows(2))
  const sel = useRowSelection(found, found, () => true, { locked: () => true })
  const mode = useSelectionMode(sel, ref(false), () => {})
  mode.toggleSelecting()
  assert.equal(mode.selecting.value, false)
})
