import { onBeforeUnmount, type Ref } from 'vue'

/** Which end of the popover stands on the anchor's: `end` (a menu under a ⋮), `start` (a tip under a chip). */
export type PopoverAlign = 'start' | 'end'

export interface AnchoredPopoverOptions {
  /** The element the popover hangs from (a button). */
  anchor: () => HTMLElement | null | undefined
  /** The `popover="manual"` element. */
  popover: Readonly<Ref<HTMLElement | null>>
  align?: PopoverAlign
  /** Between the anchor and the popover, px. */
  gap?: number
  /** Kept from the viewport's edges, px. */
  margin?: number
  /** The least height the popover keeps when the room is short (two rows and the padding, for a list). */
  minHeight?: number
  /**
   * The anchor scrolled out of sight, or a press landed outside the popover
   * and `inside` (a mouse's as it goes down, a finger's once it lifts as a tap):
   * the owner closes.
   */
  onDismiss: () => void
  /** Elements a press inside which is not outside (the anchor's root). */
  inside?: () => (Node | null | undefined)[]
  /**
   * Beside the anchor instead of under it, while this says so: `gap` px
   * right of its right edge, its foot level with the anchor's foot (moved
   * up or down to stay `margin` px inside), as a menu from the collapsed
   * sidebar's foot.
   */
  beside?: () => boolean
}

export interface AnchoredPopover {
  /** Show the popover on the top layer, place it, and follow the page until `hide`. */
  show: () => void
  hide: () => void
  /** Place it again now (its content changed). */
  place: () => void
}

/**
 * The element's whole height with nothing capping it: content, padding and
 * border, rounded up. Not `scrollHeight`: that leaves the border out and
 * rounds a fractional height (a heading's 11px line) to the nearest pixel,
 * so a `box-sizing: border-box` panel capped at it came out 2px short and
 * scrolled with every row in room. The panel's own scroll is kept (the cap
 * lifted for the measure would reset it).
 */
export function naturalHeight(element: HTMLElement): number {
  const capped = element.style.maxHeight
  const scrolled = element.scrollTop
  element.style.maxHeight = 'none'
  const height = element.getBoundingClientRect().height
  element.style.maxHeight = capped
  element.scrollTop = scrolled
  return Math.ceil(height)
}

/**
 * A `popover="manual"` element placed under an anchor, on the top layer:
 * `fixed` under the anchor's end (`align`), `gap` px below; above it where
 * the screen below is short and there is more room above (`data-placement`
 * says which; `beside`: right of it, its foot on the anchor's); slid
 * sideways to stay `margin` px inside the viewport; no
 * taller than the room it has (`max-height`; a panel whose rows all fit is
 * capped at its whole height, border included, so it does not scroll).
 * Placed again as the page
 * scrolls or the window resizes, and dismissed once the anchor has
 * scrolled out of sight (as the browser's own select closes its list) or
 * a pointer goes down outside the popover and `inside` (a finger or a pen:
 * once it is a tap, so a scroll begun outside keeps it). The owner keeps
 * the state and the focus; this only places and watches.
 */
export function useAnchoredPopover(options: AnchoredPopoverOptions): AnchoredPopover {
  const gap = options.gap ?? 4
  const margin = options.margin ?? 8
  const minHeight = options.minHeight ?? 0
  const align = options.align ?? 'end'
  let listening = false

  function place() {
    const anchor = options.anchor()
    const element = options.popover.value
    if (!anchor || !element) return
    const rect = anchor.getBoundingClientRect()
    if (rect.bottom < 0 || rect.top > window.innerHeight || rect.right < 0 || rect.left > window.innerWidth) {
      options.onDismiss()
      return
    }
    const width = element.offsetWidth
    const height = naturalHeight(element)
    if (options.beside?.()) {
      const capped = Math.max(minHeight, Math.min(height, window.innerHeight - 2 * margin))
      const left = Math.max(margin, Math.min(rect.right + gap, window.innerWidth - margin - width))
      const top = Math.max(margin, Math.min(rect.bottom - capped, window.innerHeight - margin - capped))
      element.style.left = `${Math.round(left)}px`
      element.style.maxHeight = `${Math.round(capped)}px`
      element.style.top = `${Math.round(top)}px`
      element.dataset.placement = 'right'
      return
    }
    let left = align === 'end' ? rect.right - width : rect.left
    if (left < margin) left = Math.min(rect.left, Math.max(margin, window.innerWidth - margin - width))
    if (left + width > window.innerWidth - margin) left = Math.max(margin, window.innerWidth - margin - width)
    const below = window.innerHeight - rect.bottom - gap - margin
    const above = rect.top - gap - margin
    const up = height > below && above > below
    const room = Math.max(minHeight, Math.min(height, up ? above : below))
    element.style.left = `${Math.round(left)}px`
    element.style.maxHeight = `${Math.round(room)}px`
    element.style.top = `${Math.round(up ? rect.top - gap - Math.min(height, room) : rect.bottom + gap)}px`
    element.dataset.placement = up ? 'top' : 'bottom'
  }

  // The page or a pane scrolled: the anchor may have moved. The popover's
  // own rows scrolling moves nothing.
  function onScroll(event: Event) {
    if (options.popover.value?.contains(event.target as Node | null)) return
    place()
  }

  const isOutside = (target: Node | null) => !options.popover.value?.contains(target) && !options.inside?.().some(node => node?.contains(target))

  // A finger (or a pen) going down outside dismisses only once it lifts as a
  // tap: a scroll of the page starts with the same pointerdown and ends in a
  // pointercancel, and the popover follows its anchor through it. On the
  // pointerup, not the tap's click: WebKit on iOS makes none for a tap on
  // what has no click handler of its own. A mouse, or a pointer of no stated
  // type, dismisses as it goes down.
  let touchedOutside = false
  function onOutside(event: PointerEvent) {
    touchedOutside = false
    if (!isOutside(event.target as Node | null)) return
    if (event.pointerType === 'touch' || event.pointerType === 'pen') {
      touchedOutside = true
      return
    }
    options.onDismiss()
  }
  function onOutsideCancel() {
    touchedOutside = false
  }
  function onOutsideUp(event: PointerEvent) {
    if (!touchedOutside) return
    touchedOutside = false
    if (isOutside(event.target as Node | null)) options.onDismiss()
  }

  function listen(on: boolean) {
    if (on === listening) return
    listening = on
    const method = on ? 'addEventListener' : 'removeEventListener'
    window[method]('scroll', onScroll, true)
    window[method]('resize', place)
    document[method]('pointerdown', onOutside as EventListener, true)
    document[method]('pointerup', onOutsideUp as EventListener, true)
    document[method]('pointercancel', onOutsideCancel, true)
    touchedOutside = false
  }

  function show() {
    const element = options.popover.value
    if (element && 'showPopover' in element && typeof element.showPopover === 'function' && !element.matches(':popover-open')) {
      try { element.showPopover() } catch { /* already shown or not attached */ }
    }
    place()
    listen(true)
  }

  function hide() {
    listen(false)
    const element = options.popover.value
    if (element && 'hidePopover' in element && typeof element.hidePopover === 'function' && element.matches(':popover-open')) {
      try { element.hidePopover() } catch { /* already hidden */ }
    }
  }

  onBeforeUnmount(() => { listen(false) })

  return { show, hide, place }
}
