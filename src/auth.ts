import { isAuthenticationFailure } from './api/errors'
import { warnDeprecated } from './deprecation'
import { keepPageForForms, type SessionReturn } from './v2/session/sessionEnded'

export interface AuthExpiryOptions {
  clearTokens: () => void
  loginPath?: string
  preserveLocation?: boolean
  /**
   * Who is signed in now, another tab having signed in. With it the redirect
   * waits while a changed form is open (`createInatorApiContext` gives it);
   * without it the page goes to sign-in at once.
   */
  whoIsBack?: () => Promise<SessionReturn>
}

export type AuthSessionLoadResult<User> =
  | { status: 'authenticated'; user: User }
  | { status: 'anonymous'; error: unknown | null }
  | { status: 'unavailable'; error: unknown }
  | { status: 'stale' }

export interface AuthSessionControllerOptions<User> {
  /** Fetch the authenticated user, normally through `/auth/me`. */
  loadUser: () => Promise<User>
  /** Whether a session probe should run; cookie mode may return true for unknown state. */
  hasCredentials: () => boolean
  /** Restore an in-memory access token before probing the current user. */
  restoreSession?: () => Promise<boolean>
  /** Clear the client-owned credential/session state. */
  clearCredentials: () => void
  /** Apply the accepted user projection to app-local state. */
  applyUser: (user: User | null) => void
  /** Override only when an application uses a non-HTTP auth contract. */
  isAuthFailure?: (error: unknown) => boolean
}

export interface AuthSessionController<User> {
  /**
   * Load the current user without treating transport/server failures as an
   * invalid session. Only an explicit auth failure clears credentials.
   */
  load: () => Promise<AuthSessionLoadResult<User>>
  /**
   * Issue and apply new credentials as one latest-wins operation, then
   * load its user projection. Superseded login/registration responses never
   * install credentials or clear a newer session.
   */
  authenticate: <Credentials>(
    issueCredentials: () => PromiseLike<Credentials>,
    applyCredentials: (credentials: Credentials) => void,
  ) => Promise<AuthSessionLoadResult<User>>
  /** Supersede pending loads without otherwise changing local state. */
  invalidate: () => void
  /** Supersede pending loads, remove credentials, and apply an anonymous user. */
  clear: () => void
}

function signInUrl(loginPath: string, preserveLocation: boolean): string {
  const { pathname, search, hash } = window.location
  return preserveLocation ? `${loginPath}?next=${encodeURIComponent(`${pathname}${search}${hash}`)}` : loginPath
}

let redirectInFlight: Promise<never> | null = null

/**
 * Return true only when credentials are absent, expired, or rejected (401).
 * A 403 is an authorization failure and must not clear a valid session.
 */
export function isAuthFailure(error: unknown): boolean {
  return isAuthenticationFailure(error)
}

/**
 * Coordinate `/auth/me` style session probes without coupling ui-kit to
 * Pinia.
 *
 * @deprecated since 0.10.0, removed in 0.11.0: no application uses it.
 * `createAuthStoreController` owns the session probe, retry and sign-in.
 */
export function createAuthSessionController<User>(
  options: AuthSessionControllerOptions<User>,
): AuthSessionController<User> {
  warnDeprecated(
    'createAuthSessionController',
    'use createAuthStoreController, which owns the session probe',
  )
  return createSessionController(options)
}

/**
 * The session probe behind `createAuthStoreController`. Network errors, timeouts, and 5xx responses preserve credentials so
 * the application can expose a retry path. A monotonically increasing request
 * generation prevents stale probes from overwriting a newer session.
 */
export function createSessionController<User>({
  loadUser,
  hasCredentials,
  restoreSession,
  clearCredentials,
  applyUser,
  isAuthFailure: authFailure = isAuthFailure,
}: AuthSessionControllerOptions<User>): AuthSessionController<User> {
  let requestGeneration = 0

  const invalidate = () => {
    requestGeneration += 1
  }

  const clear = () => {
    invalidate()
    clearCredentials()
    applyUser(null)
  }

  const load = async (): Promise<AuthSessionLoadResult<User>> => {
    const generation = ++requestGeneration
    if (!hasCredentials()) {
      applyUser(null)
      return { status: 'anonymous', error: null }
    }

    try {
      if (restoreSession && !await restoreSession()) {
        if (generation !== requestGeneration) return { status: 'stale' }
        applyUser(null)
        return { status: 'anonymous', error: null }
      }
      if (generation !== requestGeneration) return { status: 'stale' }
      const user = await loadUser()
      if (generation !== requestGeneration) return { status: 'stale' }
      applyUser(user)
      return { status: 'authenticated', user }
    } catch (error) {
      if (generation !== requestGeneration) return { status: 'stale' }
      if (authFailure(error)) {
        clearCredentials()
        applyUser(null)
        return { status: 'anonymous', error }
      }
      return { status: 'unavailable', error }
    }
  }

  const authenticate = async <Credentials>(
    issueCredentials: () => PromiseLike<Credentials>,
    applyCredentials: (credentials: Credentials) => void,
  ): Promise<AuthSessionLoadResult<User>> => {
    const generation = ++requestGeneration
    try {
      const credentials = await issueCredentials()
      if (generation !== requestGeneration) return { status: 'stale' }
      applyCredentials(credentials)
    } catch (error) {
      if (generation !== requestGeneration) return { status: 'stale' }
      throw error
    }
    return load()
  }

  return { load, authenticate, invalidate, clear }
}

/**
 * Clear the local session and perform a hard redirect after both access and
 * refresh credentials have expired. A hard redirect also resets app-local
 * Pinia state, so every inator app gets identical behavior without coupling
 * the API client to its router or auth store.
 *
 * Calls made from the login route resolve normally so public session probes
 * can handle their 401 response. Once a hard redirect starts elsewhere, all
 * callers remain pending on the same promise until navigation resets the app.
 *
 * With a changed form open (`Modal` with `dirty`, `SessionEndedNotice`) the
 * redirect waits until the form is closed, and callers get their 401.
 */
export function handleAuthExpiry({
  clearTokens,
  loginPath = '/login',
  preserveLocation = true,
  whoIsBack,
}: AuthExpiryOptions): Promise<void> {
  // A changed form is open: it says that the session ended, and the page
  // stays until it is closed. What the page knows (the workspace the form
  // saves to) stays with it. The request that found out fails as a 401.
  if (whoIsBack && !redirectInFlight && typeof window !== 'undefined' && window.location.pathname !== loginPath) {
    const kept = keepPageForForms({
      signInUrl: signInUrl(loginPath, preserveLocation),
      whoIsBack,
      leave: () => { void handleAuthExpiry({ clearTokens, loginPath, preserveLocation }) },
    })
    if (kept) return Promise.resolve()
  }

  clearTokens()

  if (redirectInFlight) return redirectInFlight

  if (typeof window === 'undefined' || window.location.pathname === loginPath) {
    return Promise.resolve()
  }

  redirectInFlight = new Promise<never>(() => {})
  try {
    window.location.replace(signInUrl(loginPath, preserveLocation))
  } catch (error) {
    redirectInFlight = null
    throw error
  }

  // Navigation is in progress. Keeping callers pending prevents a flash of
  // stale-page error toasts before the login page replaces the application.
  return redirectInFlight
}
