/** Which way a `DataTable` column is sorted. */
export type DataTableSortDirection = 'asc' | 'desc'

/** The column a `DataTable` is sorted by, and which way. */
export interface DataTableSort {
  key: string
  direction: DataTableSortDirection
}

/** A `DataTable`'s load-more row (`loadMore`): `AutoLoadMore`'s words and look-ahead. */
export interface DataTableLoadMore {
  /** The keyboard's button for the next page; "Load more". */
  label?: string
  /** What shows while a page loads; "Loading more…". */
  loadingLabel?: string
  /** The button after a failed page; "Try again". */
  retryLabel?: string
  /** How far below the box's foot the rows' end may be when the next page is asked for; 600. */
  aheadPx?: number
}

/** One column of a `DataTable`. */
export interface DataTableColumn {
  /** Names the column in `sort`, in the `cell` slot and as the row's field the cell shows by default. */
  key: string
  /** The header's words. */
  label: string
  /** The header is a button that sorts by the column. */
  sortable?: boolean
  /** The direction a first press on the header sorts in (`asc` unless said). */
  firstDirection?: DataTableSortDirection
  /** `end` for numbers: the header and the cells stand on the right. */
  align?: 'start' | 'end'
  /** The column's least width, a CSS length (`8rem`); the table scrolls sideways past the screen. */
  minWidth?: string
  /**
   * The column gives way (2.71.0, ui-kit#434): it takes what the other
   * columns leave of the box, and its cells end in "…" on one line (whole
   * in their tooltip) instead of widening the table, so a phone's list of a
   * name, a chip and a row menu fits its card with no sideways scroll.
   * It gives way down to a floor, its `minWidth` (else min(8rem, 40vw)):
   * when the other columns alone are wider than the box, the table still
   * scrolls sideways and this column keeps its floor.
   */
  fill?: boolean
  /**
   * The column's width is the reader's (3.10.0): by itself it takes the width
   * the others leave spare, up to what its longest content needs, and its
   * header's right edge is dragged to another (`widths`). Its cells end in "…"
   * on one line. `minWidth` (px or rem) is the least it can be made, 8rem
   * unless more. Goes before `fill`. A table whose columns are all resizable
   * has none to trade width with: they are drawn as plain ones.
   */
  resizable?: boolean
}

/** A cell's value counts as empty, shown as the table's `emptyMark`. */
export function isEmptyCell(value: unknown): boolean {
  if (value === null || value === undefined) return true
  if (typeof value === 'string') return value.trim() === ''
  if (Array.isArray(value)) return value.length === 0
  return false
}

/**
 * The sort a press on `column`'s header asks for, from `current`: the
 * column's `firstDirection` when it is not the sorted one, the other
 * direction when it is.
 */
export function nextSort(current: DataTableSort | null | undefined, column: DataTableColumn): DataTableSort {
  if (current?.key === column.key) {
    return { key: column.key, direction: current.direction === 'asc' ? 'desc' : 'asc' }
  }
  return { key: column.key, direction: column.firstDirection ?? 'asc' }
}
