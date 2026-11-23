/** How close to the screen's left edge a back swipe must start. */
export const EDGE_SWIPE_START_PX = 24
/** How far right it must travel before releasing it goes back. */
export const EDGE_SWIPE_BACK_PX = 64

/**
 * Whether the page runs as an iOS home screen web app (`navigator.standalone`,
 * iOS's alone): iOS gives one no edge swipe of its own, a Safari tab has the
 * browser's. Not `display-mode: standalone`, which an Android or desktop
 * installed app matches too: Android's back gesture is on that same edge.
 */
export function runsStandalone(): boolean {
  if (typeof window === 'undefined') return false
  return (window.navigator as Navigator & { standalone?: boolean }).standalone === true
}

export type EdgeSwipeBack = {
  onTouchstart: (event: TouchEvent) => void
  onTouchmove: (event: TouchEvent) => void
  onTouchend: () => void
  onTouchcancel: () => void
}

/**
 * The browser's edge swipe for an iOS home screen app: a mostly horizontal drag
 * right of at least `EDGE_SWIPE_BACK_PX` that starts within
 * `EDGE_SWIPE_START_PX` of the left edge calls `back`. Only where
 * `runsStandalone()`, so a Safari tab does not go back twice. `enabled`
 * is read when the touch starts. While it is a back swipe the page does
 * not scroll sideways under it.
 */
export function useEdgeSwipeBack(enabled: () => boolean, back: () => void): EdgeSwipeBack {
  let startX: number | null = null
  let startY = 0
  let deltaX = 0
  let deltaY = 0

  function reset() {
    startX = null
    deltaX = 0
    deltaY = 0
  }

  return {
    onTouchstart(event) {
      reset()
      const touch = event.touches[0]
      if (event.touches.length !== 1 || !touch || touch.clientX > EDGE_SWIPE_START_PX) return
      if (!enabled() || !runsStandalone()) return
      startX = touch.clientX
      startY = touch.clientY
    },
    onTouchmove(event) {
      const touch = event.touches[0]
      if (startX === null || !touch) return
      deltaX = touch.clientX - startX
      deltaY = touch.clientY - startY
      if (deltaX > 8 && deltaX > Math.abs(deltaY) && event.cancelable) event.preventDefault()
    },
    onTouchend() {
      const goes = startX !== null && deltaX >= EDGE_SWIPE_BACK_PX && deltaX > Math.abs(deltaY) * 1.5
      reset()
      if (goes && enabled()) back()
    },
    onTouchcancel: reset,
  }
}
