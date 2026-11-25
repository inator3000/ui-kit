import assert from './support/assert.mjs'
import test, { after } from 'node:test'
import { closeDom, loadModule } from './support/dom.mjs'

// "Select all 214", not "Select all loaded": a paged list whose search finds
// more than it loaded (`total`) and that can act by its search (`matchAll`)
// picks every row the search finds, loaded or not. Letting rows go leaves
// them out (`excludeIds`), and `scope` says what an action goes by: the
// search less those, `count` of them, or the ids when rows were picked one
// by one. Rows loaded later come in picked unless let go; a new search,
// Clear and leaving selection end it; a row no action applies to is never
// counted in. Without `matchAll` all is the loaded rows, as before.
const { useRowSelection, useSelectionMode } = await loadModule('/dist/v2.js')
const { nextTick, ref } = await import('vue')
after(closeDom)

const rows = (n, from = 0) => Array.from({ length: n }, (_, i) => ({ id: `t${from + i}` }))

test('Select all with more found than loaded picks the whole search; the scope is the search less the rows let go', async () => {
  const found = ref(rows(8))
  const sel = useRowSelection(found, found, () => true, { total: 214, matchAll: true })
  assert.equal(sel.allCount.value, 214, 'the bar offers Select all 214')
  sel.pickAll(true)
  assert.equal(sel.all.value, true)
  assert.equal(sel.count.value, 214)
  assert.equal(sel.allPicked.value, true)
  assert.deepEqual(sel.scope.value, { kind: 'search', excludeIds: [], count: 214 })
  sel.pick(found.value[2], false)
  sel.pick(found.value[5], false)
  assert.equal(sel.count.value, 212)
  assert.equal(sel.allPicked.value, false)
  assert.equal(sel.somePicked.value, true)
  assert.deepEqual(sel.scope.value, { kind: 'search', excludeIds: ['t2', 't5'], count: 212 })
  // Picked again: no longer left out.
  sel.pick(found.value[5], true)
  assert.deepEqual(sel.scope.value, { kind: 'search', excludeIds: ['t2'], count: 213 })
})

test('rows loaded after Select all come in picked, unless let go before', async () => {
  const found = ref(rows(8))
  const sel = useRowSelection(found, found, () => true, { total: 214, matchAll: true })
  sel.pickAll(true)
  sel.pick(found.value[1], false)
  found.value = [...found.value, ...rows(8, 8)]
  await nextTick()
  assert.equal(sel.picked.value.size, 15, 'the second page picked, t1 still not')
  assert.equal(sel.picked.value.has('t1'), false)
  assert.equal(sel.picked.value.has('t12'), true)
  assert.equal(sel.count.value, 213)
})

test('a new search, Clear and leaving selection end Select all; rows picked one by one go by their ids', async () => {
  const found = ref(rows(8))
  const search = ref('status:owned')
  const sel = useRowSelection(found, found, () => true, { total: 214, matchAll: true, search })
  sel.pickAll(true)
  search.value = 'status:wanted'
  await nextTick()
  assert.equal(sel.all.value, false)
  assert.equal(sel.scope.value.kind, 'ids')
  sel.pickAll(true)
  sel.pickAll(false)
  assert.equal(sel.all.value, false)
  assert.deepEqual(sel.scope.value, { kind: 'ids', ids: [] })
  assert.equal(sel.count.value, 0)
  sel.pick(found.value[3], true)
  assert.deepEqual(sel.scope.value, { kind: 'ids', ids: ['t3'] })
  const mode = useSelectionMode(sel, ref(false), () => {})
  sel.pickAll(true)
  await nextTick()
  assert.equal(mode.selecting.value, true)
  mode.toggleSelecting()
  assert.equal(sel.all.value, false, 'Done ends it')
  assert.equal(sel.count.value, 0)
})

test('a loaded row no action applies to is left out of the count and the scope', () => {
  const found = ref(rows(4))
  const sel = useRowSelection(found, found, item => item.id !== 't0', { total: 50, matchAll: true })
  assert.equal(sel.allCount.value, 49)
  sel.pickAll(true)
  assert.deepEqual(sel.scope.value, { kind: 'search', excludeIds: ['t0'], count: 49 })
})

test('everything loaded, or no matchAll: all is the loaded rows and the scope their ids', async () => {
  const found = ref(rows(8))
  const plain = useRowSelection(found, found, () => true, { total: 214 })
  assert.equal(plain.allCount.value, 8)
  plain.pickAll(true)
  assert.equal(plain.all.value, false)
  assert.equal(plain.count.value, 8)
  assert.equal(plain.scope.value.kind, 'ids')
  const whole = useRowSelection(found, found, () => true, { total: 8, matchAll: true })
  assert.equal(whole.allCount.value, 8)
  whole.pickAll(true)
  assert.equal(whole.scope.value.kind, 'ids')
  assert.equal(whole.scope.value.ids.length, 8)
})
