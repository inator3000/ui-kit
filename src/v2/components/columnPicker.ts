/** A column a `ColumnPicker` can show. */
export interface ColumnPickerOption {
  key: string
  label: string
  /** The heading it is listed under among the columns to add ("Server"); none for the first, unnamed group. */
  group?: string
  /** Always shown: it can move but not be removed (a list's Name). */
  locked?: boolean
  /**
   * Always held at the table's left edge (a list's Name, the `DataTable`'s
   * first column): listed first in the panel, before the pinned columns,
   * with no pin toggle and no move. Counts in none of `maxPinned`.
   */
  held?: boolean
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

/**
 * The shown columns as a pinning table holds them: the `held` ones first,
 * then the `pinned` ones, then the rest, each part in the order of `keys`.
 * A pinned key that is not shown is left out of `pinned`. With nothing
 * held or pinned, `keys` as they are.
 */
export function pinnedOrder(
  keys: readonly string[],
  pinned: readonly string[],
  held: readonly string[] = [],
): { keys: string[]; pinned: string[]; held: number } {
  const heldKeys = keys.filter(key => held.includes(key))
  const pinnedKeys = keys.filter(key => !held.includes(key) && pinned.includes(key))
  const rest = keys.filter(key => !held.includes(key) && !pinned.includes(key))
  return { keys: [...heldKeys, ...pinnedKeys, ...rest], pinned: pinnedKeys, held: heldKeys.length }
}

/**
 * Where a column at `index` of `ordered` (`pinnedOrder`'s keys) may go:
 * the bounds of its own part, held, pinned or the rest, which a move or a
 * drag stays inside.
 */
export function pinnedBounds(index: number, held: number, pinned: number, length: number): [number, number] {
  if (index < held) return [0, held - 1]
  if (index < held + pinned) return [held, held + pinned - 1]
  return [held + pinned, length - 1]
}

/**
 * The order and the pins after the column `key` is pinned or unpinned
 * (`pin`): a pinned one goes last among the pinned, an unpinned one first
 * among the rest. A pin past `max` changes nothing.
 */
export function togglePin(
  keys: readonly string[],
  pinned: readonly string[],
  held: readonly string[],
  key: string,
  pin: boolean,
  max: number,
): { keys: string[]; pinned: string[] } {
  const now = pinnedOrder(keys, pinned, held)
  if (held.includes(key) || !now.keys.includes(key)) return { keys: now.keys, pinned: now.pinned }
  if (pin && (now.pinned.includes(key) || now.pinned.length >= max)) return { keys: now.keys, pinned: now.pinned }
  if (!pin && !now.pinned.includes(key)) return { keys: now.keys, pinned: now.pinned }
  const nextPinned = pin ? [...now.pinned, key] : now.pinned.filter(one => one !== key)
  const others = now.keys.filter(one => one !== key)
  const at = now.held + nextPinned.length - (pin ? 1 : 0)
  others.splice(at, 0, key)
  return pinnedOrder(others, nextPinned, held)
}
