/** A column a `ColumnPicker` can show. */
export interface ColumnPickerOption {
  key: string
  label: string
  /** The heading it is listed under among the columns to add ("Server"); none for the first, unnamed group. */
  group?: string
  /** Always shown: it can move but not be removed (a list's Name). */
  locked?: boolean
  /** A short mark beside its name, as shown and to add ("auto": the application put it there). */
  badge?: string
  /** A line under its name, as shown and to add ("Hidden: all Owned"), also read with it. */
  note?: string
}

/** A group of the columns still to add, in the order the options name them. */
export interface ColumnPickerGroup {
  name: string
  options: ColumnPickerOption[]
}

function folded(text: string): string {
  return text.normalize('NFKD').replace(/\p{M}/gu, '').toLocaleLowerCase()
}

/**
 * The options not in `shown` whose label or group has every word of
 * `search` (any case, accents ignored), grouped by `group` in the order the
 * options first name each group; options without a group come first.
 */
export function addableGroups(
  options: readonly ColumnPickerOption[],
  shown: readonly string[],
  search: string,
): ColumnPickerGroup[] {
  const words = folded(search).split(/\s+/).filter(Boolean)
  const groups = new Map<string, ColumnPickerOption[]>([['', []]])
  for (const option of options) {
    if (shown.includes(option.key)) continue
    const text = folded(`${option.group ?? ''} ${option.label}`)
    if (!words.every(word => text.includes(word))) continue
    const name = option.group ?? ''
    if (!groups.has(name)) groups.set(name, [])
    groups.get(name)!.push(option)
  }
  return [...groups].filter(([, items]) => items.length).map(([name, items]) => ({ name, options: items }))
}

/** `keys` with the one at `index` moved by `by` places (-1 up, 1 down), kept inside the list. */
export function movedColumn(keys: readonly string[], index: number, by: number): string[] {
  const to = Math.max(0, Math.min(keys.length - 1, index + by))
  const next = [...keys]
  const [key] = next.splice(index, 1)
  if (key !== undefined) next.splice(to, 0, key)
  return next
}
