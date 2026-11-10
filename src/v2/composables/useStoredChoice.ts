import { customRef, type Ref } from 'vue'

import { readStoredChoice, writeStoredChoice, type StoredChoiceValue } from '../runtime/storedChoice'

/**
 * A choice that is remembered between visits. The ref starts with the stored
 * choice at once (see `readStoredChoice`), so the page's first request already
 * uses it, and every change is stored. It needs no component: a store or a
 * composable can own it.
 *
 *   const period = useStoredChoice('steaminator.dashboard.period', ['today', '7d', '30d'], '30d')
 */
export function useStoredChoice<T extends StoredChoiceValue>(
  key: string,
  choices: readonly T[],
  fallback: NoInfer<T>,
): Ref<T> {
  let value = readStoredChoice(key, choices, fallback)
  return customRef<T>((track, trigger) => ({
    get() {
      track()
      return value
    },
    set(next) {
      if (Object.is(next, value)) return
      value = next
      writeStoredChoice(key, next)
      trigger()
    },
  }))
}
