<template>
  <div class="ik-data-table" :class="{ 'ik-data-table--sticky': stickyFirst }" ref="region" role="region" :aria-label="ariaLabel" :tabindex="scrolls ? 0 : undefined">
    <table ref="table" class="ik-data-table__table">
      <caption v-if="caption" class="ik-data-table__caption">{{ caption }}</caption>
      <thead>
        <tr>
          <th v-if="selection" scope="col" class="ik-data-table__check">
            <Checkbox
              :model-value="selection.allPicked.value"
              :indeterminate="selection.somePicked.value"
              :disabled="!selection.pickable.value.length"
              :aria-label="selectAllLabel"
              @update:model-value="selection.pickAll($event)"
            />
          </th>
          <th
            v-for="(column, at) in columns"
            :key="column.key"
            scope="col"
            class="ik-data-table__head"
            :class="{ 'ik-data-table__head--end': column.align === 'end', 'ik-data-table__head--sorted': sort?.key === column.key, 'ik-data-table__head--then': thenOf(column) !== undefined, 'ik-data-table__lead': at === 0 }"
            :style="column.minWidth ? { minWidth: column.minWidth } : undefined"
            :aria-sort="ariaSort(column)"
          >
            <button
              v-if="column.sortable"
              type="button"
              class="ik-data-table__sort"
              :aria-description="thenSays(column)"
              @click="emit('update:sort', nextSort(sort, column))"
            >
              <span>{{ column.label }}</span>
              <svg class="ik-data-table__arrow" :class="{ 'ik-data-table__arrow--desc': directionOf(column) === 'desc' }" viewBox="0 0 16 16" aria-hidden="true"><path d="M8 12.5V3.5M4.5 7L8 3.5 11.5 7" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round" /></svg>
            </button>
            <span v-else class="ik-data-table__label">{{ column.label }}</span>
          </th>
        </tr>
      </thead>
      <tbody>
        <tr
          v-for="(row, index) in rows"
          :key="keyOf(row, index)"
          class="ik-data-table__row"
          :class="{ 'ik-data-table__row--picked': selection?.picked.value.has(idOf(row)) }"
          v-bind="rowAttrs?.(row, index)"
        >
          <td v-if="selection" class="ik-data-table__check" @click.capture="shift = $event.shiftKey" @mousedown="$event.shiftKey && $event.preventDefault()">
            <Checkbox
              :model-value="selection.picked.value.has(idOf(row))"
              :disabled="!selection.canPick(row)"
              :aria-label="`${pickLabel} ${nameOf(row)}`"
              @update:model-value="selection.pick(row, $event, shift)"
            />
          </td>
          <td
            v-for="(column, at) in columns"
            :key="column.key"
            class="ik-data-table__cell"
            :class="{ 'ik-data-table__cell--end': column.align === 'end', 'ik-data-table__lead': at === 0 }"
          >
            <span v-if="isEmptyCell(valueOf(row, column))" class="ik-data-table__empty">{{ emptyMark }}</span>
            <slot v-else name="cell" :row="row" :column="column" :value="valueOf(row, column)">{{ valueOf(row, column) }}</slot>
          </td>
        </tr>
      </tbody>
    </table>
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
import { onBeforeUnmount, onMounted, ref } from 'vue'
import type { RowSelection } from '../settings/useRowSelection'
import Checkbox from './Checkbox.vue'
import { isEmptyCell, nextSort, type DataTableColumn, type DataTableSort, type DataTableSortDirection } from './dataTable'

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
}>(), {
  rowKey: undefined,
  value: undefined,
  sort: null,
  thenBy: () => [],
  stickyFirst: true,
  emptyMark: '—',
  ariaLabel: 'Table',
  caption: '',
  rowAttrs: undefined,
  selection: null,
  rowName: undefined,
  pickLabel: 'Select',
  selectAllLabel: 'Select all',
  thenByLabel: (direction: DataTableSortDirection) => `then by, ${direction === 'asc' ? 'ascending' : 'descending'}`,
})
const emit = defineEmits<{ 'update:sort': [sort: DataTableSort] }>()
defineSlots<{
  cell?: (scope: { row: T; column: DataTableColumn; value: unknown }) => unknown
}>()

const region = ref<HTMLElement | null>(null)
const table = ref<HTMLElement | null>(null)
const scrolls = ref(false)
let observer: ResizeObserver | null = null

function measure() {
  const element = region.value
  scrolls.value = !!element && element.scrollWidth > element.clientWidth + 1
}

onMounted(() => {
  measure()
  if (typeof ResizeObserver === 'undefined') return
  observer = new ResizeObserver(measure)
  if (region.value) observer.observe(region.value)
  if (table.value) observer.observe(table.value)
})

onBeforeUnmount(() => observer?.disconnect())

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

.ik-data-table--sticky .ik-data-table__head.ik-data-table__lead,
.ik-data-table--sticky .ik-data-table__cell.ik-data-table__lead {
  position: sticky;
  left: 0;
  z-index: 1;
  max-width: min(18rem, 55vw);
  overflow: hidden;
  text-overflow: ellipsis;
  box-shadow: inset -1px 0 0 var(--color-border);
}

/* A check column first: the first column holds on beside it. */
.ik-data-table--sticky .ik-data-table__check + .ik-data-table__lead {
  left: var(--ik-data-table-check-width);
}

@media (prefers-reduced-motion: reduce) {
  .ik-data-table__arrow {
    transition: none;
  }
}
</style>
