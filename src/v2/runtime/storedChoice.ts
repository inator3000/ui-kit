/** A value an application offers as one of a fixed set of choices. */
export type StoredChoiceValue = string | number

// Storage is optional: there is none on the server or in node tests, and a
// sandboxed browser (or a full quota) may expose localStorage and throw on
// every access, the property itself included. A remembered choice is a
// convenience, so each failure means "nothing remembered" and never an error.

/**
 * Reads the choice stored under `key`. The stored text counts only when it is
 * `String(choice)` of one of `choices`, and then that choice is returned, so a
 * number stored as "365" comes back as the number 365. Anything else, a
 * missing value or unavailable storage gives `fallback`.
 *
 *   const range = readStoredChoice('todo.range', [1, 30, 365], 30)
 */
export function readStoredChoice<T extends StoredChoiceValue>(
  key: string,
  choices: readonly T[],
  fallback: NoInfer<T>,
): T {
  let stored: string | null
  try {
    stored = globalThis.localStorage?.getItem(key) ?? null
  } catch {
    return fallback
  }
  if (stored === null) return fallback
  return choices.find(choice => String(choice) === stored) ?? fallback
}

/** Stores `String(value)` under `key`; skipped where storage is unavailable. */
export function writeStoredChoice(key: string, value: StoredChoiceValue): void {
  try {
    globalThis.localStorage?.setItem(key, String(value))
  } catch {
    // Denied or full storage: the choice holds for this page only.
  }
}
