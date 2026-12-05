import { computed, ref, type ComputedRef } from 'vue'

/** Where a `FloatingPanel` stands: its left top corner, in px from the left top of its surface. */
export type FloatingPanelPosition = { x: number; y: number }

/** How large a resizable `FloatingPanel` is, in px. */
export type FloatingPanelSize = { width: number; height: number }

/** How a `FloatingPanel` shows on a phone: the v2 `Modal`'s sheet, or the window as on a desktop. */
export type FloatingPanelPhone = 'sheet' | 'window'

/** The room a panel stands in: its surface's box inside the viewport, less the insets. */
export type FloatingPanelBounds = { left: number; top: number; width: number; height: number }

/** The gap a panel keeps from each edge of its surface. */
export const FLOATING_PANEL_MARGIN = 12

/**
 * The surface's box inside the viewport (the viewport without a surface),
 * less `bottom` px at its foot (a phone's tab bar over the surface).
 */
export function floatingPanelBounds(
  surface: Pick<DOMRect, 'left' | 'top' | 'right' | 'bottom'> | null,
  viewport: { width: number; height: number },
  bottom = 0,
): FloatingPanelBounds {
  const box = surface ?? { left: 0, top: 0, right: viewport.width, bottom: viewport.height }
  const left = Math.max(0, box.left)
  const top = Math.max(0, box.top)
  const right = Math.min(viewport.width, box.right)
  const foot = Math.min(viewport.height, box.bottom) - Math.max(0, bottom)
  return { left, top, width: Math.max(0, right - left), height: Math.max(0, foot - top) }
}

/**
 * Keeps a panel of `size` at `position` (viewport px) inside `bounds`,
 * `margin` from each edge; one wider or taller than the room left sticks to
 * the left or top margin.
 */
export function clampFloatingPanel(
  position: FloatingPanelPosition,
  size: FloatingPanelSize,
  bounds: FloatingPanelBounds,
  margin = FLOATING_PANEL_MARGIN,
): FloatingPanelPosition {
  const minX = bounds.left + margin
  const minY = bounds.top + margin
  const maxX = bounds.left + bounds.width - margin - size.width
  const maxY = bounds.top + bounds.height - margin - size.height
  const finite = (value: number) => (Number.isFinite(value) ? value : 0)
  return {
    x: Math.round(maxX < minX ? minX : Math.min(maxX, Math.max(minX, finite(position.x)))),
    y: Math.round(maxY < minY ? minY : Math.min(maxY, Math.max(minY, finite(position.y)))),
  }
}

const STORAGE_PREFIX = 'ik-floating-panel:'

type Remembered = { position?: FloatingPanelPosition; size?: FloatingPanelSize }

function storage(): Storage | null {
  try {
    return typeof localStorage === 'undefined' ? null : localStorage
  } catch {
    return null
  }
}

const finitePair = (value: unknown, a: string, b: string) =>
  !!value && typeof value === 'object'
  && Number.isFinite((value as Record<string, unknown>)[a]) && Number.isFinite((value as Record<string, unknown>)[b])

/** What a panel with `remember` last stood at, or nothing: unset, unreadable, or of another shape. */
export function readRememberedPanel(key: string): Remembered {
  try {
    const raw = storage()?.getItem(STORAGE_PREFIX + key)
    const value = raw ? JSON.parse(raw) as Record<string, unknown> : null
    if (!value || typeof value !== 'object') return {}
    return {
      position: finitePair(value.position, 'x', 'y') ? value.position as FloatingPanelPosition : undefined,
      size: finitePair(value.size, 'width', 'height') ? value.size as FloatingPanelSize : undefined,
    }
  } catch {
    return {}
  }
}

export function writeRememberedPanel(key: string, value: Remembered): void {
  try {
    storage()?.setItem(STORAGE_PREFIX + key, JSON.stringify(value))
  } catch {
    // A full or refused storage forgets the place; the panel still moves.
  }
}

// The open panels, back to front: the last one is in front. One order for
// every panel of the page, so a press on any brings it before the others.
const stack = ref<symbol[]>([])

/** A panel's place in the page's stack of open panels: its layer and whether it is in front. */
export function useFloatingPanelStack(): {
  open: () => void
  close: () => void
  raise: () => void
  layer: ComputedRef<number>
  front: ComputedRef<boolean>
} {
  const id = Symbol('floating-panel')
  const index = computed(() => stack.value.indexOf(id))
  return {
    open: () => { if (!stack.value.includes(id)) stack.value = [...stack.value, id] },
    close: () => { stack.value = stack.value.filter(one => one !== id) },
    raise: () => {
      if (stack.value[stack.value.length - 1] === id) return
      stack.value = [...stack.value.filter(one => one !== id), id]
    },
    layer: computed(() => Math.max(0, index.value)),
    front: computed(() => index.value >= 0 && index.value === stack.value.length - 1),
  }
}
