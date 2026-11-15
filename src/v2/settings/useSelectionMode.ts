import { ref, watch, type Ref } from 'vue'
import type { RowSelection } from './useRowSelection'

/** The kit's own checkbox cells: a click in one is the checkbox's, not the row's. */
export const SELECTION_CHECK_SELECTOR = '.ik-settings-list-table__check, .ik-data-table__check, [data-selection-check]'

export type SelectionModeOptions = {
  /**
   * Where a click is the row's checkbox and not the row (its own handler
   * picks): the kit's settings-list and `DataTable` check cells and any
   * element marked `data-selection-check` by default.
   */
  checkSelector?: string
}

// A settings list's selection mode, the same in every list: Select (or
// a shift-click on a row, or a long press on a phone) enters it; in it a
// click or Enter/Space on a row picks it, a shift-click the run since the
// last one; out of it they open the row's details (`openRow`). Picking a
// row enters it; leaving it (Done, Esc) drops what was picked. A row that
// cannot be picked does nothing in selection mode. A click inside a
// checkbox cell (`checkSelector`) is left to the checkbox.
export function useSelectionMode<T extends { id: string }>(sel: RowSelection<T>, phone: Readonly<Ref<boolean>>, openRow: (item: T) => void, options: SelectionModeOptions = {}) {
  const checks = options.checkSelector ?? SELECTION_CHECK_SELECTOR
  const selecting = ref(false)
  // A checkbox's click: was Shift held (a range)?
  const shift = ref(false)
  function toggleSelecting() {
    selecting.value = !selecting.value
    if (!selecting.value) sel.pickAll(false)
  }
  watch(() => sel.picked.value.size, size => { if (size) selecting.value = true })

  let timer: ReturnType<typeof setTimeout> | undefined
  let pressed = false
  function onRow(event: MouseEvent, item: T) {
    if (pressed) { pressed = false; return }
    if (!event.shiftKey && !selecting.value) { openRow(item); return }
    if ((event.target as HTMLElement).closest(checks)) return
    if (!sel.canPick(item)) return
    selecting.value = true
    // A shift-click leaves the focus where it was (its mousedown is
    // prevented: no text selected, the row not focused, nothing scrolls); a
    // plain click in selection mode focuses the row, Space picks from there.
    sel.pick(item, !sel.picked.value.has(item.id), event.shiftKey)
  }
  function onRowKey(item: T) {
    if (selecting.value) sel.pick(item, !sel.picked.value.has(item.id))
    else openRow(item)
  }
  // A long press (half a second) on a phone picks the row.
  function press(item: T) {
    if (!phone.value || !sel.canPick(item)) return
    timer = setTimeout(() => { pressed = true; selecting.value = true; sel.pick(item, true) }, 500)
  }
  function unpress() { clearTimeout(timer) }

  return { selecting, shift, toggleSelecting, onRow, onRowKey, press, unpress }
}
