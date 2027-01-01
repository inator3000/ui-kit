/**
 * Build a PATCH from two independent, equally normalized snapshots of the
 * editable fields. Pass plain JSON values; omitted and undefined fields are
 * skipped, while null, '', false, 0 and [] can all be explicit clears.
 * Nested values are atomic: only use for fields the editor owns in full.
 * Send the record version separately for conflict detection.
 */
export function changedFields<T extends object>(initial: Partial<T>, draft: Partial<T>): Partial<T> {
  return Object.fromEntries(
    Object.entries(draft).filter(([key, value]) =>
      value !== undefined && (!Object.hasOwn(initial, key) || !sameValue(initial[key as keyof T], value)),
    ),
  ) as Partial<T>
}

function sameValue(a: unknown, b: unknown): boolean {
  if (a === b) return true
  if (!a || !b || typeof a !== 'object' || typeof b !== 'object') return false
  if (Array.isArray(a)) {
    return Array.isArray(b) && a.length === b.length && a.every((item, i) => sameValue(item, b[i]))
  }
  if (Array.isArray(b)) return false
  const entries = Object.entries(a)
  return entries.length === Object.keys(b).length
    && entries.every(([key, value]) => Object.hasOwn(b, key) && sameValue(value, (b as Record<string, unknown>)[key]))
}
