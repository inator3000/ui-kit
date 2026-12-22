import { computed, onBeforeUnmount, onMounted, reactive, ref, watch, type Ref } from 'vue'
import { useRowSelection } from './useRowSelection'

/**
 * What a screen reader says after a row that opens its details with Enter or
 * a click: a plain table's row takes no `aria-expanded` (only a grid's does).
 */
export const rowDetailsNote = (open: boolean) => (open ? 'Details shown' : 'Press Enter for details')

/** Whether the element is at least `min` wide (a column that only fits a wide list). */
export function useWide(element: Readonly<Ref<HTMLElement | null>>, min: number) {
  const wide = ref(true)
  let observer: ResizeObserver | undefined
  onMounted(() => {
    observer = new ResizeObserver(([entry]) => { wide.value = (entry?.contentRect.width ?? min) >= min })
    if (element.value) observer.observe(element.value)
  })
  onBeforeUnmount(() => observer?.disconnect())
  return wide
}

/**
 * A settings list's state (API tokens, Invites, Members, Users): the box, segments that
 * count what the box finds, sortable heads (none at first: newest first;
 * a column's first click its natural way, the second the other, the third
 * back), the first rows then `batch` more as the list scrolls near its end
 * ("Loading…" in the footer meanwhile) and the rows picked for a bulk action
 * (`useRowSelection`).
 */
export function useSettingsList<T extends { id: string }, S extends string>(config: {
  all: Readonly<Ref<T[]>>
  text: (item: T) => string[]
  segments: readonly { value: S; label: string; test: (item: T) => boolean; title?: string }[]
  segment: S
  sorts: Record<string, { value: (item: T) => string; first: 1 | -1 }>
  created: (item: T) => string
  canPick?: (item: T) => boolean
  /** One more filter after the segment and the box (a chip: unused 90+ days), or null. */
  filter?: () => ((item: T) => boolean) | null
  first?: number
  batch?: number
}) {
  const first = config.first ?? 15
  const batch = config.batch ?? 25
  const query = ref('')
  const segment = ref(config.segment) as Ref<S>
  const sortKey = ref<string | null>(null)
  const sortDir = ref<1 | -1>(-1)
  const limit = ref(first)

  const matched = computed(() => {
    const words = query.value.trim().toLocaleLowerCase()
    return config.all.value.filter(item => !words || config.text(item).some(text => text.toLocaleLowerCase().includes(words)))
  })
  const segments = computed(() => config.segments.map(({ value, label, test, title }) => ({ value, label, title, count: matched.value.filter(test).length })))
  const found = computed(() => {
    const test = config.segments.find(one => one.value === segment.value)?.test ?? (() => true)
    const sort = sortKey.value ? config.sorts[sortKey.value] : null
    const newest = (a: T, b: T) => config.created(b).localeCompare(config.created(a)) || (a.id < b.id ? 1 : a.id > b.id ? -1 : 0)
    const extra = config.filter?.() ?? (() => true)
    return matched.value.filter(test).filter(extra).sort((a, b) => (sort ? sort.value(a).localeCompare(sort.value(b)) * sortDir.value : 0) || newest(a, b))
  })
  const shown = computed(() => found.value.slice(0, limit.value))
  watch([segment, query, sortKey, sortDir, () => config.filter?.()], () => { limit.value = first })

  function sortBy(key: string) {
    const natural = config.sorts[key]!.first
    if (sortKey.value !== key) { sortKey.value = key; sortDir.value = natural }
    else if (sortDir.value === natural) sortDir.value = natural === 1 ? -1 : 1
    else sortKey.value = null
  }
  const ariaSort = (key: string) => (sortKey.value === key ? (sortDir.value === 1 ? 'ascending' : 'descending') : 'none')
  const arrow = (key: string) => (sortKey.value === key ? (sortDir.value === 1 ? '↑' : '↓') : '')

  // A batch takes a moment, as a route's would: the footer says "Loading…" meanwhile.
  const loaded = ref('')
  const pager = reactive({
    hasMore: () => shown.value.length < found.value.length,
    canAppend: () => !pager.loadingMore && shown.value.length < found.value.length,
    loadingMore: false,
    loadMoreError: null as string | null,
    append: () => more(),
  })
  function more() {
    if (pager.loadingMore) return
    const before = shown.value.length
    pager.loadingMore = true
    setTimeout(() => {
      limit.value += batch
      pager.loadingMore = false
      loaded.value = `Loaded ${Math.min(found.value.length, limit.value) - before} more, ${Math.min(found.value.length, limit.value)} of ${found.value.length}`
    }, 200)
  }
  const nextBatch = computed(() => Math.min(batch, found.value.length - shown.value.length))
  // The keyboard on the last row shown brings the next batch.
  function onFocusRow(event: FocusEvent) {
    let row = (event.target as HTMLElement).closest('tr')
    if (row?.classList.contains('ik-settings-list-detail')) row = row.previousElementSibling as HTMLTableRowElement | null
    const rows = (event.currentTarget as HTMLElement).querySelectorAll('.ik-settings-list-table__row')
    if (row && row === rows[rows.length - 1] && pager.canAppend()) more()
  }

  const sel = useRowSelection(found, shown, config.canPick)
  return { query, segment, segments, sortKey, sortDir, sortBy, ariaSort, arrow, found, shown, pager, loaded, nextBatch, onFocusRow, sel, digits: computed(() => String(config.all.value.length).length) }
}

export type SettingsList = ReturnType<typeof useSettingsList>
