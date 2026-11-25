/** One quick pick of `QuickChips`: its word and the value a press sets. */
export interface QuickChipOption<T extends string | number = string> {
  /** The chip's word ("Today", "+1y"). */
  label: string
  /** What a press sets the field to. */
  value: T
  /** The chip's accessible name when its word is short for it ("+1y: warranty for 1 year"); it must start with the word. */
  ariaLabel?: string
  /** The tooltip with a mouse (the date it sets, say). */
  title?: string
  disabled?: boolean
}
