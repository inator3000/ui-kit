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
const { computed, nextTick, ref } = await import('vue')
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

// Rei #337 r1: a new search drops what Select all picked, also when the
// rows change in the same tick as the search (a filter on the client, a
// cached page); only the rows picked one by one and still found stay.
test('a new search drops the rows Select all picked and keeps those picked one by one', async () => {
  const found = ref(rows(8))
  const search = ref('status:owned')
  const sel = useRowSelection(found, found, () => true, { total: 214, matchAll: true, search })
  sel.pick(found.value[3], true)
  sel.pickAll(true)
  search.value = 'status:wanted'
  await nextTick()
  assert.equal(sel.all.value, false)
  assert.deepEqual(sel.scope.value, { kind: 'ids', ids: ['t3'] }, 'the loaded rows stay, picked by hand only')
  assert.equal(sel.count.value, 1)
})

test('rows of a new search that come in the same tick are not picked by the Select all of the last one', async () => {
  const search = ref('a')
  const found = computed(() => (search.value === 'a' ? rows(8) : rows(8, 20)))
  const sel = useRowSelection(found, found, () => true, { total: 214, matchAll: true, search })
  sel.pickAll(true)
  assert.equal(sel.picked.value.size, 8)
  search.value = 'b'
  await nextTick()
  assert.equal(sel.all.value, false)
  assert.deepEqual(sel.scope.value, { kind: 'ids', ids: [] })
  assert.equal(sel.count.value, 0)
})

// Rei #337 r2: the search as the page builds it (a new object on each read)
// does not end "all" when a page is appended under the same search.
test('a page appended under Select all, with the search passed as an object, keeps all', async () => {
  const q = ref('drill')
  const found = ref(rows(8))
  const sel = useRowSelection(found, found, () => true, { total: 214, matchAll: true, search: () => ({ q: q.value }) })
  sel.pickAll(true)
  found.value = [...found.value, ...rows(8, 8)]
  await nextTick()
  assert.equal(sel.all.value, true)
  assert.equal(sel.count.value, 214)
  assert.equal(sel.picked.value.size, 16)
  q.value = 'saw'
  await nextTick()
  assert.equal(sel.all.value, false, 'a new search still ends it')
  assert.deepEqual(sel.scope.value, { kind: 'ids', ids: [] })
})

// Rei #337 r2: a row the page lets go of (setting `picked`) is no longer one
// picked by hand: a later Select all and a new search do not bring it back.
test('a row the page let go of does not come back after Select all and a new search', async () => {
  const found = ref(rows(8))
  const search = ref('a')
  const sel = useRowSelection(found, found, () => true, { total: 214, matchAll: true, search })
  sel.pick(found.value[2], true)
  sel.picked.value = new Set()
  sel.pickAll(true)
  search.value = 'b'
  await nextTick()
  assert.deepEqual(sel.scope.value, { kind: 'ids', ids: [] })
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
