import { ApiError } from './error'
import {
  apiErrorCode,
  isAuthenticationFailure,
  requestFailureMessage,
  type RequestFailureMessageOptions,
} from './errors'
import { originRefusal, originRefusalMessage } from './origin-refusal'

export interface AuthFormErrorOptions extends RequestFailureMessageOptions {
  /** Text when a failure has nothing better to show. */
  fallback?: string
}

/**
 * Seconds from a 429's `Retry-After` header (delta-seconds or an HTTP date),
 * or `null` without a usable one.
 */
export function retryAfterSeconds(error: unknown, now = Date.now()): number | null {
  if (!(error instanceof ApiError)) return null
  const header = error.response?.headers?.get('Retry-After')?.trim()
  if (!header) return null
  if (/^\d+$/.test(header)) return Number(header)
  const at = Date.parse(header)
  return Number.isNaN(at) ? null : Math.max(0, Math.ceil((at - now) / 1000))
}

function tooManyAttempts(error: unknown): string {
  const seconds = retryAfterSeconds(error)
  if (seconds === null || seconds <= 0) return 'Too many attempts. Try again later.'
  if (seconds < 90) return `Too many attempts. Try again in ${seconds} ${seconds === 1 ? 'second' : 'seconds'}.`
  const minutes = Math.ceil(seconds / 60)
  return `Too many attempts. Try again in ${minutes} minutes.`
}

/**
 * The `error` prop of `SignInForm` for a failed sign-in: `'wrong-password'`
 * for bad credentials, a wait for a rate limit, and otherwise the message
 * `requestFailureMessage` gives. Reads the codes inator-backend-kit ≥ 0.23
 * sends (`invalid_credentials`, `login_rate_limited`); an older backend's
 * plain 401 still counts as bad credentials. A page open at an address the
 * server refuses (`origin_not_allowed`, backend-kit ≥ 2.31) names the app's
 * address.
 */
export function signInError(error: unknown, options: AuthFormErrorOptions = {}): string {
  const { fallback = 'Sign-in failed.', ...messages } = options
  const refusal = originRefusal(error)
  if (refusal) return originRefusalMessage(refusal)
  const code = apiErrorCode(error)
  if (code === 'invalid_credentials') return 'wrong-password'
  if (code === 'login_rate_limited') return tooManyAttempts(error)
  if (code === undefined && isAuthenticationFailure(error)) return 'wrong-password'
  return requestFailureMessage(error, fallback, messages)
}

// What inator-backend-kit before 0.23 answered, without a code.
const LEGACY_REGISTRATION_DETAILS: Record<string, string> = {
  'Username already taken': 'username-taken',
  'Username or email already registered': 'username-taken',
  'Invalid or unavailable invite code': 'bad-invite',
}

/**
 * The `error` prop of `SignUpForm` for a failed registration: a field code
 * (`'bad-invite'`, `'username-taken'`, `'weak-password'`) where the backend
 * names the field, a wait for a rate limit, and otherwise the server's own
 * message (a username of the wrong shape says what shape) or what
 * `requestFailureMessage` gives. Reads inator-backend-kit ≥ 0.23 codes; an
 * older backend's three fixed texts map the same way, and any other text is
 * shown as it is instead of being guessed at by its words.
 */
export function registrationError(error: unknown, options: AuthFormErrorOptions = {}): string {
  const { fallback = 'Registration failed.', ...messages } = options
  const refusal = originRefusal(error)
  if (refusal) return originRefusalMessage(refusal)
  switch (apiErrorCode(error)) {
    case 'username_taken':
    case 'username_or_email_taken':
      return 'username-taken'
    case 'invite_code_invalid':
    case 'bootstrap_code_invalid':
      return 'bad-invite'
    case 'password_policy_violation':
      return 'weak-password'
    case 'invite_failures_exhausted':
    case 'registration_rate_limited':
      return tooManyAttempts(error)
    case undefined:
      if (error instanceof ApiError && error.status < 500) {
        const legacy = LEGACY_REGISTRATION_DETAILS[error.detail]
        if (legacy) return legacy
      }
      break
  }
  return requestFailureMessage(error, fallback, messages)
}
