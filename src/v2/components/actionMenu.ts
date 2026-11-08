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
  /** Makes the row a link to this route; `select` is still emitted. */
  to?: RouteLocationRaw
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
