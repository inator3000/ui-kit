import { getCurrentScope, onScopeDispose, ref, type Ref } from 'vue'

import { formatDate } from '../../composables/dateTimeFormat'
import { dateTimeFormatPreference } from '../../composables/useDateTimeFormat'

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
 * Credential timestamps deliberately use compact copy and fall back to an
 * absolute UTC date after 30 days. Bare database timestamps are UTC, while
 * explicit offsets are preserved instead of receiving an invalid extra `Z`.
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
  // The UTC day; Auto keeps writing it as YYYY-MM-DD.
  const day = new Date(then).toISOString().slice(0, 10)
  return dateTimeFormatPreference().date === 'auto' ? day : formatDate(day)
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

export function buildInviteShareUrl(baseUrl: string, code: string): string {
  const normalized = normalizeCredentialBaseUrl(baseUrl)
  return normalized ? `${normalized}/register?invite=${encodeURIComponent(code)}` : ''
}

export interface CredentialClipboard<Key extends string> {
  copied: Ref<Key | null>
  copy: (value: string, key: Key) => Promise<boolean>
  reset: () => void
}

/** Shared copy feedback with one replaceable timer and unmount cleanup. */
export function useCredentialClipboard<Key extends string>(resetAfterMs = 2000): CredentialClipboard<Key> {
  const copied = ref<Key | null>(null) as Ref<Key | null>
  let resetTimer: ReturnType<typeof setTimeout> | null = null

  function clearTimer() {
    if (!resetTimer) return
    clearTimeout(resetTimer)
    resetTimer = null
  }

  function reset() {
    clearTimer()
    copied.value = null
  }

  async function copy(value: string, key: Key): Promise<boolean> {
    if (typeof navigator === 'undefined' || !navigator.clipboard?.writeText) {
      reset()
      return false
    }

    try {
      await navigator.clipboard.writeText(value)
    } catch {
      reset()
      return false
    }

    clearTimer()
    copied.value = key
    resetTimer = setTimeout(() => {
      copied.value = null
      resetTimer = null
    }, resetAfterMs)
    return true
  }

  if (getCurrentScope()) onScopeDispose(reset)

  return { copied, copy, reset }
}
