/** A calendar day as `YYYY-MM-DD`: what date-only API parameters take. */
export type LocalDateKey = string

const DATE_KEY = /^(\d{4})-(\d{2})-(\d{2})$/

function pad(value: number, width = 2): string {
  return String(value).padStart(width, '0')
}

function toDate(value: number | Date | LocalDateKey): Date | null {
  if (typeof value === 'string') return parseLocalDate(value)
  const date = new Date(value)
  return Number.isNaN(date.getTime()) ? null : date
}

/**
 * The calendar day `value` falls on in the browser's time zone, as
 * `YYYY-MM-DD`: `FilterDateRange` timestamps and `Date.now()` in, an API's
 * date parameter out. `toISOString().slice(0, 10)` gives the UTC day instead,
 * which is yesterday or tomorrow near midnight away from UTC.
 * An invalid date gives `null`.
 */
export function localDateKey(value: number | Date = Date.now()): LocalDateKey | null {
  const date = toDate(value)
  if (!date) return null
  return `${pad(date.getFullYear(), 4)}-${pad(date.getMonth() + 1)}-${pad(date.getDate())}`
}

/**
 * Local midnight of the day `key` (`YYYY-MM-DD`) names, or `null` when it is
 * not a calendar day ("2026-02-30", "2026-1-5"). `new Date(key)` reads the
 * same text as UTC midnight, the previous evening west of UTC.
 */
export function parseLocalDate(key: string): Date | null {
  const match = DATE_KEY.exec(key)
  if (!match) return null
  const [year, month, day] = match.slice(1).map(Number)
  const date = new Date(year, month - 1, day)
  date.setFullYear(year)
  return date.getFullYear() === year && date.getMonth() === month - 1 && date.getDate() === day
    ? date
    : null
}

/** The local day `days` after (or before, when negative) the day `key` names. */
export function addLocalDays(key: LocalDateKey, days: number): LocalDateKey | null {
  const date = parseLocalDate(key)
  if (!date || !Number.isInteger(days)) return null
  date.setDate(date.getDate() + days)
  return localDateKey(date)
}

/**
 * The day `years` calendar years after (or before, when negative) the day
 * `key` names: a warranty's end from the day it was bought. 29 February
 * lands on 28 February in a year without one.
 */
export function addLocalYears(key: LocalDateKey, years: number): LocalDateKey | null {
  const date = parseLocalDate(key)
  if (!date || !Number.isInteger(years)) return null
  const year = date.getFullYear() + years
  const month = date.getMonth()
  const last = new Date(2000, 0, 1)
  last.setFullYear(year, month + 1, 0)
  const out = new Date(2000, 0, 1)
  out.setFullYear(year, month, Math.min(date.getDate(), last.getDate()))
  return localDateKey(out)
}

export interface LocalDayRange {
  /** Local midnight at the start of the first day, as an ISO instant. */
  readonly since: string
  /**
   * Local midnight at the start of the day after the last one, as an ISO
   * instant: an exclusive bound (`at < until`), so the last millisecond of the
   * last day is in the range and a day that is 23 or 25 hours long is whole.
   */
  readonly until: string
}

/**
 * The instants from the start of the local day `start` falls on to the end of
 * the local day `end` falls on, for an API that filters by `since`/`until`.
 * Takes timestamps (as `FilterDateRange` gives them), dates or `YYYY-MM-DD`
 * keys. An invalid value, or an `end` before `start`, gives `null`.
 */
export function localDayRange(
  start: number | Date | LocalDateKey,
  end: number | Date | LocalDateKey = start,
): LocalDayRange | null {
  const first = toDate(start)
  const last = toDate(end)
  if (!first || !last) return null
  const since = new Date(first.getFullYear(), first.getMonth(), first.getDate())
  const until = new Date(last.getFullYear(), last.getMonth(), last.getDate() + 1)
  if (until <= since) return null
  return { since: since.toISOString(), until: until.toISOString() }
}
