import { ref, type Ref } from 'vue'

/** How far a downward drag must travel before releasing it closes the sheet. */
export const SWIPE_CLOSE_THRESHOLD_PX = 72

export type SwipeToClose = {
  /** Downward distance of the drag in progress (0 when idle); the sheet follows it. */
  offset: Ref<number>
  /** True while a finger or the primary mouse button drags the handle. */
  dragging: Ref<boolean>
  /** Bind on the drag handle (the sheet's header). */
  handlers: {
    onPointerdown: (event: PointerEvent) => void
    onPointermove: (event: PointerEvent) => void
    onPointerup: (event: PointerEvent) => void
    onPointercancel: () => void
    onTouchstart: (event: TouchEvent) => void
    onTouchmove: (event: TouchEvent) => void
    onTouchend: () => void
    onTouchcancel: () => void
  }
  reset: () => void
}

/**
 * Swipe-down-to-close for a bottom sheet: a mostly vertical downward drag of
 * at least `SWIPE_CLOSE_THRESHOLD_PX` on the handle calls `close`. `enabled`
 * is read when a drag starts, so a busy sheet ignores the gesture.
 */
export function useSwipeToClose(enabled: () => boolean, close: () => void): SwipeToClose {
  let startX: number | null = null
  let startY: number | null = null
  let currentX: number | null = null
  let currentY: number | null = null
  let activePointerId: number | null = null
  const offset = ref(0)
  const dragging = ref(false)

  function start(clientX: number, clientY: number) {
    if (!enabled()) return
    startX = clientX
    startY = clientY
    currentX = clientX
    currentY = clientY
    dragging.value = true
  }

  function move(clientX: number, clientY: number) {
    if (startY === null) return
    currentX = clientX
    currentY = clientY
    offset.value = Math.max(0, clientY - startY)
  }

  function reset() {
    startX = null
    startY = null
    currentX = null
    currentY = null
    activePointerId = null
    offset.value = 0
    dragging.value = false
  }

  function finish() {
    if (startX === null || startY === null || currentX === null || currentY === null) {
      reset()
      return
    }
    const deltaX = currentX - startX
    const deltaY = currentY - startY
    const closes = deltaY >= SWIPE_CLOSE_THRESHOLD_PX && deltaY > Math.abs(deltaX) && enabled()
    // A closing sheet leaves from where the finger let go: the offset stays
    // for its leave transition; the next drag or reset() clears it.
    const keepOffset = closes ? offset.value : 0
    reset()
    offset.value = keepOffset
    if (closes) close()
  }

  return {
    offset,
    dragging,
    reset,
    handlers: {
      onPointerdown(event) {
        if (!event.isPrimary || (event.pointerType === 'mouse' && event.button !== 0)) return
        activePointerId = event.pointerId
        start(event.clientX, event.clientY)
      },
      onPointermove(event) {
        if (event.pointerId !== activePointerId) return
        move(event.clientX, event.clientY)
      },
      onPointerup(event) {
        if (event.pointerId !== activePointerId) return
        move(event.clientX, event.clientY)
        finish()
      },
      onPointercancel: reset,
      // Pointer events also produce touch events; the active pointer path
      // owns that gesture so it closes once.
      onTouchstart(event) {
        if (activePointerId !== null) return
        const touch = event.touches[0]
        if (touch) start(touch.clientX, touch.clientY)
      },
      onTouchmove(event) {
        // While the sheet follows the finger the page under it does not
        // scroll, overscroll or pull to refresh (bind it without `.passive`).
        if (dragging.value && event.cancelable) event.preventDefault()
        if (activePointerId !== null) return
        const touch = event.touches[0]
        if (touch) move(touch.clientX, touch.clientY)
      },
      onTouchend() {
        if (activePointerId === null) finish()
      },
      onTouchcancel: reset,
    },
  }
}
