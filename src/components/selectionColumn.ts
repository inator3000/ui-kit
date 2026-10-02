import { h } from 'vue'
import type { DataTableBaseColumn, DataTableRowKey } from 'naive-ui'

/** The column key `selectionColumn` uses. */
export const SELECTION_COLUMN_KEY = '__inator_selection'

export interface SelectionColumnOptions<T> {
  /** The table's `row-key`. */
  rowKey: (row: T) => DataTableRowKey
  /** The rows the table shows, in order: select-all and shift ranges use them. */
  rows: () => readonly T[]
  /** The selected keys; may include keys of rows the table does not show. */
  checkedRowKeys: () => readonly DataTableRowKey[]
  onUpdateCheckedRowKeys: (keys: DataTableRowKey[]) => void
  /** Each row checkbox's accessible name, e.g. `row => \`Select ${row.name}\``. */
  rowLabel: (row: T) => string
  /** The header checkbox's accessible name. Default "Select all rows". */
  allLabel?: string
  /** Rows that cannot be selected now. */
  disabled?: (row: T) => boolean
}

// naive-ui's own selection cell look: centred, no padding, no line box.
// Its classes for `type: 'selection'` columns apply as they are.
const SELECTION_CELL_CLASS = 'n-data-table-td--selection n-data-table-th--selection'
// naive-ui's selection column width.
const SELECTION_COLUMN_WIDTH = 40

/**
 * A selection column for `NDataTable` whose checkboxes have accessible
 * names. naive-ui's `{ type: 'selection' }` renders checkboxes labelled by an
 * element it does not render without label text, so a screen reader
 * announces every one as just "checkbox".
 *
 * Use it instead of `{ type: 'selection' }` and keep the selection where it
 * was: the column reads `checkedRowKeys` and reports changes through
 * `onUpdateCheckedRowKeys`, so the table needs no `checked-row-keys`. As in
 * naive-ui, the header selects or clears the shown, enabled rows (and keeps
 * selected keys of rows not shown), and shift-click extends from the last
 * clicked row.
 */
export function selectionColumn<T>(options: SelectionColumnOptions<T>): DataTableBaseColumn<T> {
  const allLabel = options.allLabel ?? 'Select all rows'
  const isDisabled = (row: T) => options.disabled?.(row) ?? false
  let lastClickedKey: DataTableRowKey | undefined

  function update(rows: readonly T[], checked: boolean): void {
    const next = new Set(options.checkedRowKeys())
    for (const row of rows) {
      const key = options.rowKey(row)
      if (checked) next.add(key)
      else next.delete(key)
    }
    options.onUpdateCheckedRowKeys([...next])
  }

  function rowsBetween(fromKey: DataTableRowKey, toRow: T): readonly T[] {
    const rows = options.rows()
    const from = rows.findIndex(row => options.rowKey(row) === fromKey)
    const to = rows.indexOf(toRow)
    if (from < 0 || to < 0) return [toRow]
    return rows.slice(Math.min(from, to), Math.max(from, to) + 1).filter(row => !isDisabled(row))
  }

  function onRowChecked(row: T, checked: boolean, event: MouseEvent): void {
    const targets = event.shiftKey && lastClickedKey !== undefined
      ? rowsBetween(lastClickedKey, row)
      : [row]
    lastClickedKey = options.rowKey(row)
    update(targets, checked)
  }

  function headerState() {
    const selectable = options.rows().filter(row => !isDisabled(row))
    const checked = new Set(options.checkedRowKeys())
    const count = selectable.filter(row => checked.has(options.rowKey(row))).length
    const all = selectable.length > 0 && count === selectable.length
    return { selectable, all, some: count > 0 && !all }
  }

  // A native checkbox (the kit's .inator-checkbox), named by aria-label:
  // naive-ui's NCheckbox here would land in the application's initial
  // bundle with the kit. The application's keys decide what it shows, so a
  // click puts the box back and reports the change; the re-render with the
  // new keys checks it.
  function checkbox(
    label: string,
    state: { checked: boolean, indeterminate?: boolean, disabled: boolean },
    onToggle: (checked: boolean, event: MouseEvent) => void,
  ) {
    return h('input', {
      type: 'checkbox',
      class: 'inator-checkbox',
      'aria-label': label,
      checked: state.checked,
      indeterminate: state.indeterminate ?? false,
      disabled: state.disabled,
      onClick: (event: MouseEvent) => {
        const input = event.currentTarget as HTMLInputElement
        const checked = input.checked
        input.checked = state.checked
        input.indeterminate = state.indeterminate ?? false
        onToggle(checked, event)
      },
    })
  }

  return {
    key: SELECTION_COLUMN_KEY,
    width: SELECTION_COLUMN_WIDTH,
    className: SELECTION_CELL_CLASS,
    title: () => {
      const { selectable, all, some } = headerState()
      return checkbox(
        allLabel,
        { checked: all, indeterminate: some, disabled: selectable.length === 0 },
        () => update(selectable, !all),
      )
    },
    render: (row: T) => checkbox(
      options.rowLabel(row),
      {
        checked: options.checkedRowKeys().includes(options.rowKey(row)),
        disabled: isDisabled(row),
      },
      (checked, event) => onRowChecked(row, checked, event),
    ),
  }
}
