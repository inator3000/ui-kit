export type QueryValue = string | null | undefined | readonly (string | null)[]

export function firstQueryValue(value: unknown): string | null {
  const candidate = Array.isArray(value) ? value[0] : value
  return typeof candidate === 'string' && candidate.length > 0 ? candidate : null
}

export interface SafeNextPathOptions {
  origin?: string
  fallback?: string
}

/** Resolve an untrusted redirect query value to a same-origin relative URL. */
export function safeNextPath(
  value: unknown,
  options: SafeNextPathOptions = {},
): string {
  const fallback = options.fallback ?? '/'
  const origin = options.origin
    ?? (typeof window === 'undefined' ? null : window.location.origin)
  const next = firstQueryValue(value)
  if (!next || !origin) return fallback

  try {
    const target = new URL(next, origin)
    return target.origin === origin
      ? `${target.pathname}${target.search}${target.hash}`
      : fallback
  } catch {
    return fallback
  }
}
