import { getCurrentScope, onScopeDispose, ref, watch, type Ref } from 'vue'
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

// How long a pointer held still on a row picks it (a long press).
const HOLD_MS = 500
// How far a finger may move and still be pressing the row; further, it scrolls.
const SLOP = 10
// How long after a press is done the browser's click for it may still come.
const CLICK_LAG = 1000

// A settings list's selection mode, the same in every list: Select (or
// a shift-click on a row, or a long press on a phone) enters it; in it a
// click or Enter/Space on a row picks it, a shift-click the run since the
// last one; out of it they open the row's details (`openRow`). Picking a
// row enters it; leaving it (Done, Esc) drops what was picked, except while
// the selection is `locked` (a bulk action runs): then Select, Done and Esc
// do nothing. A row that
// cannot be picked does nothing in selection mode. A click inside a
// checkbox cell (`checkSelector`) is left to the checkbox.
//
// On a phone each pointer is its own press (`press(item, event)`). A second
// finger down is no long press, for either; a finger that moves past a few
// pixels scrolls and picks nothing. A finger's tap is the browser's click,
// except while another finger is down: then the browser sends no click, and
// in selection mode the tap picks its row (or lets it go) as it lifts. A
// click the browser sends for a press already answered (a long press, such a
// tap) is not a second pick, and one it does not send leaves nothing behind
// for the next row's.
export function useSelectionMode<T extends { id: string }>(sel: RowSelection<T>, phone: Readonly<Ref<boolean>>, openRow: (item: T) => void, options: SelectionModeOptions = {}) {
  const checks = options.checkSelector ?? SELECTION_CHECK_SELECTOR
  const selecting = ref(false)
  // A checkbox's click: was Shift held (a range)?
  const shift = ref(false)
  // While the selection is `locked` (a bulk action runs) the mode stays as
  // it is: leaving it would drop the picks the action is working on.
  function toggleSelecting() {
    if (sel.locked?.value) return
    selecting.value = !selecting.value
    if (!selecting.value) sel.pickAll(false)
  }
  watch(() => sel.picked.value.size, size => { if (size) selecting.value = true })

  // The rows whose press is answered, by id: when it was done (Infinity
  // while the pointer is still down). The browser's click on one of them
  // shortly after is that press's, not a new one.
  const answered = new Map<string, number>()
  function answeredClick(item: T) {
    const at = answered.get(item.id)
    if (at === undefined) return false
    answered.delete(item.id)
    return performance.now() - at < CLICK_LAG
  }
  function done(item: T) {
    if (answered.has(item.id)) answered.set(item.id, performance.now())
  }
  // A new press: a click for a press already ended has come by now, or never
  // will (a phone sends none as a long press lifts). A row's next tap is its own.
  function settled() {
    for (const [id, at] of answered) if (at !== Infinity) answered.delete(id)
  }

  function onRow(event: MouseEvent, item: T) {
    if (answeredClick(item)) return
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

  type Press = { item: T; x: number; y: number; touch: boolean; check: boolean; timer?: ReturnType<typeof setTimeout>; held: boolean; multi: boolean }
  const presses = new Map<number, Press>()
  function hold(press: Press) {
    return setTimeout(() => {
      press.timer = undefined
      press.held = true
      answered.set(press.item.id, Infinity)
      selecting.value = true
      sel.pick(press.item, true)
    }, HOLD_MS)
  }
  // Another finger is down: no press is a long one, and none gets a click.
  function together() {
    for (const press of presses.values()) { clearTimeout(press.timer); press.timer = undefined; press.multi = true }
  }
  const handlers = { pointerdown: onDown, pointermove: onMove, pointerup: onUp, pointercancel: onCancel } as const
  function listen(on: boolean) {
    for (const [type, handler] of Object.entries(handlers) as [keyof typeof handlers, (event: PointerEvent) => void][]) {
      if (on) window.addEventListener(type, handler, true)
      else window.removeEventListener(type, handler, true)
    }
  }
  function drop(id: number) {
    const press = presses.get(id)
    if (!press) return undefined
    clearTimeout(press.timer)
    presses.delete(id)
    if (!presses.size) listen(false)
    if (press.held) done(press.item)
    return press
  }
  // Another pointer down anywhere, off the rows too, is a second finger.
  function onDown(event: PointerEvent) {
    if (!presses.has(event.pointerId)) together()
  }
  function onMove(event: PointerEvent) {
    const press = presses.get(event.pointerId)
    if (press && !press.held && Math.hypot(event.clientX - press.x, event.clientY - press.y) > SLOP) drop(event.pointerId)
  }
  // A finger's tap made with another down picks its row (or lets it go) as it lifts.
  function onUp(event: PointerEvent) {
    const press = drop(event.pointerId)
    if (!press || press.held || !press.multi || !press.touch || press.check || !selecting.value || !sel.canPick(press.item)) return
    sel.pick(press.item, !sel.picked.value.has(press.item.id))
    answered.set(press.item.id, performance.now())
  }
  function onCancel(event: PointerEvent) { drop(event.pointerId) }

  // The legacy press, without its pointer: one at a time, until `unpress`.
  let legacy: Press | undefined
  // A long press (half a second) on a phone picks the row. With its
  // pointerdown event, the press is that pointer's alone and ends with it.
  function press(item: T, event?: PointerEvent) {
    if (!phone.value || !sel.canPick(item)) return
    if (!event) {
      unpress()
      settled()
      legacy = { item, x: 0, y: 0, touch: false, check: false, held: false, multi: false }
      legacy.timer = hold(legacy)
      return
    }
    // A primary pointer is the only one down: a press still kept is one
    // whose end never reached the window (its row was drawn anew under it).
    for (const id of [...presses.keys()]) if (id === event.pointerId || event.isPrimary) drop(id)
    settled()
    const one: Press = {
      item,
      x: event.clientX,
      y: event.clientY,
      touch: event.pointerType === 'touch',
      check: !!(event.target as Element | null)?.closest?.(checks),
      held: false,
      multi: false,
    }
    if (!presses.size) listen(true)
    presses.set(event.pointerId, one)
    if (presses.size === 1) one.timer = hold(one)
    else together()
  }
  // The end of a press without its pointer; a pointer's own press ends with it.
  function unpress(event?: Event) {
    if (event && 'pointerId' in event && presses.has(event.pointerId as number)) return
    if (!legacy) return
    clearTimeout(legacy.timer)
    if (legacy.held) done(legacy.item)
    legacy = undefined
  }
  if (getCurrentScope()) onScopeDispose(() => {
    unpress()
    for (const id of [...presses.keys()]) drop(id)
  })

  // The selection's part of a list's keys (`useListKeys`): Space picks the
  // item or lets it go, entering selection mode; Shift with a move picks the
  // run from where it began to the item come to, and moving back lets go of
  // what the run picked past it (not what was picked before the run).
  function listKeys(find: (item: HTMLElement) => T | null | undefined) {
    const has = (row: T) => sel.picked.value.has(row.id)
    // The Shift run under way: where it began, and the rows it picked itself.
    let run: { from: string; added: Map<string, T> } | null = null
    return {
      selecting,
      pickable: true,
      toggle(item: HTMLElement) {
        run = null
        const row = find(item)
        if (!row || !sel.canPick(row)) return
        selecting.value = true
        sel.pick(row, !has(row))
      },
      extend(items: HTMLElement[]) {
        const rows = items.map(find).filter((row): row is T => !!row && sel.canPick(row))
        const from = rows[0]
        if (!from) return
        selecting.value = true
        if (run?.from !== from.id) run = { from: from.id, added: new Map() }
        const now = new Set(rows.map(row => row.id))
        for (const [id, row] of run.added) {
          if (now.has(id)) continue
          run.added.delete(id)
          sel.pick(row, false)
        }
        for (const row of rows) {
          if (has(row)) continue
          run.added.set(row.id, row)
          sel.pick(row, true)
        }
      },
    }
  }

  return { selecting, shift, toggleSelecting, onRow, onRowKey, press, unpress, listKeys }
}
