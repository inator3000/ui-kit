<template>
  <div class="ik-data-table-frame" :class="{ 'ik-data-table-frame--more': moreEnd }" :style="frameStyle">
  <div
    v-bind="$attrs"
    ref="region"
    class="ik-data-table"
    :class="{
      'ik-data-table--sticky': held > 0,
      'ik-data-table--bounded': stickyHeader,
      'ik-data-table--fitted': fitHeight !== null,
      'ik-data-table--scrolled': scrolledX,
      'ik-data-table--below': stickyHeader && scrolledY,
    }"
    role="region"
    :aria-label="ariaLabel"
    :tabindex="scrolls ? 0 : undefined"
    @scroll.passive="onScroll"
  >
    <table ref="table" class="ik-data-table__table">
      <caption v-if="caption" class="ik-data-table__caption">{{ caption }}</caption>
      <thead>
        <tr>
          <th v-if="selection" scope="col" class="ik-data-table__check">
            <Checkbox
              :model-value="selection.allPicked.value"
              :indeterminate="selection.somePicked.value"
              :disabled="!selection.pickable.value.length || !!selection.locked?.value"
              :aria-label="selectAllLabel"
              @update:model-value="selection.pickAll($event)"
            />
          </th>
          <th v-if="expands" scope="col" class="ik-data-table__check ik-data-table__expand"><span class="ik-data-table__hidden">{{ expandHeader }}</span></th>
          <th
            v-for="(column, at) in columns"
            :key="column.key"
            scope="col"
            class="ik-data-table__head"
            :class="[{ 'ik-data-table__head--end': column.align === 'end', 'ik-data-table__head--sorted': sort?.key === column.key, 'ik-data-table__head--then': thenOf(column) !== undefined, 'ik-data-table__head--fill': column.fill && !sized[at], 'ik-data-table__head--sized': sized[at] }, heldClass(at)]"
            :style="cellStyle(column, at)"
            :aria-sort="ariaSort(column)"
            :aria-labelledby="sized[at] ? `${tableId}-head-${at}` : undefined"
          >
            <button
              v-if="column.sortable"
              type="button"
              class="ik-data-table__sort"
              :aria-description="thenSays(column)"
              @click="emit('update:sort', nextSort(sort, column))"
            >
              <span :id="sized[at] ? `${tableId}-head-${at}` : undefined">{{ column.label }}</span>
              <svg class="ik-data-table__arrow" :class="{ 'ik-data-table__arrow--desc': directionOf(column) === 'desc' }" viewBox="0 0 16 16" aria-hidden="true"><path d="M8 12.5V3.5M4.5 7L8 3.5 11.5 7" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round" /></svg>
            </button>
            <span v-else :id="sized[at] ? `${tableId}-head-${at}` : undefined" class="ik-data-table__label">{{ column.label }}</span>
            <!-- The column's right edge, dragged or moved with the arrows; its value (aria-valuenow) is set with the width. -->
            <span
              v-if="sized[at]"
              class="ik-data-table__resize"
              role="separator"
              tabindex="0"
              aria-orientation="vertical"
              :aria-label="resizeLabel(column.label)"
              @pointerdown="widths.onDown($event, column.key)"
              @pointermove="widths.onMove"
              @pointerup="widths.onUp"
              @pointercancel="widths.onCancel"
              @lostpointercapture="widths.onCancel"
              @mousedown.stop.prevent
              @touchstart.stop.passive
              @click.stop.prevent
              @focus="widths.onFocus(column.key)"
              @keydown="widths.onKey($event, column.key)"
            />
          </th>
        </tr>
      </thead>
      <tbody>
        <template v-for="(row, index) in rows" :key="keyOf(row, index)">
        <tr
          class="ik-data-table__row"
          :class="{ 'ik-data-table__row--picked': selection?.picked.value.has(idOf(row)) }"
          v-bind="rowAttrs?.(row, index)"
        >
          <td v-if="selection" class="ik-data-table__check" @click.capture="shift = $event.shiftKey" @mousedown="$event.shiftKey && $event.preventDefault()">
            <Checkbox
              :model-value="selection.picked.value.has(idOf(row))"
              :disabled="!selection.canPick(row) || !!selection.locked?.value"
              :aria-label="`${pickLabel} ${nameOf(row)}`"
              @update:model-value="selection.pick(row, $event, shift)"
            />
          </td>
          <td v-if="expands" class="ik-data-table__check ik-data-table__expand">
            <button
              v-if="canExpand(row)"
              type="button"
              class="ik-data-table__disclose"
              :class="{ 'ik-data-table__disclose--open': isExpanded(row, index) }"
              :aria-expanded="isExpanded(row, index)"
              :aria-controls="isExpanded(row, index) ? detailId(row, index) : undefined"
              :aria-label="`${expandLabel} ${nameOf(row)}`"
              @click="toggleExpanded(row, index)"
            >
              <svg viewBox="0 0 16 16" aria-hidden="true"><path d="M6 3.5L10.5 8 6 12.5" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round" /></svg>
            </button>
          </td>
          <td
            v-for="(column, at) in columns"
            :key="column.key"
            class="ik-data-table__cell"
            :class="[{ 'ik-data-table__cell--end': column.align === 'end', 'ik-data-table__cell--fill': column.fill && !sized[at], 'ik-data-table__cell--sized': sized[at] }, heldClass(at)]"
            :style="cellStyle(null, at)"
          >
            <!-- A column of a set width: its content cut at it with "…", whole in the tooltip, the content's own cut parts too. -->
            <span v-if="sized[at]" v-cut-title-within class="ik-data-table__sized">
              <span v-if="isEmptyCell(valueOf(row, column))" class="ik-data-table__empty">{{ emptyMark }}</span>
              <slot v-else name="cell" :row="row" :column="column" :value="valueOf(row, column)">{{ valueOf(row, column) }}</slot>
            </span>
            <!-- A column that gives way: its content in a block of no width of its own, cut with "…". -->
            <span v-else-if="column.fill" v-cut-title class="ik-data-table__fill" :style="fillStyle(column)">
              <span v-if="isEmptyCell(valueOf(row, column))" class="ik-data-table__empty">{{ emptyMark }}</span>
              <slot v-else name="cell" :row="row" :column="column" :value="valueOf(row, column)">{{ valueOf(row, column) }}</slot>
            </span>
            <!-- A pinned column's content is capped in a block of its own: a cell's max-width does nothing in a table. -->
            <span v-else-if="at > 0 && at < wanted" class="ik-data-table__fit">
              <span v-if="isEmptyCell(valueOf(row, column))" class="ik-data-table__empty">{{ emptyMark }}</span>
              <slot v-else name="cell" :row="row" :column="column" :value="valueOf(row, column)">{{ valueOf(row, column) }}</slot>
            </span>
            <template v-else>
              <span v-if="isEmptyCell(valueOf(row, column))" class="ik-data-table__empty">{{ emptyMark }}</span>
              <slot v-else name="cell" :row="row" :column="column" :value="valueOf(row, column)">{{ valueOf(row, column) }}</slot>
            </template>
          </td>
        </tr>
        <!-- An expanded row's detail: one cell across the row, its content
             held at the box's left and as wide as the box, as the load-more row. -->
        <tr v-if="expands && canExpand(row) && isExpanded(row, index)" :id="detailId(row, index)" class="ik-data-table__detail">
          <td class="ik-data-table__detail-cell" :colspan="span">
            <div class="ik-data-table__detail-box">
              <slot name="expand" :row="row" :index="index" />
            </div>
          </td>
        </tr>
        </template>
      </tbody>
      <!-- The next page of rows (`pager`): asked for as the rows' end nears
           the box's foot, said in a last row of its own, held at the box's left. -->
      <tbody v-if="pager" class="ik-data-table__more">
        <tr>
          <td class="ik-data-table__more-cell" :colspan="span">
            <div class="ik-data-table__more-box">
              <AutoLoadMore ref="more" :pager="pager" v-bind="loadMore" />
            </div>
          </td>
        </tr>
      </tbody>
    </table>
  </div>
  </div>
</template>

<script setup lang="ts" generic="T">
// Rows of records under a header of named columns, for a list read across
// many fields at once (a Things list by its class fields). The table keeps
// its own width: wider than its box (a phone, a long list of columns) it
// scrolls sideways inside it, the first column held at the left edge
// (`stickyFirst`) so each row stays named. A cell's value is the row's
// field of the column's `key`, or what `value(row, column)` gives; an empty
// one (null, undefined, blank text, an empty list) shows `emptyMark` (an
// em dash); the `cell` slot draws the others. A `sortable` column's header
// is a button: a press sorts by it in its `firstDirection`, a second turns
// it the other way (`update:sort`); the sorted header carries `aria-sort`
// and an arrow. `thenBy`, the sorts that order the ties after it (first one
// first), give their headers a fainter arrow each and an `aria-description`
// ("then by, descending"), with no `aria-sort` (one header has it); an entry
// for `sort`'s own column is ignored, and a press on one sorts by it as on any other. The table never sorts the rows itself: the owner asks its
// server and hands the rows back. The region is a Tab stop only while it
// scrolls sideways, so the keyboard can reach the hidden columns; a table
// that fits adds no stop in front of its header buttons.
//
// `rowAttrs(row, index)` lands on each row's `<tr>`: `useReorder`'s
// `item(index)`, so the rows are the list's items (a move says "position 3
// of 12"), or a `data-row-id`. `selection` (a `useRowSelection`, rows with an
// `id`) puts a checkbox column first: one per row named "Select <name>"
// (`rowName`), a Shift-click picking the run since the last one, and one in
// the header that picks or clears all (indeterminate while some are);
// held at the left edge with the first column while the table scrolls.
//
// `pinned` holds that many leading columns at the left edge, not only the
// first (a page's pinned columns after the name); on a narrow box (a
// phone) a held column that would take the held ones past `pinShare` of
// its width scrolls with the rest, so the first column alone may stay.
// The edge after the last held column shows only once the table is
// scrolled sideways (a line and a shadow), and a fade on the right edge
// says more columns are out of sight there until the end is reached.
// `stickyHeader` makes the table its own scroll box on both axes, so its
// header stays in sight as the rows scroll up under it. On a page (the
// window, or the kit app's pane the page scrolls in) the box ends where the
// page's visible part does, less what comes after it on the page (the card's
// foot, a load-more row, the room a selection bar keeps, the page's own
// bottom space and a phone's floating tab bar): the page has nothing left
// to scroll and the box's foot, its horizontal scrollbar with it, is on
// screen without a scroll. While it is fitted (`ik-data-table--fitted`) the
// page keeps one card gap under the table's card, not its usual bottom
// space (PageShell, AppScaffold's pane); on a phone the room for the page's
// floating button is at the end of the rows, inside the table. It is measured again as the window, the pane or
// anything around the table changes size. With less than `FIT_MIN` left
// (a tall header on a short window), or in a dialog or another box of
// its own that scrolls, it stays at most a screen tall (`100dvh - 96px`,
// `- 150px` on a phone) and the page scrolls to it as before; an app's
// `--ik-data-table-max-height` sets the box itself. The root's attributes
// (an `id`, a `class`) land on the scrolling region.
//
// A `resizable` column takes the width the others leave spare, up to what its
// longest content needs, before any of it goes to them, and its header's
// right edge is dragged (a mouse, a pen, a finger) or moved with the arrows
// to another width; a double click or Enter there fits the longest content,
// Escape puts back the width it had. A width set by hand is in `widths`
// (`v-model:widths`, px by column key; the table's own without it): the page
// keeps it, and takes the key out to go back to automatic. It is capped by
// the box, not changed: the columns that scroll keep a part of it, and a
// wider window shows the whole width again. The next page of rows moves no
// column for it (`dataTableWidths.ts`).
//
// `pager` (what `AutoLoadMore` takes) puts the list's load-more in a last
// row inside the table, not under its card: the next page is asked for as
// the rows' end nears the foot of the box they scroll in (the table's own
// with `stickyHeader`; fitted, the box is always on screen, so a row under
// the card would load every page at once), and "Loading more…" or the
// failure with "Try again" shows in that row, across the box's width and
// held at its left while the table scrolls sideways. Past the last page
// the row takes no room. `loadMore` words it (`AutoLoadMore`'s labels and
// `aheadPx`); it measures again as the box changes size (a table shown
// after it mounted hidden), so there is no `check()` to call.
import { computed, nextTick, onBeforeUnmount, onMounted, ref, useId, watch } from 'vue'
import type { RowSelection } from '../settings/useRowSelection'
import { vCutTitle, vCutTitleWithin } from '../cutTitle'
import type { PageAutoLoadPager } from '../composables/usePageAutoLoad'
import AutoLoadMore from './AutoLoadMore.vue'
import Checkbox from './Checkbox.vue'
import { createColumnWidths, sizedColumns } from './dataTableWidths'
import { isEmptyCell, nextSort, type DataTableColumn, type DataTableLoadMore, type DataTableSort, type DataTableSortDirection } from './dataTable'

// The least a box fitted to the page may be; with less room it stays a
// screen tall and the page scrolls to it.
const FIT_MIN = 240
const SCROLLING = new Set(['auto', 'scroll', 'overlay'])
// How much taller the frame is made for a moment to see if a box grows with it.
const PROBE = 100_000
// The kit app's panes a page scrolls in (AppScaffold's), as tall as the window less its bars.
const PANES = '.ik-app__scroll, .ik-app-public'
const px = (value: string) => Number.parseFloat(value) || 0

interface FitPlace {
  /** The boxes whose size changes the fit. */
  watched: Element[]
  /** The pane the page scrolls in; `null`, the window. */
  pane?: HTMLElement | null
  /** How far the page goes on below a box ending at `bottom`; none, not fitted. */
  after?: (bottom: number) => number
}

/**
 * Does `box` grow with what is in it? The frame is made `PROBE` px taller
 * for a moment and the box measured: one of its content's height (a
 * wrapper that only clips sideways) grows by as much; one with a height or
 * a max-height of its own, or held by its parent (a flex column), does not
 * and scrolls instead. The answer is the same whatever height the table has
 * now, so it never flips with the fit. Both reads are in one task, before
 * any paint or scroll anchoring: nothing on screen moves.
 */
function growsWithContent(box: HTMLElement, frame: HTMLElement): boolean {
  const before = box.getBoundingClientRect().height
  const was = frame.style.minHeight
  frame.style.minHeight = `${frame.getBoundingClientRect().height + PROBE}px`
  const after = box.getBoundingClientRect().height
  frame.style.minHeight = was
  return after - before >= PROBE - 1
}

/**
 * Where the table's frame sits on its page: the pane the page scrolls in
 * (`null`: the window), the boxes from the frame up to the page, and how far
 * the page goes on below a box ending at `bottom` (what follows it at each
 * level, each parent's padding and border below). Not fitted (no `after`)
 * inside a dialog (a sheet that grows with its rows) or a box that scrolls
 * up and down: the table's room is that box's, not the page's.
 */
function fitPlace(frame: HTMLElement): FitPlace {
  const chain: HTMLElement[] = [frame]
  let pane: HTMLElement | null = null
  for (let parent = frame.parentElement; parent; parent = parent.parentElement) {
    // In a dialog for good: nothing to watch.
    if (parent.localName === 'dialog') return { watched: [] }
    const style = getComputedStyle(parent)
    if (parent !== document.body && parent !== document.documentElement && SCROLLING.has(style.overflowY)) {
      if (parent.matches(PANES)) {
        pane = parent
        break
      }
      // A box with a height of its own scrolls up and down: not fitted, but
      // it and the boxes below it stay watched, so a change (its height let
      // go) measures again. One that only clips sideways (`overflow-x:
      // hidden` computes overflow-y to `auto`) grows with the page and is
      // walked past.
      if (!growsWithContent(parent, frame)) return { watched: [...chain, parent] }
    }
    chain.push(parent)
  }
  // The last box's parent is the pane (its padding below counts) or none.
  const levels = pane ? chain : chain.slice(0, -1)
  return {
    pane,
    watched: pane ? [...chain, pane] : chain,
    after(bottom: number) {
      let below = 0
      let edge = bottom
      for (const node of levels) {
        const own = node === frame ? edge : node.getBoundingClientRect().bottom
        let end = own + px(getComputedStyle(node).marginBottom)
        for (let next = node.nextElementSibling; next; next = next.nextElementSibling) {
          const style = getComputedStyle(next)
          // A bar fixed to the window keeps its room with a spacer in the flow (SelectionBar's).
          if (style.display === 'none' || style.position === 'fixed' || style.position === 'absolute') continue
          const box = next.getBoundingClientRect()
          // Below the box only: one beside it (a side panel in a row) ends where it
          // ends whatever the table's height, and counting it would chase that height.
          if (box.top < own - 0.5) continue
          end = Math.max(end, box.bottom + px(style.marginBottom))
        }
        const parent = node.parentElement
        const parentStyle = parent ? getComputedStyle(parent) : null
        below += end - own + (parentStyle ? px(parentStyle.paddingBottom) + px(parentStyle.borderBottomWidth) : 0)
        edge = end
      }
      return below
    },
  }
}

const props = withDefaults(defineProps<{
  columns: readonly DataTableColumn[]
  rows: readonly T[]
  /** A row's stable key; the row's index without one. */
  rowKey?: (row: T) => string | number
  /** A cell's value; the row's field of the column's `key` without one. */
  value?: (row: T, column: DataTableColumn) => unknown
  sort?: DataTableSort | null
  /**
   * The sorts after `sort` that order its ties: their headers show a fainter
   * arrow and tell a screen reader "then by, descending". An entry for
   * `sort`'s own column is ignored.
   */
  thenBy?: readonly DataTableSort[]
  /** The first column stays at the left edge while the table scrolls sideways. */
  stickyFirst?: boolean
  /**
   * How many leading columns stay at the left edge while the table scrolls
   * sideways; `stickyFirst`'s one (or none) without it.
   */
  pinned?: number
  /**
   * The share of the box's width the held columns may take: a further one
   * that would pass it scrolls with the rest (a phone). The first is always held.
   */
  pinShare?: number
  /**
   * The table is its own scroll box, its header held at its top, as tall
   * as the page has room for (its foot on screen with no page scroll); a
   * screen less the bars where that is too little or inside a dialog or
   * another scroll box; `--ik-data-table-max-height` sets it outright.
   */
  stickyHeader?: boolean
  /** What an empty cell shows. */
  emptyMark?: string
  /** The scrolling region's name for a screen reader. */
  ariaLabel?: string
  /** A visible caption above the header, if the page has no heading for the table. */
  caption?: string
  /** Attributes for a row's `<tr>`: `useReorder`'s `item(index)`, a `data-row-id`. */
  rowAttrs?: (row: T, index: number) => Record<string, unknown>
  /** A `useRowSelection` over the rows (each with an `id`): a checkbox column first. */
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  selection?: RowSelection<any> | null
  /** A row's name in its checkbox's ("Select Lamp"); its `name`, else its key. */
  rowName?: (row: T) => string
  /** The first word of a row checkbox's name. */
  pickLabel?: string
  /** The header checkbox's name. */
  selectAllLabel?: string
  /** What a later sort's header button tells a screen reader, by its direction. */
  thenByLabel?: (direction: DataTableSortDirection) => string
  /**
   * The rows' pager (`useCursorPager`'s result, or anything `AutoLoadMore`
   * takes): a last row inside the table loads the next page as the rows'
   * end nears the foot of the box they scroll in (the table's own with
   * `stickyHeader`), and says "Loading more…" or the failure with "Try again".
   */
  pager?: PageAutoLoadPager | null
  /**
   * The load-more row's words and look-ahead, as `AutoLoadMore` takes them:
   * `label` ("Load more"), `loadingLabel` ("Loading more…"), `retryLabel`
   * ("Try again"), `aheadPx` (600).
   */
  loadMore?: DataTableLoadMore
  /**
   * With an `expand` slot (2.74.0, ui-kit#444): which rows open (all by
   * default). A row that does not has no disclosure button.
   */
  expandable?: (row: T) => boolean
  /**
   * The open rows by key (`rowKey`, else the index), for `v-model:expanded`;
   * unset, the table keeps them itself.
   */
  expanded?: readonly (string | number)[]
  /** The first words of a row's disclosure button's name ("Details for Lamp"). */
  expandLabel?: string
  /** The disclosure column's header, for a screen reader (not shown). */
  expandHeader?: string
  /**
   * The widths set by hand of the `resizable` columns, px by column key, for
   * `v-model:widths`; a column not in it has its automatic width. Unset, the
   * table keeps them itself.
   */
  widths?: Readonly<Record<string, number>>
  /** The name of a `resizable` column's edge for a screen reader ("Name column width"). */
  resizeLabel?: (label: string) => string
  /** The edge's value as a screen reader says it ("320 pixels"). */
  widthText?: (px: number) => string
}>(), {
  rowKey: undefined,
  value: undefined,
  sort: null,
  thenBy: () => [],
  stickyFirst: true,
  pinned: undefined,
  pinShare: 0.62,
  stickyHeader: false,
  emptyMark: '—',
  ariaLabel: 'Table',
  caption: '',
  rowAttrs: undefined,
  selection: null,
  rowName: undefined,
  pickLabel: 'Select',
  selectAllLabel: 'Select all',
  thenByLabel: (direction: DataTableSortDirection) => `then by, ${direction === 'asc' ? 'ascending' : 'descending'}`,
  pager: null,
  loadMore: undefined,
  expandable: undefined,
  expanded: undefined,
  expandLabel: 'Details for',
  expandHeader: 'Details',
  widths: undefined,
  resizeLabel: (label: string) => `${label} column width`,
  widthText: (px: number) => `${px} pixels`,
})
const emit = defineEmits<{ 'update:sort': [sort: DataTableSort]; 'update:expanded': [keys: (string | number)[]]; 'update:widths': [widths: Record<string, number>] }>()
const slots = defineSlots<{
  cell?: (scope: { row: T; column: DataTableColumn; value: unknown }) => unknown
  /** An expanded row's detail (2.74.0): drawn in a full-width row under it. */
  expand?: (scope: { row: T; index: number }) => unknown
}>()

// Rows that open (an `expand` slot): a disclosure column after the check
// column, a detail row under each open one. The open keys are the page's
// (`v-model:expanded`) or the table's own.
const expands = computed(() => !!slots.expand)
const ownExpanded = ref<(string | number)[]>([])
const openKeys = computed(() => props.expanded ?? ownExpanded.value)
const tableId = useId()
function canExpand(row: T): boolean {
  return !props.expandable || props.expandable(row)
}
function isExpanded(row: T, index: number): boolean {
  return openKeys.value.includes(keyOf(row, index))
}
function detailId(row: T, index: number): string {
  return `${tableId}-detail-${String(keyOf(row, index)).replace(/\s+/g, '-')}`
}
// Without a `rowKey` the table's own open rows are indexes: an index stays
// open only while the same row is there (a page appended by `pager` keeps
// it); a re-sort or a filter would open whatever record lands there, so
// those close.
watch(() => props.rows, (next, prev) => {
  if (props.rowKey || !ownExpanded.value.length) return
  const kept = ownExpanded.value.filter(key => typeof key === 'number' && prev?.[key] !== undefined && next[key] === prev[key])
  if (kept.length !== ownExpanded.value.length) ownExpanded.value = kept
})

function toggleExpanded(row: T, index: number) {
  const key = keyOf(row, index)
  const next = isExpanded(row, index) ? openKeys.value.filter(one => one !== key) : [...openKeys.value, key]
  ownExpanded.value = next
  emit('update:expanded', next)
}

defineOptions({ inheritAttrs: false })

const region = ref<HTMLElement | null>(null)
const more = ref<{ check: () => void } | null>(null)
const table = ref<HTMLElement | null>(null)
const scrolls = ref(false)
const scrolledX = ref(false)
const scrolledY = ref(false)
const moreEnd = ref(false)
// How many leading columns are asked to stay, and how many do (those that fit).
const wanted = computed(() => Math.max(0, Math.min(props.columns.length, props.pinned ?? (props.stickyFirst ? 1 : 0))))
const held = ref(Math.min(wanted.value, 1))
// Each held column's distance from the left edge, the check column's width included.
const lefts = ref<number[]>([])
// The scrollbars' room, kept clear of the fade.
const bars = ref({ x: 0, y: 0 })
// The box's inner width: the load-more row's content spans it, not the table's width.
const boxWidth = ref(0)
// The columns before the record's own: the check column, the disclosure column.
const leading = computed(() => (props.selection ? 1 : 0) + (expands.value ? 1 : 0))
// The load-more and detail rows' one cell spans every column, the leading ones too.
const span = computed(() => props.columns.length + leading.value)
// The held header's height (`stickyHeader`): a row brought into view (a
// list's keys, a Tab) keeps that much clear above it, below the header.
const headHeight = ref(0)
// The `resizable` columns' widths, and which columns have one.
const sized = computed(() => sizedColumns(props.columns))
const ownWidths = ref<Record<string, number>>({})
const widths = createColumnWidths({
  region: () => region.value,
  table: () => table.value,
  columns: () => props.columns,
  leading: () => leading.value,
  held: () => held.value,
  pinShare: () => props.pinShare,
  widths: () => props.widths ?? ownWidths.value,
  change(next) {
    ownWidths.value = next
    emit('update:widths', next)
  },
  say: px => props.widthText(px),
})
let observer: ResizeObserver | null = null
// The height the box fits the page with (`stickyHeader`), or none.
const fitHeight = ref<number | null>(null)
let fitObserver: ResizeObserver | null = null
let fitStyles: MutationObserver | null = null
let fitWatched: Element[] = []
let fitFrame = 0

function onScroll() {
  const element = region.value
  if (!element) return
  const x = element.scrollLeft > 1
  const y = element.scrollTop > 1
  const more = element.scrollLeft + element.clientWidth < element.scrollWidth - 1
  if (scrolledX.value !== x) scrolledX.value = x
  if (scrolledY.value !== y) scrolledY.value = y
  if (moreEnd.value !== more) moreEnd.value = more
}

function measure() {
  const element = region.value
  if (!element) return
  scrolls.value = element.scrollWidth > element.clientWidth + 1
  const x = Math.max(0, element.offsetHeight - element.clientHeight)
  const y = Math.max(0, element.offsetWidth - element.clientWidth)
  if (bars.value.x !== x || bars.value.y !== y) bars.value = { x, y }
  if (boxWidth.value !== element.clientWidth) boxWidth.value = element.clientWidth
  // The box changed size (shown after it mounted hidden, fitted to the
  // page): the rows may scroll in it now, so the load-more row measures
  // which box it scrolls in again, and asks if its end is within reach.
  more.value?.check()
  const headTall = props.stickyHeader ? Math.ceil(table.value?.querySelector(':scope > thead')?.getBoundingClientRect().height ?? 0) : 0
  if (headHeight.value !== headTall) headHeight.value = headTall
  onScroll()
  const want = wanted.value
  const heads = table.value ? [...table.value.querySelectorAll<HTMLElement>(':scope > thead > tr > th')] : []
  const first = leading.value
  let left = 0
  for (let at = 0; at < first; at++) left += heads[at]?.getBoundingClientRect().width ?? 0
  const out: number[] = []
  let taken = left
  for (let at = 0; at < want; at++) {
    const width = heads[at + first]?.getBoundingClientRect().width ?? 0
    // A held column that would take the held ones past their share scrolls with the rest.
    // One made wider counts as it is by itself, so widening it lets no other go.
    const counted = widths.holdWidth(at) ?? width
    if (at > 0 && taken + counted > element.clientWidth * props.pinShare) break
    out.push(left)
    left += width
    taken += counted
  }
  if (held.value !== out.length) held.value = out.length
  if (out.join() !== lefts.value.join()) lefts.value = out
}

// The boxes whose size moves the held columns: the region, the table and
// each header cell (new rows widen or narrow a column of a table that fits
// its box without resizing either box).
function observe() {
  if (!observer) return
  observer.disconnect()
  if (region.value) observer.observe(region.value)
  if (table.value) {
    observer.observe(table.value)
    for (const head of table.value.querySelectorAll<HTMLElement>(':scope > thead > tr > th')) observer.observe(head)
  }
}

// Fit the box to the page: where it starts in the page, how much of the
// page shows, and what comes after it. Its own height never enters, so a
// box that grows or shrinks with its rows lands on the same height.
function fit() {
  const element = region.value
  const frame = element?.parentElement
  const place = props.stickyHeader && element && frame ? fitPlace(frame) : null
  watchFit(place?.watched ?? [])
  if (!place?.after || !element) {
    if (fitHeight.value !== null) fitHeight.value = null
    return
  }
  const box = element.getBoundingClientRect()
  if (!box.height && !box.width) return
  const pane = place.pane ?? null
  const top = pane
    ? box.top - pane.getBoundingClientRect().top - pane.clientTop + pane.scrollTop
    : box.top + window.scrollY
  const shown = pane ? pane.clientHeight : window.innerHeight
  const style = getComputedStyle(element)
  const own = style.boxSizing === 'border-box'
    ? 0
    : ['paddingTop', 'paddingBottom', 'borderTopWidth', 'borderBottomWidth'].reduce((sum, key) => sum + px(style[key as 'paddingTop']), 0)
  const room = Math.floor(shown - top - place.after(box.bottom)) - own
  const next = room >= FIT_MIN ? room : null
  if (fitHeight.value !== next) fitHeight.value = next
}

function fitSoon() {
  if (fitFrame) return
  fitFrame = requestAnimationFrame(() => {
    fitFrame = 0
    fit()
  })
}

// Watch the boxes whose size moves the table's top or what follows it: each
// one from the table's frame up to the page, and the pane; and their
// `style` and `class`, which may make one a box of its own (a height set)
// without changing its size. Not the frame's: the table sets those itself.
// Only a new set is observed again (observing reports every box once).
function watchFit(boxes: Element[]) {
  if (!fitObserver) return
  if (boxes.length === fitWatched.length && boxes.every((box, at) => box === fitWatched[at])) return
  fitObserver.disconnect()
  fitStyles?.disconnect()
  fitWatched = boxes
  const frame = region.value?.parentElement
  for (const box of boxes) {
    fitObserver.observe(box)
    if (box !== frame) fitStyles?.observe(box, { attributes: true, attributeFilter: ['style', 'class'] })
  }
}

onMounted(() => {
  widths.rowsNow(rowKeys())
  measure()
  // Text set in a font still on its way is measured again in it.
  if (document.fonts?.status === 'loading') void document.fonts.ready.then(() => { if (table.value) widths.start() })
  if (typeof ResizeObserver !== 'undefined') {
    observer = new ResizeObserver(() => {
      widths.resized()
      measure()
    })
    observe()
    fitObserver = new ResizeObserver(fitSoon)
    if (typeof MutationObserver !== 'undefined') fitStyles = new MutationObserver(fitSoon)
  }
  fit()
  window.addEventListener('resize', fitSoon)
})

onBeforeUnmount(() => {
  widths.stop()
  observer?.disconnect()
  fitObserver?.disconnect()
  fitObserver = null
  fitStyles?.disconnect()
  fitStyles = null
  if (fitFrame) cancelAnimationFrame(fitFrame)
  window.removeEventListener('resize', fitSoon)
})

// Without a `rowKey` a row is itself: an index would call other rows the same.
const rowKeys = (): unknown[] => props.rowKey ? props.rows.map(keyOf) : [...props.rows]
watch(rowKeys, next => widths.rowsNow(next), { flush: 'post' })
watch(() => props.columns.map(column => `${column.key}\t${column.resizable ? 1 : 0}\t${column.minWidth ?? ''}`).join('\n') + leading.value, () => widths.start(), { flush: 'post' })
watch([() => props.widths ?? ownWidths.value, held], () => widths.apply(), { flush: 'post' })

watch(() => [wanted.value, props.columns.map(column => column.key).join('\n'), leading.value, props.pinShare, props.stickyHeader], () => void nextTick(() => {
  observe()
  measure()
  fit()
}))

// A column's place among the held ones: the first (`lead`), one that
// stays (`held`), the last that does (`edge`). A pinned column's width cap
// sits on its content (`ik-data-table__fit`), not on the cell.
function heldClass(at: number): Record<string, boolean> {
  return {
    'ik-data-table__lead': at === 0,
    'ik-data-table__held': at < held.value,
    'ik-data-table__edge': at === held.value - 1,
  }
}

function cellStyle(column: DataTableColumn | null, at: number): Record<string, string> | undefined {
  const style: Record<string, string> = {}
  if (column && sized.value[at]) {
    // Set on the table's element (dataTableWidths.ts); before it is, the column is as wide as its header.
    style.width = style.minWidth = `var(--ik-data-table-width-${at})`
  } else if (column?.minWidth) style.minWidth = column.minWidth
  const left = lefts.value[at]
  if (at < held.value && left !== undefined && (at > 0 || leading.value > 0)) style.left = `${left}px`
  return Object.keys(style).length ? style : undefined
}

// A fill column's floor: its `minWidth`, else the stylesheet's default.
function fillStyle(column: DataTableColumn): Record<string, string> | undefined {
  return column.minWidth ? { '--ik-data-table-fill-floor': column.minWidth } : undefined
}

const frameStyle = computed(() => ({
  '--ik-data-table-bar-x': `${bars.value.x}px`,
  '--ik-data-table-bar-y': `${bars.value.y}px`,
  '--ik-data-table-head-height': `${headHeight.value}px`,
  // How many leading columns (check, disclosure): an open row's detail starts under the record's first column.
  '--ik-data-table-leading': String(leading.value),
  ...(boxWidth.value ? { '--ik-data-table-box-width': `${boxWidth.value}px` } : {}),
  ...(fitHeight.value === null ? {} : { '--ik-data-table-fit-height': `${fitHeight.value}px` }),
}))

// A checkbox's click: was Shift held (a range)?
const shift = ref(false)
const idOf = (row: T) => String((row as { id?: unknown } | null)?.id ?? '')
function nameOf(row: T): string {
  if (props.rowName) return props.rowName(row)
  const name = (row as { name?: unknown } | null)?.name
  return typeof name === 'string' && name ? name : idOf(row)
}

function keyOf(row: T, index: number): string | number {
  return props.rowKey ? props.rowKey(row) : index
}

function valueOf(row: T, column: DataTableColumn): unknown {
  if (props.value) return props.value(row, column)
  return (row as Record<string, unknown> | null)?.[column.key]
}

function thenOf(column: DataTableColumn): DataTableSort | undefined {
  if (props.sort?.key === column.key) return undefined
  return props.thenBy.find((one) => one.key === column.key)
}

function directionOf(column: DataTableColumn): DataTableSort['direction'] | undefined {
  return props.sort?.key === column.key ? props.sort.direction : thenOf(column)?.direction
}

function thenSays(column: DataTableColumn): string | undefined {
  const then = thenOf(column)
  return then ? props.thenByLabel(then.direction) : undefined
}

function ariaSort(column: DataTableColumn): 'ascending' | 'descending' | undefined {
  if (props.sort?.key !== column.key) return undefined
  return props.sort.direction === 'asc' ? 'ascending' : 'descending'
}
</script>

<style>
/* A column that gives way (`fill`): it takes the box's spare width, and its
   content, a block of no width of its own as wide as the cell, ends in "…"
   on one line instead of widening the table. It gives way down to a floor
   (the column's `minWidth`, else min(8rem, 40vw)): when the other columns
   alone are wider than the box, the table scrolls sideways as before and the
   fill column still shows enough of each row's name. */
.ik-data-table__head--fill,
.ik-data-table__cell--fill {
  width: 100%;
}

.ik-data-table__fill {
  display: block;
  width: 0;
  min-width: max(100%, var(--ik-data-table-fill-floor, min(8rem, 40vw)));
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
}

.ik-data-table {
  /* The check column's width, read by the first column held beside it. */
  --ik-data-table-check-width: 36px;
  --ik-data-table-background: var(--ik-card-background, var(--color-surface-1));
  --ik-data-table-hover: rgba(255, 255, 255, .035);
  max-width: 100%;
  overflow-x: auto;
  overscroll-behavior-x: contain;
}

.ik-data-table:focus-visible {
  outline: 2px solid var(--color-brand);
  outline-offset: 2px;
}

.ik-data-table__table {
  width: 100%;
  border-collapse: separate;
  border-spacing: 0;
  font-size: 14px;
  color: var(--color-text-strong);
}

.ik-data-table__caption {
  padding: 0 12px 8px;
  color: var(--color-text-muted);
  text-align: start;
}

.ik-data-table__head {
  height: 36px;
  padding: 0 12px;
  border-bottom: 1px solid var(--color-border);
  background: var(--ik-data-table-background);
  color: var(--color-text-dim);
  font-family: var(--ik-font-mono);
  font-size: 11px;
  font-weight: 600;
  letter-spacing: .04em;
  text-align: start;
  text-transform: uppercase;
  white-space: nowrap;
}

.ik-data-table__head--sorted {
  color: var(--color-text-strong);
}

.ik-data-table__head--end,
.ik-data-table__cell--end {
  text-align: end;
}

.ik-data-table__sort {
  display: inline-flex;
  align-items: center;
  gap: 4px;
  margin: 0 -6px;
  padding: 4px 6px;
  border: 0;
  border-radius: 6px;
  background: transparent;
  color: inherit;
  font: inherit;
  letter-spacing: inherit;
  text-transform: inherit;
  cursor: pointer;
}

.ik-data-table__head--end .ik-data-table__sort {
  flex-direction: row-reverse;
}

@media (hover: hover) and (pointer: fine) {
  .ik-data-table__sort:hover {
    background: rgba(255, 255, 255, .06);
  }

  .ik-data-table__row:hover :is(.ik-data-table__cell, .ik-data-table__check) {
    background: linear-gradient(var(--ik-data-table-hover), var(--ik-data-table-hover)), var(--ik-data-table-background);
  }
}

.ik-data-table__sort:focus-visible {
  outline: 2px solid var(--color-brand);
  outline-offset: 0;
}

.ik-data-table__arrow {
  width: 12px;
  height: 12px;
  flex: none;
  opacity: 0;
  transition: transform .15s ease;
}

.ik-data-table__head--sorted .ik-data-table__arrow {
  opacity: 1;
}

.ik-data-table__head--then .ik-data-table__arrow {
  /* 3.4:1 over the header, past WCAG's 3:1 for a control's state; the first sort's stays full. */
  opacity: .7;
}

.ik-data-table__arrow--desc {
  transform: rotate(180deg);
}

.ik-data-table__cell {
  height: 44px;
  padding: 6px 12px;
  border-bottom: 1px solid var(--color-border);
  background: var(--ik-data-table-background);
  white-space: nowrap;
  vertical-align: middle;
}

.ik-data-table__row:last-child .ik-data-table__cell {
  border-bottom: 0;
}

.ik-data-table__empty {
  color: var(--color-text-dim);
}

/* A `resizable` column: the header sets its width, the cells' content takes
   it and is cut there. The block reaches over the cell's own padding, so a
   link's focus ring in it is not cut. */
.ik-data-table__head--sized {
  box-sizing: border-box;
  position: relative;
}

.ik-data-table__sized {
  display: block;
  box-sizing: border-box;
  width: 0;
  min-width: calc(100% + 16px);
  margin: -6px -8px;
  padding: 6px 8px;
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
}

/* The header's right edge: a quiet line while the mouse is over the header,
   the brand's over the edge itself, dragged or focused. Nothing at rest. */
.ik-data-table__resize {
  position: absolute;
  top: 0;
  right: -5px;
  bottom: 0;
  z-index: 1;
  width: 13px;
  cursor: col-resize;
  touch-action: none;
  user-select: none;
  -webkit-user-select: none;
  -webkit-tap-highlight-color: transparent;
}

.ik-data-table__head:last-child .ik-data-table__resize {
  right: 0;
}

.ik-data-table__resize::after {
  content: '';
  position: absolute;
  top: 8px;
  right: 5px;
  bottom: 8px;
  width: 2px;
  border-radius: 1px;
  background: transparent;
  transition: background-color .15s ease;
}

.ik-data-table__head:last-child .ik-data-table__resize::after {
  right: 0;
}

@media (hover: hover) and (pointer: fine) {
  .ik-data-table__head--sized:hover .ik-data-table__resize::after {
    background: var(--color-border);
  }

  .ik-data-table__head--sized .ik-data-table__resize:hover::after {
    background: var(--color-brand);
  }
}

.ik-data-table__head--sized .ik-data-table__resize--dragged::after,
.ik-data-table__head--sized .ik-data-table__resize:focus-visible::after {
  background: var(--color-brand);
}

.ik-data-table__resize:focus-visible {
  outline: 2px solid var(--color-brand);
  outline-offset: -2px;
  border-radius: 6px;
}

/* A finger's edge: wider, inside its own header, clear of the next one's button. */
@media (any-pointer: coarse) {
  .ik-data-table__resize {
    width: 33px;
  }
}

/* For the moment it is measured: a resizable column as wide as its longest
   content, the others at their least. */
.ik-data-table__table--measuring {
  width: 0;
}

.ik-data-table__table--measuring .ik-data-table__head--sized {
  width: auto !important;
  min-width: 0 !important;
}

.ik-data-table__table--measuring .ik-data-table__sized {
  width: max-content;
  min-width: 0;
}

.ik-data-table__table--measuring :is(.ik-data-table__more-box, .ik-data-table__detail-box) {
  width: 0;
}

.ik-data-table__check {
  box-sizing: border-box;
  width: var(--ik-data-table-check-width);
  min-width: var(--ik-data-table-check-width);
  padding: 0 0 0 12px;
  border-bottom: 1px solid var(--color-border);
  background: var(--ik-data-table-background);
  text-align: left;
  vertical-align: middle;
}

.ik-data-table__row:last-child .ik-data-table__check {
  border-bottom: 0;
}

.ik-data-table--sticky .ik-data-table__check {
  position: sticky;
  left: 0;
  z-index: 1;
}

.ik-data-table--sticky .ik-data-table__held {
  position: sticky;
  left: 0;
  z-index: 1;
}

.ik-data-table--sticky .ik-data-table__lead {
  max-width: min(18rem, 55vw);
  overflow: hidden;
  text-overflow: ellipsis;
}

.ik-data-table--sticky :is(.ik-data-table__head--sized, .ik-data-table__cell--sized) {
  max-width: none;
  overflow: visible;
}

/* A pinned column after the first: its content capped, so the held ones leave the rest room. */
.ik-data-table__fit {
  display: block;
  max-width: min(11rem, 26vw);
  overflow: hidden;
  text-overflow: ellipsis;
}

/* A check column first: the first column holds on beside it (its measured place once known). */
.ik-data-table--sticky .ik-data-table__check + .ik-data-table__lead {
  left: var(--ik-data-table-check-width);
}

/* The check and the disclosure columns both (2.74.0): the second holds beside the first. */
.ik-data-table--sticky .ik-data-table__check + .ik-data-table__check {
  left: var(--ik-data-table-check-width);
}

.ik-data-table--sticky .ik-data-table__check + .ik-data-table__check + .ik-data-table__lead {
  left: calc(2 * var(--ik-data-table-check-width));
}

/* A row's disclosure (2.74.0): a quiet 24px chevron that turns down while the row is open. */
.ik-data-table__disclose {
  appearance: none;
  display: inline-flex;
  align-items: center;
  justify-content: center;
  width: 24px;
  height: 24px;
  padding: 0;
  border: 0;
  border-radius: 6px;
  background: transparent;
  color: var(--color-text-muted);
  cursor: pointer;
}

.ik-data-table__disclose svg {
  width: 14px;
  height: 14px;
  transition: transform .15s ease;
}

.ik-data-table__disclose--open svg {
  transform: rotate(90deg);
}

.ik-data-table__disclose--open {
  color: var(--color-text-strong);
}

@media (hover: hover) and (pointer: fine) {
  .ik-data-table__disclose:hover {
    background: rgba(255, 255, 255, .06);
    color: var(--color-text-strong);
  }
}

.ik-data-table__disclose:focus-visible {
  outline: 2px solid var(--color-brand);
  outline-offset: 0;
}

.ik-data-table__hidden {
  position: absolute;
  width: 1px;
  height: 1px;
  overflow: hidden;
  clip-path: inset(50%);
  white-space: nowrap;
}

/* An open row's detail: one cell across, its content held at the box's
   left and as wide as the box, so it stays in view while the row scrolls. */
.ik-data-table__detail-cell {
  padding: 0;
  border-bottom: 1px solid var(--color-border);
  background: color-mix(in srgb, var(--color-text-strong, #e2e3e5) 2.5%, var(--ik-data-table-background));
  white-space: normal;
}

.ik-data-table__detail:last-child .ik-data-table__detail-cell {
  border-bottom: 0;
}

.ik-data-table__detail-box {
  position: sticky;
  left: 0;
  box-sizing: border-box;
  width: var(--ik-data-table-box-width, 100%);
  max-width: 100vw;
  padding: 10px 12px 12px calc(var(--ik-data-table-leading, 1) * var(--ik-data-table-check-width) + 12px);
}

/* The held columns' edge: none at rest, a line and a shadow once the
   table is scrolled sideways and columns pass under it. */
.ik-data-table--sticky .ik-data-table__edge {
  box-shadow: inset -1px 0 0 transparent;
  transition: box-shadow .15s ease;
}

.ik-data-table--sticky.ik-data-table--scrolled .ik-data-table__edge {
  box-shadow: inset -1px 0 0 var(--color-border), 8px 0 12px -4px rgba(0, 0, 0, .7);
}

/* More columns to the right: a fade at the right edge until the end is
   reached, clear of the scrollbars. */
.ik-data-table-frame {
  position: relative;
  max-width: 100%;
}

.ik-data-table-frame::after {
  content: '';
  position: absolute;
  top: 0;
  right: var(--ik-data-table-bar-y, 0px);
  bottom: var(--ik-data-table-bar-x, 0px);
  z-index: 4;
  width: 28px;
  background: linear-gradient(to right, transparent, rgba(0, 0, 0, .35));
  opacity: 0;
  pointer-events: none;
  transition: opacity .15s ease;
}

.ik-data-table-frame--more::after {
  opacity: 1;
}

/* Its own scroll box, the header held at its top: as tall as the page has
   room for (`--ik-data-table-fit-height`, measured), else at most a screen
   tall; an app's `--ik-data-table-max-height` before either. */
.ik-data-table--bounded {
  --ik-data-table-screen-height: calc(100dvh - 96px);
  max-height: var(--ik-data-table-max-height, var(--ik-data-table-fit-height, var(--ik-data-table-screen-height)));
  overflow: auto;
}

/* A row or a control in it brought into view (a list's keys, a Tab) stops
   below the held header with its focus ring (the kit's: a 2px outline 2px
   outside, list-keys.css), not under it. A margin on the rows' contents,
   not scroll-padding on the box: that would scroll the box when a header
   cell itself takes the focus. */
.ik-data-table--bounded tbody * {
  scroll-margin-top: calc(var(--ik-data-table-head-height, 0px) + 4px);
}

/* The load-more row: nothing while idle past the last page (AutoLoadMore
   hides itself), else a line above it and its words in the middle of the
   box, held there while the table scrolls sideways. */
.ik-data-table__more-cell {
  padding: 0;
  border: 0;
  background: var(--ik-data-table-background);
}

.ik-data-table__more-cell:has(.ik-auto-load--shown) {
  border-top: 1px solid var(--color-border);
}

.ik-data-table__more-box {
  position: sticky;
  left: 0;
  box-sizing: border-box;
  width: var(--ik-data-table-box-width, 100%);
  max-width: 100vw;
  padding: 0 12px;
}

@media (max-width: 640px) {
  /* A phone's app bar above and tab bar below take their share. */
  .ik-data-table--bounded {
    --ik-data-table-screen-height: calc(100dvh - 150px);
  }
}

.ik-data-table--bounded thead :is(.ik-data-table__head, .ik-data-table__check) {
  position: sticky;
  top: 0;
  z-index: 2;
}

.ik-data-table--bounded.ik-data-table--sticky thead :is(.ik-data-table__held, .ik-data-table__check) {
  z-index: 3;
}

/* Rows under the header: a shadow beneath it. */
.ik-data-table--below thead :is(.ik-data-table__head, .ik-data-table__check) {
  box-shadow: 0 6px 10px -6px rgba(0, 0, 0, .6);
}

.ik-data-table--below.ik-data-table--sticky.ik-data-table--scrolled thead .ik-data-table__edge {
  box-shadow: inset -1px 0 0 var(--color-border), 8px 0 12px -4px rgba(0, 0, 0, .7), 0 6px 10px -6px rgba(0, 0, 0, .6);
}

@media (prefers-reduced-motion: reduce) {
  .ik-data-table__arrow,
  .ik-data-table__disclose svg,
  .ik-data-table--sticky .ik-data-table__edge,
  .ik-data-table__resize::after,
  .ik-data-table-frame::after {
    transition: none;
  }
}
</style>
