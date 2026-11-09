/** One choice a `SelectChip` offers. */
export interface SelectChipOption<T extends string | number | null = string | number | null> {
  value: T
  /** On the chip, and in the list unless `menuLabel` says more. */
  label: string
  /** The option's row in the list, when it needs more words than the chip ("Recently added" for "Added"). */
  menuLabel?: string
  disabled?: boolean
}
