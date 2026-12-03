// A strip that scrolls sideways (PageTabs' tabs, ScrollRow's items): how a
// plain wheel moves it along, and where it scrolls to bring an item into
// view clear of its fades. Internal to the kit.

/**
 * A plain wheel turned over a strip that scrolls sideways scrolls it (a
 * mouse has no other way along); at the strip's end, or with the strip whole,
 * the page scrolls on. A sideways wheel (a trackpad), Shift or Ctrl is left
 * to the browser. Returns whether the strip took the turn.
 */
export function wheelAlong(element: HTMLElement, event: WheelEvent): boolean {
  if (event.ctrlKey || event.shiftKey || Math.abs(event.deltaX) >= Math.abs(event.deltaY)) return false
  const end = element.scrollWidth - element.clientWidth
  if (end <= 1) return false
  const delta = event.deltaMode === 2
    ? event.deltaY * element.clientWidth
    : event.deltaMode === 1 ? event.deltaY * 16 : event.deltaY
  if ((delta < 0 && element.scrollLeft <= 0) || (delta > 0 && element.scrollLeft >= end - 1)) return false
  event.preventDefault()
  element.scrollLeft += delta
  return true
}

/**
 * Where the strip `element` scrolls to so `item` stands `fade` px clear of
 * either edge (as near as the strip's ends allow): where it is when the
 * item already does, the item's start when it is wider than the room.
 */
export function revealedLeft(element: HTMLElement, item: Element, fade: number): number {
  const box = element.getBoundingClientRect()
  const at = item.getBoundingClientRect()
  const left = at.left - box.left + element.scrollLeft
  const right = left + at.width
  const view = element.clientWidth
  let to = element.scrollLeft
  if (left - fade < to) to = left - fade
  else if (right + fade > to + view) to = Math.min(left - fade, right + fade - view)
  return Math.max(0, Math.min(to, element.scrollWidth - view))
}
