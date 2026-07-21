export type ActionMenuTrigger = 'click' | 'hover' | 'focus' | 'manual'

export type ActionMenuOption = {
  key: string | number
  label?: unknown
  icon?: () => unknown
  disabled?: boolean
  children?: ActionMenuOption[]
  [key: string]: unknown
}
