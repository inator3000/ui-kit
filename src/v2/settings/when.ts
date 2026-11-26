// The settings lists' dates: "2 d ago" in a row, the day in its details, the
// moment in a tooltip; a token's expiry and last use, the moment and how far
// it is ("in 29 days"). The day and the moment are in the page's date and
// time preference (Settings → Account → Preferences) and zone, the reader's
// one zone, which is not named (see `formatDateTime`'s `timeZoneName`).
import { formatDate, formatDateTime, formatRelative, formatShortDay } from '../datetime/format'

const DAY = 86_400_000

/** "today", "yesterday", "2 d ago", "1 mo ago", "1 y ago", "never". */
export function ago(value: string | null | undefined, now = Date.now()): string {
  if (!value) return 'never'
  const days = Math.floor((now - Date.parse(value)) / DAY)
  if (days < 1) return 'today'
  if (days < 2) return 'yesterday'
  if (days < 30) return `${days} d ago`
  if (days < 365) return `${Math.floor(days / 30)} mo ago`
  return `${Math.floor(days / 365)} y ago`
}

/** "19 Mar 2025" (Named), "19.03.2025", "2025-03-19", the locale's in Auto; "—". */
export const fullDate = (value: string | null | undefined) => formatDate(value)

/** The moment, for a tooltip; "never". */
export const exact = (value: string | null | undefined) => formatDateTime(value, { empty: 'never' })

/** "3 Oct" this year, "3 Oct 2025" before it (see `formatShortDay`); ''. */
export const shortDay = (value: string | null | undefined): string => formatShortDay(value, { empty: '' })

/** The moment, "2026-12-24 16:30" (its zone named only were it not the reader's); "never". */
const moment = (value: string | null | undefined) => formatDateTime(value, { empty: 'never', timeZoneName: true })

/** "in 29 days", "2 hours ago", "tomorrow" (see `formatRelative`); ''. */
export const relative = (value: string | null | undefined) => formatRelative(value)

/** "2026-12-24 16:30 (in 29 days)"; "never". */
export const momentAndRelative = (value: string | null | undefined) =>
  value ? `${moment(value)} (${relative(value)})` : 'never'
