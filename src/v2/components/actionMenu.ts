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
  let current: readonly ActionMenuOption[] = options
  let path = ''
  let parent: ActionMenuItem | null = null
  const kept: string[] = []
  for (const key of trail) {
    const row = actionMenuRows(current, path).find(candidate => candidate.kind === 'item' && candidate.key === key)
    if (!row || row.kind !== 'item' || row.item.disabled || !hasSubmenu(row.item)) break
    parent = row.item
    current = row.item.children ?? []
    path = `${key}>`
    kept.push(key)
  }
  if (!parent) return { rows: actionMenuRows(options), parent: null, trail: [] }
  return {
    rows: [
      { kind: 'back', key: `${path}back`, label: backLabel },
      { kind: 'divider', key: `${path}back-line` },
      ...actionMenuRows(current, path),
    ],
    parent,
    trail: kept,
  }
}
