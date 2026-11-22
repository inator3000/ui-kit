// Where focus goes back when a dialog closes. The browser gives it back to
// the element that had it before (the row's ⋮), and that is right while it
// is still there: Cancel, Escape, an action that changed the row. A
// destructive action takes the row away, sooner (it was gone when the
// dialog closed) or later (after the request): focus would fall to
// `document.body`, which on a keyboard throws the user out to the browser's
// chrome. So the opener's place is remembered as the dialog opens: its row
// and that row's index among its list's rows, its kind (its classes) and
// place among the row's controls, and the region it lives in (an outer dialog, a section). When
// the dialog has closed and focus is lost, it goes to the row that took the
// removed row's place, at the same control (the next row's ⋮); else to
// the row before it; with no rows left, to the list's search box, else the
// nearest heading still there of what held it (its card's, else the
// section's over that card: a card that goes with its last row takes its
// own heading with it); a control that stays but can no longer be focused (a
// bulk "Delete N" that went to "Delete 0") hands it to the next control
// beside it. Never to the body. A row is the kit's own (`Row`, a table's
// `tr`, a credential row) or anything marked `data-row-id`.
import { FOCUSABLE } from './useDialog'
import { focusQuietly } from '../modality'

const ROW = '[data-row-id], tr, [role="row"], li, .ik-row, .ik-credential-row'
const REGION = 'dialog, [role="dialog"], [role="region"], section, main'
/** What a heading is the heading of: the nearest of these around it. */
const HOLDER = 'dialog, [role="dialog"], [role="region"], [role="group"], section, article, aside, main, fieldset, .ik-card, .ik-settings-group'
const HEADING = 'h1, h2, h3, h4, h5, h6, [role="heading"]'
const SEARCH = 'input[type="search"], [role="searchbox"], .ik-search input, input:not([type]), input[type="text"]'
/** How long after a close a lost focus is still put back: a request may take a moment before the row goes. */
const WATCH_MS = 8000

interface Place {
  opener: HTMLElement
  row: HTMLElement | null
  list: HTMLElement | null
  rowKind: string
  index: number
  /** The opener's kind (its classes: a row's ⋮), and its place among its row's controls from the end. */
  kind: string
  fromEnd: number
  region: HTMLElement | null
  /** The headings of what holds the opener, nearest first: its card's, the section's over it, the dialog's. */
  headings: HTMLElement[]
}

function focusable(element: Element | null): element is HTMLElement {
  if (!(element instanceof HTMLElement) || !element.isConnected) return false
  if (element.matches(':disabled') || element.closest('[inert]')) return false
  return element.getClientRects().length > 0
}

/** Shown and able to take focus: a control, or an element with a tabindex (a row of a list). */
const takesFocus = (element: Element | null): element is HTMLElement => focusable(element) && (element.matches(FOCUSABLE) || element.hasAttribute('tabindex'))

/**
 * The headings of the elements around `opener`, nearest first: a heading
 * before it in the page whose holder (its card, section, dialog) holds the
 * opener too. A heading of a card beside it is not one of them; the
 * section's over its card is.
 */
function headingsAround(opener: HTMLElement): HTMLElement[] {
  const before = [...document.querySelectorAll<HTMLElement>(HEADING)]
    .filter(heading => heading.compareDocumentPosition(opener) & Node.DOCUMENT_POSITION_FOLLOWING)
  return before.filter(heading => heading.parentElement?.closest(HOLDER)?.contains(opener) ?? false).reverse()
}

/** The controls in `root` the user can reach, not those of a menu or popover open (or closing) over it. */
function controls(root: Element): HTMLElement[] {
  return [...root.querySelectorAll<HTMLElement>(FOCUSABLE)].filter(control => focusable(control) && !control.closest('[popover], [role="menu"], [role="listbox"]'))
}

const kindOf = (row: HTMLElement) => (row.classList[0] ? `.${CSS.escape(row.classList[0])}` : row.tagName.toLowerCase())
const rowsOf = (list: HTMLElement, kind: string) => [...list.children].filter((child): child is HTMLElement => child instanceof HTMLElement && child.matches(kind))

/** Where `opener` is, for `restoreFocus` after a dialog it opened has closed. */
export function rememberFocus(opener: Element | null): Place | null {
  if (!(opener instanceof HTMLElement) || opener === document.body) return null
  const row = opener.closest<HTMLElement>(ROW)
  const list = row?.parentElement ?? null
  const rowKind = row ? kindOf(row) : ''
  const own = row ? controls(row).filter(control => control !== row) : []
  return {
    opener,
    row,
    list,
    rowKind,
    index: row && list ? rowsOf(list, rowKind).indexOf(row) : -1,
    kind: opener.className,
    fromEnd: own.length - 1 - own.indexOf(opener),
    region: opener.parentElement?.closest<HTMLElement>(REGION) ?? null,
    headings: headingsAround(opener),
  }
}

/** The nearest heading of the opener's that is still shown (inside `within` when given), ready to take focus. */
function nearestHeading(place: Place, within?: HTMLElement): HTMLElement | null {
  const heading = place.headings.find(one => focusable(one) && (!within || within.contains(one)))
  if (!heading) return null
  if (!heading.hasAttribute('tabindex')) heading.tabIndex = -1
  return heading
}

/** Focus lost: nothing has it, or what had it is gone or switched off. */
function lost(place: Place): boolean {
  const active = document.activeElement
  if (!active || active === document.body || active === document.documentElement) return true
  return active === place.opener && !focusable(place.opener)
}

function fallback(place: Place): HTMLElement | null {
  const region = place.region?.isConnected ? place.region : null
  // The opener is still there but off (a bulk button at 0): the next control beside it, else the one before.
  if (place.opener.isConnected && !place.row) {
    const all = controls(region ?? document.body)
    const after = all.find(control => place.opener.compareDocumentPosition(control) & Node.DOCUMENT_POSITION_FOLLOWING)
    const before = all.filter(control => place.opener.compareDocumentPosition(control) & Node.DOCUMENT_POSITION_PRECEDING).at(-1)
    return after ?? before ?? null
  }
  // The row is gone: the one in its place, else the one before, at the same control.
  if (place.list?.isConnected && place.index >= 0) {
    const rows = rowsOf(place.list, place.rowKind)
    const row = rows[place.index] ?? rows[place.index - 1]
    if (row) {
      const own = controls(row).filter(control => control !== row)
      return own.find(control => control.className === place.kind) ?? own[own.length - 1 - place.fromEnd] ?? (takesFocus(row) ? row : own[0] ?? null)
    }
  }
  // The region went too (a card that is drawn only while it has rows): the
  // nearest heading still there of what held it, the section's over the card.
  if (!region) return nearestHeading(place)
  // No rows left: the list's search box, else the nearest heading in the region.
  const search = [...region.querySelectorAll<HTMLElement>(SEARCH)].find(focusable)
  if (search) return search
  const heading = nearestHeading(place, region) ?? region.querySelector<HTMLElement>('h1, h2, h3, h4')
  if (heading) {
    if (!heading.hasAttribute('tabindex')) heading.tabIndex = -1
    return heading
  }
  return controls(region)[0] ?? null
}

/**
 * After a dialog opened from `place` has closed: while focus is still lost
 * now, or gets lost in the next few seconds (the row removed after its
 * request), it is put back at the fallback. While the opener's row is still
 * there and only its control is switched off (busy with the request), focus
 * waits on the row and the watch goes on: the row then goes (the fallback
 * from its place) or the control comes back (focus back on it). Focus the
 * user moves on their own ends the watch. `quiet` (a dialog a pointer
 * opened): placed unringed, as the browser's own return is then.
 */
export function restoreFocus(place: Place | null, { quiet = false } = {}): () => void {
  if (!place || typeof MutationObserver === 'undefined') return () => {}
  let observer: MutationObserver | undefined
  let timer: ReturnType<typeof setTimeout> | undefined
  let done = false
  let interim: HTMLElement | null = null
  let moving = false
  const stop = () => {
    done = true
    observer?.disconnect()
    clearTimeout(timer)
    document.removeEventListener('focusin', moved, true)
  }
  function moved(event: FocusEvent) {
    if (!moving && event.target !== place!.opener && event.target !== interim) stop()
  }
  function focus(target: HTMLElement) {
    moving = true
    if (quiet) focusQuietly(target, { preventScroll: false })
    else target.focus({ preventScroll: false })
    moving = false
  }
  function check() {
    // Waiting on the row while its control was busy: the control is back.
    if (interim && document.activeElement === interim && focusable(place!.opener)) {
      focus(place!.opener)
      stop()
      return
    }
    if (!lost(place!)) return
    // The opener's row is still there, only its control is off: wait on the row.
    if (place!.row?.isConnected && place!.opener.isConnected && takesFocus(place!.row)) {
      interim = place!.row
      focus(interim)
      return
    }
    const target = fallback(place!)
    if (!target) return
    stop()
    focus(target)
  }
  check()
  if (!done) {
    observer = new MutationObserver(check)
    observer.observe(document.body, { childList: true, subtree: true, attributes: true, attributeFilter: ['disabled', 'inert', 'hidden'] })
    timer = setTimeout(stop, WATCH_MS)
    document.addEventListener('focusin', moved, true)
  }
  return stop
}
