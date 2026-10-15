import type { SegmentedPickerValue } from './segmentedPicker'

export interface SelectChipOption<T extends SegmentedPickerValue = SegmentedPickerValue> {
  value: T
  /** On the chip (and in a dashboard header's segmented picker). */
  label: string
  /** The option's row in the menu, when it needs more words than the chip ("Last 7 days" for "7d"). */
  menuLabel?: string
  disabled?: boolean
}
