import type { IconName } from '../icons/icons'

/** A tab of `PageTabs`: a page of a dashboard. */
export type PageTab<T extends string | number = string> = {
  id: T
  label: string
  /** Tabs of one group stand together, a divider between two groups (shared pages, then a member's own). */
  group?: string
  /** A glyph before the label (a member's own page: `user`). */
  icon?: IconName
}
