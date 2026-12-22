import { sessionEnded } from '../session/sessionEnded'
import { ApiError } from './error'

export interface RequestFailureMessageOptions {
  /** Message used instead of exposing a server-side 5xx response. */
  serviceUnavailable?: string
  /** Message used when a configured request deadline expires. */
  timeout?: string
  /**
   * Message used when the request never reached the server (`isNetworkFailure`).
   * Defaults to `unreachablePrefix` when that is set and not empty, else to
   * "Couldn’t reach the service. Check the connection and try again."
   */
  unreachable?: string
  /**
   * Prefix used for other runtime errors that have a message. The browser's
   * own words for a failed request ("Failed to fetch") are never shown.
   */
  unreachablePrefix?: string
  /**
   * Message used when the user's workspace role refuses the request
   * (`isWorkspaceRoleRefusal`). Defaults to "Your role in this workspace
   * does not allow this." An application whose only such refusal is a
   * viewer's change may say that ("You can view this workspace but not
   * edit it."): backend-kit sends the same code to an editor at an
   * owner-only route, and on a read.
   */
  roleRefusal?: string
}

const DEFAULT_SERVICE_UNAVAILABLE_MESSAGE =
  'The service is temporarily unavailable. Try again in a moment.'
const DEFAULT_TIMEOUT_MESSAGE =
  'The service took too long to respond. Try again.'
const DEFAULT_UNREACHABLE_PREFIX =
  'Couldn’t reach the service.'
const DEFAULT_UNREACHABLE_MESSAGE =
  `${DEFAULT_UNREACHABLE_PREFIX} Check the connection and try again.`

const DEFAULT_ROLE_REFUSAL_MESSAGE =
  'Your role in this workspace does not allow this.'

/** What a request the user's workspace role refuses reads as. */
export const ROLE_REFUSAL_MESSAGE = DEFAULT_ROLE_REFUSAL_MESSAGE

// backend-kit's codes for a member whose role the route does not allow:
// `workspace_read_only` (any role outside the allowed ones, a viewer's
// change or an editor at an owner-only route, on a read too) and
// `workspace_role_invalid` (a role the server does not know).
const ROLE_REFUSAL_CODES = new Set(['workspace_read_only', 'workspace_role_invalid'])

const SIGNED_OUT_MESSAGE = 'You are signed out.'

/** What a request that never reached the server reads as. */
export const UNREACHABLE_MESSAGE = DEFAULT_UNREACHABLE_MESSAGE

export function hasApiStatus(error: unknown, status: number): error is ApiError {
  return error instanceof ApiError && error.status === status
}

/** A 401 means the supplied credentials are absent, expired, or rejected. */
export function isAuthenticationFailure(error: unknown): error is ApiError {
  return hasApiStatus(error, 401)
}

/** A 403 means credentials were understood but lack permission for the action. */
export function isAuthorizationFailure(error: unknown): error is ApiError {
  return hasApiStatus(error, 403)
}

export function isClientFailure(error: unknown): error is ApiError {
  return error instanceof ApiError && error.status >= 400 && error.status < 500
}

export function isServerFailure(error: unknown): error is ApiError {
  return error instanceof ApiError && error.status >= 500
}

export function isNotFoundFailure(error: unknown): error is ApiError {
  return hasApiStatus(error, 404)
}

export function isConflictFailure(error: unknown): error is ApiError {
  return hasApiStatus(error, 409)
}

function hasErrorName(error: unknown, name: string): boolean {
  return Boolean(error && typeof error === 'object' && 'name' in error && error.name === name)
}

export function isTimeoutFailure(error: unknown): boolean {
  return hasErrorName(error, 'TimeoutError')
}

export function isAbortFailure(error: unknown): boolean {
  return hasErrorName(error, 'AbortError')
}

/**
 * `fetch` rejects with a TypeError when the request never reached the server,
 * worded by the runtime: "Failed to fetch" (Chromium), "NetworkError when
 * attempting to fetch resource." (Firefox), "Load failed" (Safari), "fetch
 * failed" (Node). The constructor alone is no evidence: a bug in application
 * code raises a TypeError too, so the words are what is matched.
 */
const NETWORK_FAILURE_WORDS = /failed to fetch|load failed|networkerror|network request failed|^fetch failed$/i

export function isNetworkFailure(error: unknown): boolean {
  if (!(error instanceof TypeError)) return false
  return NETWORK_FAILURE_WORDS.test(error.message)
}

function isJsonObject(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null && !Array.isArray(value)
}

/**
 * The machine-readable code of a failed request: `detail.code` of
 * backend-kit's canonical error body, `{"detail": {"code", "message",
 * "params"}}`. Branch on this where the status is not enough, never on the
 * message, which is copy. Any other failure (a body without a code, a network
 * error, a timeout) has none.
 */
export function apiErrorCode(error: unknown): string | undefined {
  if (!(error instanceof ApiError) || !isJsonObject(error.body)) return undefined
  const { detail } = error.body
  return isJsonObject(detail) && typeof detail.code === 'string' ? detail.code : undefined
}

/**
 * The server refused the request for the user's role in the workspace: a
 * 403 with backend-kit's `workspace_read_only` or `workspace_role_invalid`.
 * The code does not say which role was needed, so neither does the kit.
 */
export function isWorkspaceRoleRefusal(error: unknown): error is ApiError {
  const code = apiErrorCode(error)
  return isAuthorizationFailure(error) && code !== undefined && ROLE_REFUSAL_CODES.has(code)
}

/** Preserve a useful API/runtime message while retaining a caller-owned fallback. */
export function errorMessage(error: unknown, fallback: string): string {
  if (error instanceof ApiError) return error.detail || fallback
  if (error instanceof Error && error.message) return error.message
  if (typeof error === 'string' && error) return error
  return fallback
}

/**
 * Return safe presentation copy for an API request failure. Expected 4xx
 * details remain visible, while 5xx, timeouts, and transport failures receive
 * stable user-facing messages; the runtime's text for a request that never
 * reached the server ("Failed to fetch") is never shown. A request the
 * user's workspace role refuses says so in plain words (`roleRefusal`).
 */
export function requestFailureMessage(
  error: unknown,
  fallback: string,
  options: RequestFailureMessageOptions = {},
): string {
  if (isServerFailure(error)) {
    return options.serviceUnavailable ?? DEFAULT_SERVICE_UNAVAILABLE_MESSAGE
  }
  if (isWorkspaceRoleRefusal(error)) return options.roleRefusal || DEFAULT_ROLE_REFUSAL_MESSAGE
  // The form that is open says the rest (`SessionEndedNotice`).
  if (sessionEnded.value && isAuthenticationFailure(error)) return SIGNED_OUT_MESSAGE
  if (error instanceof ApiError) return error.detail || fallback
  if (isTimeoutFailure(error)) return options.timeout ?? DEFAULT_TIMEOUT_MESSAGE
  if (isAbortFailure(error)) return fallback
  if (isNetworkFailure(error)) {
    return options.unreachable || options.unreachablePrefix || DEFAULT_UNREACHABLE_MESSAGE
  }
  if (error instanceof Error && error.message) {
    const prefix = options.unreachablePrefix ?? DEFAULT_UNREACHABLE_PREFIX
    return prefix ? `${prefix} ${error.message}` : error.message
  }
  return fallback
}
