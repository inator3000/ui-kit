import { focusQuietly } from '../modality'
import type { DataTableColumn } from './dataTable'

// The widths of a `DataTable`'s `resizable` columns: worked out from what the
// rows need and what the other columns leave of the box, or set by hand on
// the header's edge. The table's component calls in as things change; the
// widths go straight onto the table's element as custom properties, so a drag
// moves the column without drawing every row again.
//
// What each column needs is measured once, as the table opens, and again only
// when it starts over (other columns, a sort or a search with other rows, a
// window of another width). With room to spare a next page added below is not
// measured into it, nor is the scrollbar it brings: the columns stay where
// they are while the reader scrolls. With none, a column narrower than the 18rem
// it may have still grows to that for longer content, as it always did.

/** The least a column can be made, in rem (its `minWidth`, when larger). */
const LEAST_REM = 8
/** What a column too long for its table gets by itself, as the first held column always did: rem, and the window's share. */
const BASE_REM = 18
const BASE_SHARE = 0.55
/** What a widened column leaves the ones that scroll: this share of the box, and at least so many rem. */
const LEFT_SHARE = 0.25
const LEFT_REM = 6
/** An arrow's step on the edge, and with Shift, in px. */
const STEP = 16
const BIG_STEP = 64
/** A press that moves less than this is no drag. */
const SLOP = 3
/** Two presses within this many ms are a double click, a finger's too. */
const DOUBLE = 400

export interface ColumnWidthsTable {
  region: () => HTMLElement | null
  table: () => HTMLElement | null
  columns: () => readonly DataTableColumn[]
  /** How many columns stand before the record's own (check, disclosure). */
  leading: () => number
  /** How many leading columns are held as the table scrolls sideways. */
  held: () => number
  pinShare: () => number
  widths: () => Readonly<Record<string, number>>
  change: (widths: Record<string, number>) => void
  /** The width as a screen reader says it. */
  say: (px: number) => string
}

/** Can a column of these be widened? Only with another one beside it to give or take the room. */
export function sizedColumns(columns: readonly DataTableColumn[]): boolean[] {
  const any = columns.some(column => !column.resizable)
  return columns.map(column => any && !!column.resizable)
}

/** A CSS length in px or rem as px; anything else is not known here. */
function lengthOf(length: string | undefined, rem: number): number {
  const [, amount, unit] = /^\s*([\d.]+)(px|rem)\s*$/.exec(length ?? '') ?? []
  return amount ? Number(amount) * (unit === 'rem' ? rem : 1) : 0
}

interface Drag {
  key: string
  pointer: number
  x: number
  width: number
  moved: boolean
  handle: HTMLElement
}

export function createColumnWidths(host: ColumnWidthsTable) {
  // What each column needs, the leading ones first; none before the table shows.
  let needs: number[] | null = null
  let windowWidth = 0
  let keys: readonly unknown[] = []
  // The width under the pointer, before it is let go.
  let live: { key: string; width: number } | null = null
  let drag: Drag | null = null
  let tap: { key: string; at: number } | null = null
  // What the edge's Escape goes back to: the widths as it took the focus.
  let before: { key: string; width: number | undefined } | null = null

  const sized = () => sizedColumns(host.columns())
  const rem = () => Number.parseFloat(getComputedStyle(document.documentElement).fontSize) || 16
  const headsOf = (table: HTMLElement) => [...table.querySelectorAll<HTMLElement>(':scope > thead > tr > th')]

  /** Every column at its content's own width, for a moment: read before anything is painted. */
  function measured(): number[] | null {
    const region = host.region()
    const table = host.table()
    if (!region?.clientWidth || !table) return null
    const { scrollLeft, scrollTop } = region
    table.classList.add('ik-data-table__table--measuring')
    const out = headsOf(table).map(head => head.getBoundingClientRect().width)
    table.classList.remove('ik-data-table__table--measuring')
    if (region.scrollLeft !== scrollLeft) region.scrollLeft = scrollLeft
    if (region.scrollTop !== scrollTop) region.scrollTop = scrollTop
    return out
  }

  /** What a column gets with no room to spare. */
  function base(at: number): number {
    const need = needs?.[at + host.leading()] ?? 0
    return Math.ceil(Math.min(need, baseCap()))
  }
  const baseCap = () => Math.min(BASE_REM * rem(), BASE_SHARE * window.innerWidth)

  /** Each resizable column's width now, and how far it can go. */
  function plan(): { at: number; key: string; width: number; least: number; most: number }[] {
    const region = host.region()
    if (!needs || !region) return []
    const box = region.clientWidth
    const columns = host.columns()
    const first = host.leading()
    const isSized = sized()
    const user = host.widths()
    const unit = rem()
    const out: ReturnType<typeof plan> = []
    const taken = needs.map((need, index) => (isSized[index - first] ? base(index - first) : need))
    columns.forEach((column, at) => {
      if (!isSized[at]) return
      const need = Math.ceil(needs?.[at + first] ?? 0)
      const rest = taken.reduce((sum, width, index) => (index === at + first ? sum : sum + width), 0)
      const heldRest = taken.reduce((sum, width, index) => (index === at + first || index >= first + host.held() ? sum : sum + width), 0)
      const spare = Math.floor(box - rest)
      const least = Math.ceil(Math.max(LEAST_REM * unit, lengthOf(column.minWidth, unit)))
      // Past the spare width the table scrolls sideways: the held columns stay, and the rest keep a part of the box.
      const room = Math.max(host.pinShare() * box, box - Math.max(LEFT_REM * unit, LEFT_SHARE * box))
      const most = Math.max(least, spare, Math.floor(room - heldRest), base(at))
      // By itself: the spare width up to what the longest content needs, and
      // never under what it had without the option while there is room, so
      // longer content on the next page finds its place ready.
      const own = Math.max(base(at), Math.min(spare, Math.max(need, Math.ceil(baseCap()))))
      const wished = live?.key === column.key ? live.width : user[column.key]
      const width = wished === undefined ? Math.max(own, lengthOf(column.minWidth, unit)) : Math.min(most, Math.max(least, Math.round(wished)))
      taken[at + first] = width
      out.push({ at, key: column.key, width, least: Math.min(least, width), most: Math.max(most, width) })
    })
    return out
  }

  function apply() {
    const table = host.table()
    if (!table) return
    const heads = headsOf(table)
    for (const { at, width, least, most } of plan()) {
      table.style.setProperty(`--ik-data-table-width-${at}`, `${width}px`)
      const handle = heads[at + host.leading()]?.querySelector('.ik-data-table__resize')
      handle?.setAttribute('aria-valuemin', String(least))
      handle?.setAttribute('aria-valuemax', String(most))
      handle?.setAttribute('aria-valuenow', String(width))
      handle?.setAttribute('aria-valuetext', host.say(width))
    }
  }

  /** The table starts over: other columns, other rows, a window of another width. */
  function start() {
    if (!sized().includes(true)) {
      needs = null
      return
    }
    needs = measured()
    windowWidth = window.innerWidth
    apply()
  }

  /**
   * A cell's own content that shortens once it is drawn (a long path folding
   * its middle) leaves more to a resizable column still short of its content.
   * Only ever less, so the two never chase each other.
   */
  function settle() {
    const first = host.leading()
    const user = host.widths()
    if (!plan().some(one => user[one.key] === undefined && one.width < (needs?.[one.at + first] ?? 0))) return
    const now = measured()
    const isSized = sized()
    if (needs && now) needs = needs.map((need, index) => (isSized[index - first] ? need : Math.min(need, now[index] ?? need)))
  }

  /** The box, or a column in it, may have changed size. */
  function resized() {
    if (!needs || window.innerWidth !== windowWidth) return start()
    if (!drag) settle()
    apply()
  }

  /** The rows as they are now: their keys, or themselves. */
  function rowsNow(next: readonly unknown[]) {
    const added = keys.length > 0 && keys.every((key, at) => next[at] === key)
    keys = next
    if (!added || !needs) {
      start()
      return
    }
    // A page added below: a column narrower than it could be without any spare
    // room grows up to that for longer content, as it always did; no other moves.
    const cap = baseCap()
    const first = host.leading()
    const short = sized().map((is, at) => is && (needs?.[at + first] ?? 0) < cap)
    if (!short.includes(true)) return
    const now = measured()
    short.forEach((is, at) => {
      const index = at + first
      if (is && needs && now) needs[index] = Math.max(needs[index] ?? 0, Math.min(cap, now[index] ?? 0))
    })
    apply()
  }

  function set(key: string, width: number | undefined) {
    const next = { ...host.widths() }
    if (next[key] === width) return apply()
    if (width === undefined) delete next[key]
    else next[key] = width
    host.change(next)
  }

  /** As wide as the longest content shown, kept whole even where the box caps it for now. */
  function fitContent(key: string) {
    const at = host.columns().findIndex(column => column.key === key)
    const need = measured()?.[at + host.leading()]
    if (need) set(key, Math.ceil(need))
  }

  const planOf = (key: string) => plan().find(one => one.key === key)

  function endDrag(keep: boolean) {
    if (!drag) return
    const { key, moved, handle, pointer, width: from } = drag
    const width = planOf(key)?.width
    drag = null
    live = null
    window.removeEventListener('keydown', onDragKey, true)
    handle.classList.remove('ik-data-table__resize--dragged')
    if (handle.hasPointerCapture(pointer)) handle.releasePointerCapture(pointer)
    if (keep && moved && width !== undefined && width !== from) set(key, width)
    else apply()
  }

  function onDragKey(event: KeyboardEvent) {
    if (event.key !== 'Escape') return
    event.preventDefault()
    event.stopImmediatePropagation()
    endDrag(false)
  }

  function onDown(event: PointerEvent, key: string) {
    event.stopPropagation()
    if (drag || !event.isPrimary || event.button !== 0) return
    const width = planOf(key)?.width
    if (width === undefined) return
    // No text selection, no focus moved by the browser; the edge takes the focus itself, unringed.
    event.preventDefault()
    const handle = event.currentTarget as HTMLElement
    handle.setPointerCapture(event.pointerId)
    focusQuietly(handle)
    drag = { key, pointer: event.pointerId, x: event.clientX, width, moved: false, handle }
    window.addEventListener('keydown', onDragKey, true)
  }

  function onMove(event: PointerEvent) {
    if (!drag || event.pointerId !== drag.pointer) return
    const by = event.clientX - drag.x
    if (!drag.moved && Math.abs(by) < SLOP) return
    if (!drag.moved) drag.handle.classList.add('ik-data-table__resize--dragged')
    drag.moved = true
    live = { key: drag.key, width: drag.width + by }
    apply()
  }

  function onUp(event: PointerEvent) {
    if (!drag || event.pointerId !== drag.pointer) return
    const { key, moved } = drag
    endDrag(true)
    if (moved) {
      tap = null
    } else if (tap?.key === key && event.timeStamp - tap.at < DOUBLE) {
      tap = null
      fitContent(key)
    } else {
      tap = { key, at: event.timeStamp }
    }
  }

  function onCancel(event: PointerEvent) {
    if (drag && event.pointerId === drag.pointer) endDrag(false)
  }

  function onFocus(key: string) {
    before = { key, width: host.widths()[key] }
  }

  function onKey(event: KeyboardEvent, key: string) {
    if (event.altKey || event.ctrlKey || event.metaKey) return
    const now = planOf(key)
    if (!now) return
    const step = event.shiftKey ? BIG_STEP : STEP
    if (event.key === 'ArrowLeft' || event.key === 'ArrowRight') {
      const next = Math.min(now.most, Math.max(now.least, now.width + (event.key === 'ArrowLeft' ? -step : step)))
      // At its limit it stays as it is, automatic or capped by the box for now.
      if (next !== now.width) set(key, next)
    }
    else if (event.key === 'Enter') fitContent(key)
    else if (event.key === 'Escape' && before?.key === key && before.width !== host.widths()[key]) set(key, before.width)
    else return
    event.preventDefault()
    event.stopPropagation()
  }

  return {
    start,
    resized,
    rowsNow,
    apply,
    /** What a held column counts for in whether the ones after it can be held: widening it lets none go. */
    holdWidth: (at: number) => (needs && sized()[at] ? base(at) : null),
    stop: () => endDrag(false),
    onDown,
    onMove,
    onUp,
    onCancel,
    onFocus,
    onKey,
  }
}
