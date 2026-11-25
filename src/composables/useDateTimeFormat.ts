// The preference moved to the clean layer (src/v2/datetime/preferences),
// where it is the signed-in account's (backend-kit's `/auth/preferences`)
// and this browser's before sign-in. The root's refs are two of its four.
import type { Ref } from 'vue'
import { useDateTimePreferences, type DateFormat, type TimeFormat } from '../v2/datetime/preferences'

export {
  DATE_FORMAT_STORAGE_KEY,
  DATE_FORMATS,
  TIME_FORMAT_STORAGE_KEY,
  TIME_FORMATS,
  dateTimeFormatPreference,
  type DateFormat,
  type DateTimeFormatPreference,
  type TimeFormat,
} from '../v2/datetime/preferences'

export interface DateTimeFormatRefs {
  /** The time format every kit formatter uses; setting it saves it. */
  readonly time: Ref<TimeFormat>
  /** The date format every kit formatter uses; setting it saves it. */
  readonly date: Ref<DateFormat>
}

/**
 * The page's date and time format preference, the one the kit's formatters
 * (`formatDate`, `formatTime`, `formatDateTime`) and every kit component that
 * shows a date use. Before sign-in it is stored in localStorage (per browser
 * and application); signed in, it is the account's. Setting either ref saves
 * it and re-renders every date on the page that was formatted from it.
 *
 *   const { time } = useDateTimeFormat()
 *   time.value = '24h'
 */
export function useDateTimeFormat(): DateTimeFormatRefs {
  const { time, date } = useDateTimePreferences()
  return { time, date }
}
