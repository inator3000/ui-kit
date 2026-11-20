/** A tab of `TextTabs`: one view of a card or a section. */
export type TextTab<T extends string | number = string> = {
  value: T
  label: string
  /**
   * How many rows the tab holds ("History 2"): after the label, muted, in
   * tabular figures; part of the tab's name ("History, 2"). With the tabs'
   * `hideZero`, a 0 is not drawn (the name keeps it).
   */
  count?: number
  disabled?: boolean
}
