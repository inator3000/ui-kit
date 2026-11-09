// The words of a credential row: when a token was last used, when an invite
// expires, the share link an invite is sent as. The root's `credentialUtils`
// writes a day older than 30 days in the page's date-format preference
// (`useDateTimeFormat`, a root composable); v2 writes it as the ISO day,
// the preference's own default, as the v2 `DashboardHeader` does.
export type CredentialTimeMode = 'past' | 'future'

function parseCredentialTimestamp(value: string): number {
  const trimmed = value.trim()
  if (!trimmed) return Number.NaN

  if (/^\d{4}-\d{2}-\d{2}$/.test(trimmed)) {
    return Date.parse(`${trimmed}T00:00:00Z`)
  }

  const normalized = trimmed.replace(' ', 'T')
  const hasExplicitZone = /(?:Z|[+-]\d{2}:?\d{2})$/i.test(normalized)
  return Date.parse(hasExplicitZone ? normalized : `${normalized}Z`)
}

/**
 * Compact copy for a credential timestamp ("just now", "3h ago", "in 7d"),
 * the UTC day past 30 days. A bare database timestamp is UTC; an explicit
 * offset is kept.
 */
export function formatCredentialTime(
  value: string | null | undefined,
  mode: CredentialTimeMode = 'past',
  now = Date.now(),
): string {
  if (!value) return 'never'

  const then = parseCredentialTimestamp(value)
  if (!Number.isFinite(then)) return '—'

  const signedSeconds = mode === 'future' ? (then - now) / 1000 : (now - then) / 1000
  const absoluteSeconds = Math.abs(signedSeconds)

  if (mode === 'future') {
    if (signedSeconds < -60) return 'expired'
    if (absoluteSeconds < 60) return 'soon'
  } else {
    if (absoluteSeconds < 60) return 'just now'
    if (signedSeconds < 0) return formatFutureDistance(absoluteSeconds)
  }

  if (absoluteSeconds < 3600) {
    return `${mode === 'future' ? 'in ' : ''}${Math.round(absoluteSeconds / 60)}m${mode === 'past' ? ' ago' : ''}`
  }
  if (absoluteSeconds < 86400) {
    return `${mode === 'future' ? 'in ' : ''}${Math.round(absoluteSeconds / 3600)}h${mode === 'past' ? ' ago' : ''}`
  }
  if (absoluteSeconds < 86400 * 30) {
    return `${mode === 'future' ? 'in ' : ''}${Math.round(absoluteSeconds / 86400)}d${mode === 'past' ? ' ago' : ''}`
  }
  return new Date(then).toISOString().slice(0, 10)
}

function formatFutureDistance(seconds: number): string {
  if (seconds < 3600) return `in ${Math.round(seconds / 60)}m`
  if (seconds < 86400) return `in ${Math.round(seconds / 3600)}h`
  if (seconds < 86400 * 30) return `in ${Math.round(seconds / 86400)}d`
  return `in ${Math.round(seconds / (86400 * 30))}mo`
}

export function normalizeCredentialBaseUrl(value: string | null | undefined): string {
  return value?.trim().replace(/\/+$/, '') ?? ''
}

/** The sign-up link an invite is shared as: `<base>/register?invite=<code>`; '' without a base. */
export function buildInviteShareUrl(baseUrl: string, code: string): string {
  const normalized = normalizeCredentialBaseUrl(baseUrl)
  return normalized ? `${normalized}/register?invite=${encodeURIComponent(code)}` : ''
}

/** A short line for the invite dialog's subtitle: "7d" → "7 days", "1y" → "1 year". */
export function humanExpiry(value: string): string {
  if (value.endsWith('d')) {
    const days = Number.parseInt(value, 10)
    return days === 1 ? '1 day' : `${days} days`
  }
  if (value.endsWith('y')) return value.replace('y', ' year')
  return value
}
