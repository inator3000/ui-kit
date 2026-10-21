import { computed, ref, type Ref } from 'vue'

/** How far a photo zooms in at most. */
export const PHOTO_ZOOM_MAX = 6
const STEP = 1.4
const PAN_STEP = 40

/**
 * Zoom and pan of one photo that fits (`contain`) its frame, as
 * familyinator's scan viewer did: wheel, pinch, double-click or double-tap,
 * the buttons and + / - / 0 zoom; a drag and the arrow keys pan once zoomed.
 * The zoom stops at 6×, and a pan never moves the photo's edge inside the
 * frame: a photo narrower than the frame stays centred across it, and a
 * corner (a film's date stamp) can come no further than the frame's corner,
 * so the chrome around the frame never covers it. `natural` is the photo's
 * own size; until it is known the frame's is used.
 */
export function usePhotoZoom(frame: Ref<HTMLElement | null>, natural: () => readonly [number, number] | null = () => null) {
  const scale = ref(1)
  const x = ref(0)
  const y = ref(0)

  // The photo fits the frame (contain) and grows by the scale around the
  // frame's centre: it may move only as far as it overhangs the frame.
  function bounded() {
    const box = frame.value?.getBoundingClientRect()
    if (!box) return
    const [width, height] = natural() ?? [box.width, box.height]
    const fit = width > 0 && height > 0 ? Math.min(box.width / width, box.height / height) : 1
    const limitX = Math.max(0, (scale.value * width * fit - box.width) / 2)
    const limitY = Math.max(0, (scale.value * height * fit - box.height) / 2)
    x.value = Math.min(Math.max(x.value, -limitX), limitX)
    y.value = Math.min(Math.max(y.value, -limitY), limitY)
  }

  /** Zoom to `next`, keeping the frame point `around` (px from its centre) still. */
  function zoomTo(next: number, aroundX = 0, aroundY = 0) {
    const clamped = Math.min(Math.max(next, 1), PHOTO_ZOOM_MAX)
    const ratio = clamped / scale.value
    x.value = aroundX - (aroundX - x.value) * ratio
    y.value = aroundY - (aroundY - y.value) * ratio
    scale.value = clamped
    if (clamped === 1) {
      x.value = 0
      y.value = 0
    }
    bounded()
  }

  function reset() {
    scale.value = 1
    x.value = 0
    y.value = 0
  }

  function pan(dx: number, dy: number) {
    if (scale.value <= 1) return
    x.value += dx
    y.value += dy
    bounded()
  }

  /** A point of the page as px from the frame's centre. */
  function fromCentre(clientX: number, clientY: number) {
    const box = frame.value?.getBoundingClientRect()
    if (!box) return [0, 0] as const
    return [clientX - box.left - box.width / 2, clientY - box.top - box.height / 2] as const
  }

  const zoomed = computed(() => scale.value > 1)
  const percent = computed(() => `${Math.round(scale.value * 100)} %`)
  const style = computed(() => ({
    transform: `translate(${x.value}px, ${y.value}px) scale(${scale.value})`,
  }))

  return {
    scale,
    zoomed,
    percent,
    style,
    zoomTo,
    zoomIn: () => zoomTo(scale.value * STEP),
    zoomOut: () => zoomTo(scale.value / STEP),
    reset,
    pan,
    panStep: PAN_STEP,
    fromCentre,
    /** Double-click / double-tap: in to 2.5× at the point, or back to fit. */
    toggleAt(clientX: number, clientY: number) {
      const [ax, ay] = fromCentre(clientX, clientY)
      zoomTo(scale.value > 1.01 ? 1 : 2.5, ax, ay)
    },
    wheel(event: WheelEvent) {
      const [ax, ay] = fromCentre(event.clientX, event.clientY)
      zoomTo(scale.value * Math.exp(-event.deltaY * 0.0025), ax, ay)
    },
  }
}

export type PhotoZoom = ReturnType<typeof usePhotoZoom>
