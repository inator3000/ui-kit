/** How FloatingPanel renders below the kit's mobile breakpoint. */
export type FloatingPanelPhone = 'sheet' | 'window'

export interface FloatingPanelPosition {
  x: number
  y: number
}

export interface FloatingPanelBounds {
  left: number
  top: number
  width: number
  height: number
}

/** The gap the window keeps from the edges of its surface. */
export const FLOATING_PANEL_MARGIN = 12

/** The part of the surface inside the viewport; the viewport without a surface. */
export function floatingPanelBounds(
  surface: Pick<DOMRect, 'left' | 'top' | 'right' | 'bottom'> | null,
  viewport: { width: number, height: number },
): FloatingPanelBounds {
  if (!surface) return { left: 0, top: 0, width: viewport.width, height: viewport.height }
  const left = Math.max(0, surface.left)
  const top = Math.max(0, surface.top)
  const right = Math.min(viewport.width, surface.right)
  const bottom = Math.min(viewport.height, surface.bottom)
  return { left, top, width: Math.max(0, right - left), height: Math.max(0, bottom - top) }
}

/**
 * Keeps a window of `size` inside `bounds`, `margin` from each edge. A window
 * wider or taller than the room left sticks to the top-left margin.
 */
export function clampFloatingPanelPosition(
  position: FloatingPanelPosition,
  size: { width: number, height: number },
  bounds: FloatingPanelBounds,
  margin = FLOATING_PANEL_MARGIN,
): FloatingPanelPosition {
  const minX = bounds.left + margin
  const minY = bounds.top + margin
  const maxX = bounds.left + bounds.width - margin - size.width
  const maxY = bounds.top + bounds.height - margin - size.height
  return {
    x: Math.round(maxX < minX ? minX : Math.min(maxX, Math.max(minX, position.x))),
    y: Math.round(maxY < minY ? minY : Math.min(maxY, Math.max(minY, position.y))),
  }
}
