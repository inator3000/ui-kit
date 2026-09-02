import { computed, ref, type ComputedRef, type Ref } from 'vue'

import { firstQueryValue, type QueryValue } from '../runtime/navigation'
import { createLatestRequestGate } from '../runtime/requests'

export type AuthPageSessionRequest = () => PromiseLike<boolean | null>
export type AuthPageCallback = () => unknown | PromiseLike<unknown>
export type AuthPageMessageCallback = (
  message: string | null,
) => unknown | PromiseLike<unknown>
export type AuthPageErrorCallback = (
  error: unknown,
  message: string | null,
) => unknown | PromiseLike<unknown>

export type AuthPageAuthenticationResult =
  | { status: 'authenticated' }
  | { status: 'rejected'; message: string | null }
  | { status: 'failed'; error: unknown; message: string | null }
  | { status: 'stale' }

export type AuthPageRegistrationResult =
  | { status: 'authenticated' }
  | { status: 'created-unverified'; message: string | null }
  | { status: 'failed'; error: unknown; message: string | null }
  | { status: 'stale' }

export type AuthPageActionResult =
  | AuthPageAuthenticationResult
  | AuthPageRegistrationResult

export interface AuthPageFailureCallbacks {
  mapError?: (error: unknown) => string | null
  onError?: AuthPageErrorCallback
}

export interface AuthPageAuthenticationCallbacks extends AuthPageFailureCallbacks {
  onAuthenticated?: AuthPageCallback
  onRejected?: AuthPageMessageCallback
}

export interface AuthPageRegistrationCallbacks extends AuthPageFailureCallbacks {
  onAuthenticated?: AuthPageCallback
  onCreatedUnverified?: AuthPageMessageCallback
}

export interface AuthPageControllerOptions {
  /** Current app-owned session error, used for rejected login/retry results. */
  sessionError?: () => string | null
  /** Whether an existing credential can be retried from the public login page. */
  hasCredentials?: () => boolean
  /** Reactive route-query accessor. Arrays are normalized to their first string. */
  inviteQuery?: () => QueryValue
  initialError?: string | null
}

export interface AuthPageController {
  loading: Ref<boolean>
  error: Ref<string | null>
  initialInvite: ComputedRef<string>
  savedSessionRetryAvailable: ComputedRef<boolean>
  authenticate: (
    request: AuthPageSessionRequest,
    callbacks?: AuthPageAuthenticationCallbacks,
  ) => Promise<AuthPageAuthenticationResult>
  retrySavedSession: (
    request: AuthPageSessionRequest,
    callbacks?: AuthPageAuthenticationCallbacks,
  ) => Promise<AuthPageAuthenticationResult>
  register: (
    request: AuthPageSessionRequest,
    callbacks?: AuthPageRegistrationCallbacks,
  ) => Promise<AuthPageRegistrationResult>
  clearError: () => void
  invalidate: () => void
}

/**
 * Coordinate public login/register pages without depending on Pinia, a router,
 * or product error copy. Apps inject endpoint closures and side-effect
 * callbacks; ui-kit owns latest-wins state and the shared session branches.
 */
export function useAuthPageController({
  sessionError = () => null,
  hasCredentials = () => false,
  inviteQuery = () => undefined,
  initialError = null,
}: AuthPageControllerOptions = {}): AuthPageController {
  const loading = ref(false)
  const error = ref<string | null>(initialError)
  const requestGate = createLatestRequestGate()
  const initialInvite = computed(() => firstQueryValue(inviteQuery()) ?? '')
  const savedSessionRetryAvailable = computed(
    () => Boolean(sessionError()) && hasCredentials(),
  )

  const runAuthentication = async (
    request: AuthPageSessionRequest,
    callbacks: AuthPageAuthenticationCallbacks = {},
  ): Promise<AuthPageAuthenticationResult> => {
    const token = requestGate.start()
    loading.value = true
    error.value = null
    try {
      let authenticated: boolean | null
      try {
        authenticated = await request()
      } catch (requestError) {
        if (!token.isCurrent()) return { status: 'stale' }
        const message = callbacks.mapError?.(requestError) ?? null
        error.value = message
        await callbacks.onError?.(requestError, message)
        return { status: 'failed', error: requestError, message }
      }

      if (!token.isCurrent() || authenticated === null) return { status: 'stale' }
      if (authenticated) {
        await callbacks.onAuthenticated?.()
        return { status: 'authenticated' }
      }

      const message = sessionError()
      error.value = message
      await callbacks.onRejected?.(message)
      return { status: 'rejected', message }
    } finally {
      if (token.isCurrent()) loading.value = false
    }
  }

  const register = async (
    request: AuthPageSessionRequest,
    callbacks: AuthPageRegistrationCallbacks = {},
  ): Promise<AuthPageRegistrationResult> => {
    const token = requestGate.start()
    loading.value = true
    error.value = null
    try {
      let authenticated: boolean | null
      try {
        authenticated = await request()
      } catch (requestError) {
        if (!token.isCurrent()) return { status: 'stale' }
        const message = callbacks.mapError?.(requestError) ?? null
        error.value = message
        await callbacks.onError?.(requestError, message)
        return { status: 'failed', error: requestError, message }
      }

      if (!token.isCurrent() || authenticated === null) return { status: 'stale' }
      if (authenticated) {
        await callbacks.onAuthenticated?.()
        return { status: 'authenticated' }
      }

      const message = sessionError()
      await callbacks.onCreatedUnverified?.(message)
      return { status: 'created-unverified', message }
    } finally {
      if (token.isCurrent()) loading.value = false
    }
  }

  const invalidate = () => {
    requestGate.invalidate()
    loading.value = false
  }

  return {
    loading,
    error,
    initialInvite,
    savedSessionRetryAvailable,
    authenticate: runAuthentication,
    retrySavedSession: runAuthentication,
    register,
    clearError: () => {
      error.value = null
    },
    invalidate,
  }
}
