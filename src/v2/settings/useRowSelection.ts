import { computed, readonly, ref, toValue, watch, type MaybeRefOrGetter, type Ref } from 'vue'

export type RowSelectionOptions = {
  /**
   * How many rows the search finds on the server, loaded or not (a paged
   * list); null or unset while unknown. With more found than loaded,
   * `partial` is true.
   */
  total?: MaybeRefOrGetter<number | null | undefined>
  /**
   * With more found than loaded (`partial`), "select all" picks every row
   * the search finds, loaded or not, not only the loaded ones: `all` turns
   * on, the bar offers "Select all 214" (`allCount`), and an action goes by
   * the search (`scope`). Off, "all" reaches the loaded rows only, as before.
   */
  matchAll?: boolean
  /**
   * What the search is (its words and filters, any value compared by `===`
   * after `toValue`). A new search ends `all`: what was picked by it is
   * picked no more, the loaded rows still found and picked one by one stay.
   */
  search?: MaybeRefOrGetter<unknown>
  /** @deprecated The words of `loadedOf` ("8 loaded of 214"); a bar with `matchAll` says "Select all 214" instead. */
  loadedOfText?: (loaded: number, total: number) => string
}

/**
 * What an action over the picked rows goes by (`useRowSelection`'s `scope`):
 * the ids picked one by one (`ids`), or every row the search finds but
 * `excludeIds` (`search`, "Select all 214" then some let go), `count` of
 * them as the page counted. A server re-reads the search when it applies
 * the action and refuses it when it finds another count than `count` (the
 * list changed meanwhile): the page says so and asks again.
 */
export type SelectionScope =
  | { kind: 'ids', ids: string[] }
  | { kind: 'search', excludeIds: string[], count: number }

// The rows picked for a list's bulk action (API tokens, Invites, Members,
// Users, an application's own list; any row with an `id`). What is picked
// is ids over every row the filter and the box find (`found`), loaded or
// not: "select all" picks all of them, rows loaded later come in picked,
// and when `found` changes only the picked rows still in it stay. A
// shift-pick picks the run of rows shown since the last one picked.
// `canPick` leaves out rows no bulk action applies to (a used invite): they
// are never picked, and "all" means all that can be.
//
// A paged list whose server finds more than it loaded passes `total`
// (`partial` is then true) and `matchAll`: "select all" then picks every row
// the search finds, loaded or not (`all`). Letting a row go keeps `all` and
// leaves that row out (`excluded`); `count` is how many are picked (the
// total less those), `allCount` how many "select all" would pick, and
// `scope` what an action goes by: the ids, or the search less `excludeIds`
// (see `SelectionScope`). A new `search`, Clear, or leaving selection ends it.
export function useRowSelection<T extends { id: string }>(found: Readonly<Ref<T[]>>, shown: Readonly<Ref<T[]>>, canPick: (item: T) => boolean = () => true, options: RowSelectionOptions = {}) {
  const picked = ref(new Set<string>())
  const all = ref(false)
  const excluded = ref(new Set<string>())
  let anchor: string | null = null
  // The ids picked one by one (a click, a shift-run), apart from what Select
  // all picked: what a new search keeps.
  let byHand = new Set<string>()
  // The search Select all picked: another one ends "all".
  let allSearch: unknown
  const searchNow = () => (options.search === undefined ? undefined : toValue(options.search))

  const pickable = computed(() => found.value.filter(canPick))
  const pickedItems = computed(() => found.value.filter(item => picked.value.has(item.id)))
  const knownTotal = computed(() => {
    const total = toValue(options.total)
    return typeof total === 'number' ? total : null
  })
  const partial = computed(() => knownTotal.value !== null && knownTotal.value > found.value.length)
  const byScope = computed(() => all.value && partial.value)
  // The loaded rows no action applies to: out of "all" as much as the ones let go.
  const unpickable = computed(() => found.value.filter(item => !canPick(item)).map(item => item.id))
  const excludeIds = computed(() => [...new Set([...excluded.value, ...unpickable.value])])
  const allCount = computed(() => (options.matchAll && partial.value ? Math.max(0, (knownTotal.value as number) - unpickable.value.length) : pickable.value.length))
  const count = computed(() => (byScope.value ? Math.max(0, (knownTotal.value as number) - excludeIds.value.length) : pickedItems.value.length))
  const allPicked = computed(() => (byScope.value ? excluded.value.size === 0 : pickable.value.length > 0 && pickedItems.value.length === pickable.value.length))
  const somePicked = computed(() => count.value > 0 && !allPicked.value)
  const scope = computed<SelectionScope>(() => (byScope.value
    ? { kind: 'search', excludeIds: excludeIds.value, count: count.value }
    : { kind: 'ids', ids: pickedItems.value.map(item => item.id) }))

  // A new search ends "all": what Select all picked is picked no more, the
  // rows picked one by one stay. Checked where the rows change too, since
  // they may change in the same tick as the search, before its watcher runs.
  function endAllOnNewSearch() {
    if (!all.value || options.search === undefined || searchNow() === allSearch) return
    all.value = false
    excluded.value = new Set()
    picked.value = new Set([...picked.value].filter(id => byHand.has(id)))
  }

  watch(found, () => {
    endAllOnNewSearch()
    const still = new Set(found.value.map(item => item.id))
    const kept = [...picked.value].filter(id => still.has(id))
    // Under "all", a row loaded later comes in picked, unless it was let go.
    const more = all.value ? found.value.filter(item => canPick(item) && !excluded.value.has(item.id) && !picked.value.has(item.id)).map(item => item.id) : []
    if (kept.length !== picked.value.size || more.length) picked.value = new Set([...kept, ...more])
  })
  if (options.search !== undefined) watch(searchNow, endAllOnNewSearch)
  // A row let go of any other way (the page sets `picked`) is no longer one picked by hand.
  watch(picked, (now) => {
    if ([...byHand].some(id => !now.has(id))) byHand = new Set([...byHand].filter(id => now.has(id)))
  }, { flush: 'sync' })

  function pick(item: T, on: boolean, range = false) {
    if (!canPick(item)) return
    const next = new Set(picked.value)
    const ids = shown.value.filter(canPick).map(one => one.id)
    const from = anchor ? ids.indexOf(anchor) : -1
    const run = range && from >= 0
      ? ids.slice(Math.min(from, ids.indexOf(item.id)), Math.max(from, ids.indexOf(item.id)) + 1)
      : [item.id]
    for (const id of run) on ? next.add(id) : next.delete(id)
    for (const id of run) on ? byHand.add(id) : byHand.delete(id)
    if (all.value) {
      const out = new Set(excluded.value)
      for (const id of run) on ? out.delete(id) : out.add(id)
      excluded.value = out
    }
    anchor = item.id
    picked.value = next
  }
  function pickAll(on: boolean) {
    all.value = on && !!options.matchAll && partial.value
    allSearch = searchNow()
    if (!on) byHand = new Set()
    excluded.value = new Set()
    picked.value = new Set(on ? pickable.value.map(item => item.id) : [])
  }

  /** @deprecated "8 loaded of 214"; with `matchAll` the bar says "Select all 214" (`allCount`) instead. */
  const loadedOf = computed(() => {
    if (!partial.value) return ''
    return (options.loadedOfText ?? ((loaded, total) => `${loaded} loaded of ${total}`))(found.value.length, knownTotal.value as number)
  })

  return {
    picked,
    pickable,
    pickedItems,
    allPicked,
    somePicked,
    pick,
    pickAll,
    canPick,
    partial,
    loadedOf,
    all: readonly(all),
    excluded: readonly(excluded),
    count,
    allCount,
    scope,
  }
}

export type RowSelection<T extends { id: string } = { id: string }> = ReturnType<typeof useRowSelection<T>>
