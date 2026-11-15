// Bring what the user must see now into view and give it the focus: a
// failed save's notice under a long form, a field the server refused. The
// nearest edge (no jump when it is in view already), smoothly unless motion
// is reduced; the element is focused without a second scroll. An element
// that cannot take focus is given `tabindex="-1"` for it.
export function revealElement(element: HTMLElement): void {
  const reduced = typeof window !== 'undefined' && window.matchMedia?.('(prefers-reduced-motion: reduce)').matches
  element.scrollIntoView?.({ block: 'nearest', behavior: reduced ? 'auto' : 'smooth' })
  if (!element.hasAttribute('tabindex') && element.tabIndex < 0) element.setAttribute('tabindex', '-1')
  element.focus({ preventScroll: true })
}
