export type ActionMenuTrigger = 'click' | 'hover' | 'focus' | 'manual'

export type ActionMenuOption = {
  key: string | number
  label?: unknown
  icon?: () => unknown
  disabled?: boolean
  children?: ActionMenuOption[]
  [key: string]: unknown
}

export type ActionSheetRow =
  | { kind: 'action', key: string, option: ActionMenuOption }
  | { kind: 'heading', key: string, label: unknown }
  | { kind: 'divider', key: string }

/**
 * The action sheet's rows for dropdown options: actions, dividers, and a
 * group's (or submenu's) label above its actions. `type: 'render'` options
 * have no row.
 */
export function actionSheetRows(options: readonly ActionMenuOption[], path = ''): ActionSheetRow[] {
  return options.flatMap((option, index): ActionSheetRow[] => {
    const key = `${path}${String(option.key ?? index)}`
    if (option.show === false || option.type === 'render') return []
    if (option.type === 'divider') return [{ kind: 'divider', key }]
    if (option.type === 'group' || option.children?.length) {
      return [
        { kind: 'heading', key, label: option.label },
        ...actionSheetRows(option.children ?? [], `${key}/`),
      ]
    }
    return [{ kind: 'action', key, option }]
  })
}
