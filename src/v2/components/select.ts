/** One choice of a `Select`; `group` puts it under a heading. */
export type SelectOption<T extends string | number = string | number> = {
  value: T
  label: string
  disabled?: boolean
  group?: string
}
