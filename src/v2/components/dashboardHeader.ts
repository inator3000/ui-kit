// The words of a `DashboardHeader`: the greeting by the hour and the day's
// date with its ISO week: the locale's long date in Auto, else the page's
// date format (Settings → Account → Preferences).
import { formatDate } from '../datetime/format'
import { dateTimeFormatPreference } from '../datetime/preferences'

// The header's day is the device's (its greeting and week are, too).
function localZone(): string | undefined {
  try {
    return Intl.DateTimeFormat().resolvedOptions().timeZone || undefined
  } catch {
    return undefined
  }
}

/** "Good morning" from 5:00, "Good afternoon" from 12:00, "Good evening" from 18:00, "Late night" from 22:00. */
export function dashboardGreeting(input: Date | number = Date.now()): string {
  const date = input instanceof Date ? input : new Date(input)
  const hour = date.getHours()
  if (hour < 5) return 'Late night'
  if (hour < 12) return 'Good morning'
  if (hour < 18) return 'Good afternoon'
  if (hour < 22) return 'Good evening'
  return 'Late night'
}

/** The ISO 8601 week of the local calendar day (weeks start on Monday; week 1 holds January 4th). */
export function dashboardIsoWeek(input: Date | number = Date.now()): number {
  const local = input instanceof Date ? input : new Date(input)
  const date = new Date(Date.UTC(local.getFullYear(), local.getMonth(), local.getDate()))
  const weekday = date.getUTCDay() || 7
  date.setUTCDate(date.getUTCDate() + 4 - weekday)
  const yearStart = new Date(Date.UTC(date.getUTCFullYear(), 0, 1))
  return Math.ceil((((date.getTime() - yearStart.getTime()) / 86_400_000) + 1) / 7)
}

/**
 * "Sat, October 24, 2026 · week 43" in `en-US` with the Auto date format
 * (the weekday, the long month, the day and the year as `locale` orders
 * them); "Sat, 24.10.2026 · week 43" with Dotted, and so on.
 */
export function dashboardDateLabel(input: Date | number = Date.now(), locale = 'en-US'): string {
  const date = input instanceof Date ? input : new Date(input)
  const calendarDate = dateTimeFormatPreference().date === 'auto'
    ? new Intl.DateTimeFormat(locale, { weekday: 'short', year: 'numeric', month: 'long', day: 'numeric' }).format(date)
    : formatDate(date, { weekday: true, timeZone: localZone() })
  // The date's last word, the dot, "week" and its number break as one: a
  // narrow header wraps inside the date, never leaving "47" alone on a line.
  return `${calendarDate}\u00a0·\u00a0week\u00a0${dashboardIsoWeek(date)}`
}
