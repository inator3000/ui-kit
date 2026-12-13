// A page opened at an address the server does not take sign-ins from.
//
// inator-backend-kit ≥ 2.31 answers a browser-session request from a foreign
// origin with a 403 whose `detail` is `{ code: 'origin_not_allowed',
// params: { origin, expected_origin, source } }`: the origin the browser
// sent (null when it did not parse), the app's address, and whether that
// address is configured (`BROWSER_SESSION_PUBLIC_ORIGIN`) or what the server
// derived from the request (behind a reverse proxy that does not pass the
// original host and scheme). An older backend's plain «Origin not allowed»
// has no address to offer and is not recognised.
import { shallowRef, type ShallowRef } from 'vue'

import { ApiError } from './error'
import { apiErrorCode } from './errors'

export const ORIGIN_NOT_ALLOWED = 'origin_not_allowed'

export interface OriginRefusal {
  /** The origin the browser sent, as the server read it; `null` when it did not parse. */
  origin: string | null
  /** The app's address: an `http(s)://host[:port]` origin. */
  expectedOrigin: string
  /** `configured`: the app's set address; `request`: what the server took itself to be. */
  source: 'configured' | 'request'
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null && !Array.isArray(value)
}

// Only an exact http(s) origin becomes a link: no path, no credentials,
// nothing a `javascript:` URL could hide in.
function exactOrigin(value: unknown): string | null {
  if (typeof value !== 'string') return null
  try {
    const url = new URL(value)
    if (url.protocol !== 'http:' && url.protocol !== 'https:') return null
    return url.origin === value ? value : null
  } catch {
    return null
  }
}

/** The refusal in `error`, or `null` when it is not an `origin_not_allowed` 403 with an address. */
export function originRefusal(error: unknown): OriginRefusal | null {
  if (!(error instanceof ApiError) || error.status !== 403) return null
  if (apiErrorCode(error) !== ORIGIN_NOT_ALLOWED || !isRecord(error.body)) return null
  const { detail } = error.body
  const params = isRecord(detail) && isRecord(detail.params) ? detail.params : null
  if (!params) return null
  const expectedOrigin = exactOrigin(params.expected_origin)
  if (!expectedOrigin) return null
  return {
    origin: typeof params.origin === 'string' ? params.origin : null,
    expectedOrigin,
    source: params.source === 'request' ? 'request' : 'configured',
  }
}

/**
 * The refusal this page has met, for the sign-in page to explain. One per
 * page, since a page has one origin: the auth store and the sign-in form
 * report what they meet, and a sign-in that goes through clears it.
 */
export const pageOriginRefusal: ShallowRef<OriginRefusal | null> = shallowRef(null)

/** Record `error`'s refusal, if it is one, and return it. */
export function reportOriginRefusal(error: unknown): OriginRefusal | null {
  const refusal = originRefusal(error)
  if (refusal) pageOriginRefusal.value = refusal
  return refusal
}

export function clearOriginRefusal(): void {
  pageOriginRefusal.value = null
}

/** The page's own origin, or `''` where there is no `location`. */
export function currentPageOrigin(): string {
  return typeof location === 'undefined' ? '' : location.origin
}

/**
 * The same page at the app's configured address: the path, query and hash
 * are kept. `undefined` for an address the server derived from the request:
 * that is the hop behind a reverse proxy (an internal host, or http for an
 * https page), nothing a browser should open.
 */
export function originRefusalTarget(
  refusal: OriginRefusal,
  here: Pick<Location, 'pathname' | 'search' | 'hash'> | undefined =
    typeof location === 'undefined' ? undefined : location,
): string | undefined {
  if (refusal.source !== 'configured') return undefined
  if (!here) return `${refusal.expectedOrigin}/`
  return `${refusal.expectedOrigin}${here.pathname}${here.search}${here.hash}`
}

/** The words of an origin refusal; an application replaces any of them (its own language). */
export interface OriginRefusalMessages {
  /** The first, plain line. `here` is `location.origin`. */
  mismatch: (here: string, expected: string) => string
  /** The button that opens the same page at the app's address. */
  open: (expected: string) => string
  /** For an admin, when the address is the configured one. */
  configuredHint: string
  /** For an admin, when the server derived the address from the request. */
  requestHint: string
}

export const DEFAULT_ORIGIN_REFUSAL_MESSAGES: OriginRefusalMessages = {
  mismatch: (here, expected) =>
    `This page is open at ${here}, but the app’s address is ${expected}.`,
  open: expected => `Open ${expected}`,
  configuredHint:
    'To use this address instead, set BROWSER_SESSION_PUBLIC_ORIGIN in .env and restart; '
    + 'to keep both, add it to BROWSER_SESSION_ALLOWED_ORIGINS.',
  requestHint:
    'If the app is behind a reverse proxy, the proxy must pass the original host and scheme '
    + '(FORWARDED_ALLOW_IPS), or set BROWSER_SESSION_PUBLIC_ORIGIN in .env and restart.',
}

/** The plain line for `refusal`, with the default words. */
export function originRefusalMessage(
  refusal: OriginRefusal,
  here: string = currentPageOrigin(),
  mismatch: OriginRefusalMessages['mismatch'] = DEFAULT_ORIGIN_REFUSAL_MESSAGES.mismatch,
): string {
  return mismatch(here || refusal.origin || 'this address', refusal.expectedOrigin)
}
