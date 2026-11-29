/** Which way a `DataTable` column is sorted. */
export type DataTableSortDirection = 'asc' | 'desc'

/** The column a `DataTable` is sorted by, and which way. */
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

export interface DataTableSort {
  key: string
  direction: DataTableSortDirection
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
