import { computed, shallowRef, type Ref, type ShallowRef } from 'vue'

import { readStoredChoice, writeStoredChoice } from '../runtime/storedChoice'

/** How times are written: the browser locale's way, `15:05` or `3:05 PM`. */
export type TimeFormat = 'auto' | '24h' | '12h'

/**
 * How dates are written: the browser locale's way (`Oct 24, 2026` in
 * en-US), `24 Oct 2026` (English month names), `24.10.2026` or
 * `2026-10-24`.
 */
export type DateFormat = 'auto' | 'named' | 'dotted' | 'iso'

export interface DateTimeFormatPreference {
  readonly time: TimeFormat
  readonly date: DateFormat
}

export const TIME_FORMATS: readonly TimeFormat[] = ['auto', '24h', '12h']
export const DATE_FORMATS: readonly DateFormat[] = ['auto', 'named', 'dotted', 'iso']

/** The localStorage keys the preference lives under (one per origin). */
export const TIME_FORMAT_STORAGE_KEY = 'inator.timeFormat'
export const DATE_FORMAT_STORAGE_KEY = 'inator.dateFormat'

export interface DateTimeFormatRefs {
  /** The time format every kit formatter uses; setting it stores it. */
  readonly time: Ref<TimeFormat>
  /** The date format every kit formatter uses; setting it stores it. */
  readonly date: Ref<DateFormat>
}

// One preference for the whole page, read from storage on first use (not at
// import, so the module has no side effect and a server or node test without
// storage gets Auto).
let shared: { time: ShallowRef<TimeFormat>, date: ShallowRef<DateFormat> } | null = null

function load() {
  if (shared) return shared
  shared = {
    time: shallowRef(readStoredChoice(TIME_FORMAT_STORAGE_KEY, TIME_FORMATS, 'auto')),
    date: shallowRef(readStoredChoice(DATE_FORMAT_STORAGE_KEY, DATE_FORMATS, 'auto')),
  }
  // Another tab of the same application changed it: this page follows.
  globalThis.addEventListener?.('storage', (event: StorageEvent) => {
    if (!shared) return
    if (event.key === TIME_FORMAT_STORAGE_KEY || event.key === null) {
      shared.time.value = readStoredChoice(TIME_FORMAT_STORAGE_KEY, TIME_FORMATS, 'auto')
    }
    if (event.key === DATE_FORMAT_STORAGE_KEY || event.key === null) {
      shared.date.value = readStoredChoice(DATE_FORMAT_STORAGE_KEY, DATE_FORMATS, 'auto')
    }
  })
  return shared
}

function stored<T extends string>(source: ShallowRef<T>, key: string): Ref<T> {
  return computed({
    get: () => source.value,
    set(next) {
      if (Object.is(next, source.value)) return
      source.value = next
      writeStoredChoice(key, next)
    },
  })
}

/**
 * The page's date and time format preference, the one the kit's formatters
 * (`formatDate`, `formatTime`, `formatDateTime`) and every kit component that
 * shows a date use. It is stored in localStorage, so it holds per browser and
 * per application (origin). Setting either ref stores it and re-renders every
 * date on the page that was formatted from it.
 *
 *   const { time } = useDateTimeFormat()
 *   time.value = '24h'
 */
export function useDateTimeFormat(): DateTimeFormatRefs {
  const state = load()
  return {
    time: stored(state.time, TIME_FORMAT_STORAGE_KEY),
    date: stored(state.date, DATE_FORMAT_STORAGE_KEY),
  }
}

/**
 * The current preference. Read inside a render or `computed`, it makes that
 * render follow later changes.
 */
export function dateTimeFormatPreference(): DateTimeFormatPreference {
  const state = load()
  return { time: state.time.value, date: state.date.value }
}
