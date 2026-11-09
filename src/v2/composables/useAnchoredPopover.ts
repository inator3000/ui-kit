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
   * and `inside`: the owner closes.
   */
  onDismiss: () => void
  /** Elements a press inside which is not outside (the anchor's root). */
  inside?: () => (Node | null | undefined)[]
}

export interface AnchoredPopover {
  /** Show the popover on the top layer, place it, and follow the page until `hide`. */
  show: () => void
  hide: () => void
  /** Place it again now (its content changed). */
  place: () => void
}

/**
 * A `popover="manual"` element placed under an anchor, on the top layer:
 * `fixed` under the anchor's end (`align`), `gap` px below; above it where
 * the screen below is short and there is more room above (`data-placement`
 * says which); slid sideways to stay `margin` px inside the viewport; no
 * taller than the room it has (`max-height`). Placed again as the page
 * scrolls or the window resizes, and dismissed once the anchor has
 * scrolled out of sight (as the browser's own select closes its list) or
 * a pointer goes down outside the popover and `inside`. The owner keeps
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
    const height = element.scrollHeight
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

  function onOutside(event: PointerEvent) {
    const target = event.target as Node | null
    if (options.popover.value?.contains(target)) return
    if (options.inside?.().some(node => node?.contains(target))) return
    options.onDismiss()
  }

  function listen(on: boolean) {
    if (on === listening) return
    listening = on
    const method = on ? 'addEventListener' : 'removeEventListener'
    window[method]('scroll', place, true)
    window[method]('resize', place)
    document[method]('pointerdown', onOutside as EventListener, true)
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
