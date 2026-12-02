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
  /**
   * Something there that wants attention (a view switch's "Upcoming 3": what
   * is overdue): after the label in the Filters button's count badge, a
   * small pill in the theme's colour (`--color-brand`) with its figure in
   * `--color-brand-fg`, there whichever segment is chosen;
   * part of the radio's name, as `badgeLabel` says it. `0`, `''` or none
   * draws nothing.
   */
  badge?: number | string
  /**
   * What the badge means, as the radio's name says it after the label
   * ("Upcoming, 3 overdue"), so it is not heard as a `count`. The badge's
   * figure by default.
   */
  badgeLabel?: string
  disabled?: boolean
}
