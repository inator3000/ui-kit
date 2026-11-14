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
  /**
   * How many rows it stands for (a list's status filter: "Active 61"):
   * after the label, muted, in tabular figures, in a width kept for the
   * picker's `countDigits`; part of the radio's name ("Active, 61").
   */
  count?: number
  disabled?: boolean
}
