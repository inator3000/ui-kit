import type { Component } from 'vue'
import type { RouteLocationRaw } from 'vue-router'

/** One thing the menu can do. */
export type ActionMenuItem = {
  type?: 'item'
  key: string | number
  label: string
  /** A glyph before the label: an `<svg>` component, or a function that renders one. */
  icon?: Component
  /** `danger` colours the row red (a Delete). */
  tone?: 'neutral' | 'danger'
  disabled?: boolean
  /** Why a disabled row is off ("Only an owner can remove an owner"): under its label and its tooltip. */
  reason?: string
  /**
   * One of a choice of several (a workspace): the row is a `menuitemradio`,
   * `aria-checked` this, and the one checked has a check at its end in the
   * brand colour. Not on a link or a row with `children`.
   */
  checked?: boolean
  /** Short text at the row's end (`2`), in the monospace and the brand colour, as a nav entry's badge. */
  badge?: string
  /** Makes the row a link to this route; `select` is still emitted. Not on a row with `children`. */
  to?: RouteLocationRaw
  /**
   * A submenu: choosing the row shows these in the same panel, under a Back
   * row, instead of choosing it ("Mark as…" → Wanted, Gone). The row itself
   * emits nothing; a child chosen emits `select` with its own key.
   */
  children?: ActionMenuOption[]
  /** Called when the row is chosen, after `select` is emitted. */
  onSelect?: (item: ActionMenuItem) => void
}

/** A line between two runs of rows. */
export type ActionMenuDivider = {
  type: 'divider'
  key: string | number
}

/** A heading over its rows. */
export type ActionMenuGroup = {
  type: 'group'
  key: string | number
  label: string
  children: ActionMenuItem[]
}

export type ActionMenuOption = ActionMenuItem | ActionMenuDivider | ActionMenuGroup

export type ActionMenuRow =
  | { kind: 'item'; key: string; item: ActionMenuItem }
  | { kind: 'heading'; key: string; label: string }
  | { kind: 'divider'; key: string }
  | { kind: 'back'; key: string; label: string }

/**
 * The menu's rows in order: an item, a heading with its group's items under
 * it, a line. Keys are made unique by their path, so two groups may hold an
 * item with the same key.
 */
export function actionMenuRows(options: readonly ActionMenuOption[], path = ''): ActionMenuRow[] {
  return options.flatMap((option): ActionMenuRow[] => {
    const key = `${path}${String(option.key)}`
    if (option.type === 'divider') return [{ kind: 'divider', key }]
    if (option.type === 'group') {
      return [
        { kind: 'heading', key, label: option.label },
        ...actionMenuRows(option.children, `${key}/`),
      ]
    }
    return [{ kind: 'item', key, item: option }]
  })
}

/** Whether choosing the item opens its submenu rather than choosing it. */
export const hasSubmenu = (item: ActionMenuItem) => Boolean(item.children?.length)

/** The level of a menu the user has gone into: its rows and the row keys that lead there. */
export interface ActionMenuLevel {
  rows: ActionMenuRow[]
  /** The submenu shown, or null at the top. */
  parent: ActionMenuItem | null
  /** The row keys gone through, the ones that still lead to a submenu. */
  trail: string[]
}

/**
 * The rows shown after going into the submenus `trail` names (row keys, from
 * the top): a Back row and a line over the last one's children, or the top
 * level. A key that no longer leads to a submenu (the options changed, the
 * row went or was disabled) ends the walk there, so the menu shows the
 * deepest level that still exists.
 */
export function actionMenuLevel(options: readonly ActionMenuOption[], trail: readonly string[], backLabel: string): ActionMenuLevel {
  const submenus = actionMenuSubmenus(options, trail)
  const last = submenus.at(-1)
  if (!last) return { rows: actionMenuRows(options), parent: null, trail: [] }
  return {
    rows: [
      { kind: 'back', key: `${last.key}>back`, label: backLabel },
      { kind: 'divider', key: `${last.key}>back-line` },
      ...last.rows,
    ],
    parent: last.parent,
    trail: submenus.map(submenu => submenu.key),
  }
}

/** A submenu gone into: the row that leads there and the rows it holds. */
export interface ActionMenuSubmenu {
  /** The row key of the item that holds it. */
  key: string
  parent: ActionMenuItem
  rows: ActionMenuRow[]
}

/**
 * The submenus `trail` names (row keys, from the top), each with its own
 * rows and no Back row: the flyouts open beside the menu. A key that no
 * longer leads to a submenu (the options changed, the row went or was
 * disabled) ends the walk there.
 */
export function actionMenuSubmenus(options: readonly ActionMenuOption[], trail: readonly string[]): ActionMenuSubmenu[] {
  let current: readonly ActionMenuOption[] = options
  let path = ''
  const submenus: ActionMenuSubmenu[] = []
  for (const key of trail) {
    const row = actionMenuRows(current, path).find(candidate => candidate.kind === 'item' && candidate.key === key)
    if (!row || row.kind !== 'item' || row.item.disabled || !hasSubmenu(row.item)) break
    current = row.item.children ?? []
    path = `${key}>`
    submenus.push({ key, parent: row.item, rows: actionMenuRows(current, path) })
  }
  return submenus
}

type Box = { left: number; top: number; right: number; bottom: number }

/** Where a flyout stands: its box's left and top, its height cap, and the side of the menu it opened on. */
export interface FlyoutPlacement {
  left: number
  top: number
  maxHeight: number
  side: 'right' | 'left'
}

/**
 * A flyout beside its menu: `gap` px right of the menu's panel, its first
 * row level with the row that opened it (`inset`: the panel's top padding
 * and border); on the left of the panel where the right has no room, on
 * the roomier side and slid inside when neither has; moved up to keep its
 * bottom `margin` px inside the viewport, and never taller than the
 * viewport less the margins.
 */
export function flyoutPlacement(
  row: Box,
  menu: Box,
  size: { width: number; height: number },
  viewport: { width: number; height: number },
  { gap = 4, margin = 8, inset = 7 }: { gap?: number; margin?: number; inset?: number } = {},
): FlyoutPlacement {
  const right = menu.right + gap
  const left = menu.left - gap - size.width
  const roomRight = viewport.width - margin - right
  const roomLeft = menu.left - gap - margin
  let side: FlyoutPlacement['side'] = 'right'
  let x = right
  if (size.width > roomRight) {
    if (size.width <= roomLeft || roomLeft > roomRight) {
      side = 'left'
      x = left
    }
  }
  x = Math.min(Math.max(x, margin), Math.max(margin, viewport.width - margin - size.width))
  const maxHeight = Math.max(0, viewport.height - 2 * margin)
  const height = Math.min(size.height, maxHeight)
  let y = row.top - inset
  if (y + height > viewport.height - margin) y = viewport.height - margin - height
  y = Math.max(margin, y)
  return { left: Math.round(x), top: Math.round(y), maxHeight: Math.round(maxHeight), side }
}

type Point = { x: number; y: number }

/**
 * Whether a pointer that moved from `from` to `to` is on its way into the
 * flyout `target` on `side` of the menu: `to` lies inside the triangle
 * from `from` to the flyout's two near corners (a little widened, so a
 * move along its edge counts). The menu then waits before it changes the
 * flyout for the row the pointer crosses on the way.
 */
export function headingInto(from: Point, to: Point, target: Box, side: 'right' | 'left'): boolean {
  const edge = side === 'right' ? target.left : target.right
  const a = { x: edge, y: target.top - 8 }
  const b = { x: edge, y: target.bottom + 8 }
  const cross = (p: Point, q: Point, r: Point) => (q.x - p.x) * (r.y - p.y) - (q.y - p.y) * (r.x - p.x)
  const d1 = cross(from, a, to)
  const d2 = cross(a, b, to)
  const d3 = cross(b, from, to)
  const negative = d1 < 0 || d2 < 0 || d3 < 0
  const positive = d1 > 0 || d2 > 0 || d3 > 0
  return !(negative && positive)
}
