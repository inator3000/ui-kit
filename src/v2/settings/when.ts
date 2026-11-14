// The settings lists' dates: "2 d ago" in a row, the day in its details, the
// moment in a tooltip.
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

/** "19 Mar 2025". */
export const fullDate = (value: string | null | undefined) => (value ? new Date(value).toLocaleDateString('en-GB', { day: 'numeric', month: 'short', year: 'numeric' }) : '—')

/** The moment, for a tooltip; "never". */
export const exact = (value: string | null | undefined) => (value ? new Date(value).toLocaleString('en-GB', { dateStyle: 'medium', timeStyle: 'short' }) : 'never')

/** "3 Oct" this year, "3 Oct 2025" before it. */
export function shortDay(value: string | null | undefined): string {
  if (!value) return ''
  const date = new Date(value)
  return date.toLocaleDateString('en-GB', { day: 'numeric', month: 'short', ...(date.getFullYear() === new Date().getFullYear() ? {} : { year: 'numeric' }) })
}
