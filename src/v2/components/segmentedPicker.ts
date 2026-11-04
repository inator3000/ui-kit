import type { Component } from 'vue'

/** One segment of a `SegmentedPicker`. */
export type SegmentOption<T extends string | number | null = string | number | null> = {
  value: T
  label: string
  /** A colour for the dot before the label (a status). */
  tone?: string
  /** An icon component before the label, in the dot's place. */
  icon?: Component
  /** `false` hides the dot a `tone` would draw. */
  indicator?: boolean
  disabled?: boolean
}
