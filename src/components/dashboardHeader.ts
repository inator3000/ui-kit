import { formatDate } from '../composables/dateTimeFormat'

export function dashboardGreeting(input: Date | number = Date.now()): string {
  const date = input instanceof Date ? input : new Date(input)
  const hour = date.getHours()
  if (hour < 5) return 'Late night'
  if (hour < 12) return 'Good morning'
  if (hour < 18) return 'Good afternoon'
  if (hour < 22) return 'Good evening'
  return 'Late night'
}

export function dashboardIsoWeek(input: Date | number = Date.now()): number {
  const local = input instanceof Date ? input : new Date(input)
  const date = new Date(Date.UTC(local.getFullYear(), local.getMonth(), local.getDate()))
  const weekday = date.getUTCDay() || 7
  date.setUTCDate(date.getUTCDate() + 4 - weekday)
  const yearStart = new Date(Date.UTC(date.getUTCFullYear(), 0, 1))
  return Math.ceil((((date.getTime() - yearStart.getTime()) / 86_400_000) + 1) / 7)
}

export function dashboardDateLabel(
  input: Date | number = Date.now(),
  locale = 'en-US',
): string {
  const date = input instanceof Date ? input : new Date(input)
  // "Sat, October 24, 2026" in Auto, else the page's date format.
  const calendarDate = formatDate(date, { locale, weekday: true, autoStyle: 'long' })
  // The date's last word, the dot, "week" and its number break as one: a
  // narrow header wraps inside the date, never leaving "47" alone on a line.
  return `${calendarDate}\u00a0·\u00a0week\u00a0${dashboardIsoWeek(date)}`
}
