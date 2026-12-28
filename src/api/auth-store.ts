import { computed, ref, type ComputedRef, type Ref, type ShallowRef } from 'vue'

import { noteSessionUser } from '../v2/session/sessionEnded'
import { disconnectAccountPreferences } from '../v2/datetime/preferences'
import {
  clearOriginRefusal,
  originRefusal as readOriginRefusal,
  originRefusalMessage,
  pageOriginRefusal,
  reportOriginRefusal,
  type OriginRefusal,
} from '../v2/api/origin-refusal'
import {
  createSessionController,
  type AuthSessionController,
  type AuthSessionLoadResult,
} from '../auth'
import type { WorkspaceClearOptions } from './workspace'

export type AuthStoreMessage = string | null | ((error: unknown) => string | null)

export interface AuthStoreMessages {
  restoreUnavailable: AuthStoreMessage
  retryRejected: AuthStoreMessage
  authenticateUnavailable: AuthStoreMessage
  authenticateRejected: AuthStoreMessage
  logoutUnavailable: AuthStoreMessage
  revokeUnavailable: AuthStoreMessage
  /**
   * The session could not be loaded because the page is open at an address
   * the server refuses (backend-kit's `origin_not_allowed`): shown instead
   * of `restoreUnavailable`, `authenticateUnavailable` or `retryRejected`.
   * By default "This page is open at …, but the app's address is …".
   */
  originNotAllowed?: AuthStoreMessage
}

export const DEFAULT_AUTH_STORE_MESSAGES: AuthStoreMessages = {
  restoreUnavailable: 'Could not restore your session because the service is unavailable.',
  retryRejected: null,
  authenticateUnavailable: 'Sign-in succeeded, but the service could not load your session.',
  authenticateRejected: null,
  logoutUnavailable: 'Local session cleared, but server sign-out could not be confirmed. Reloading may restore the session. Retry when connected.',
  revokeUnavailable: 'Local session cleared, but signing out other sessions could not be confirmed. Reloading may restore the session. Retry when connected.',
  originNotAllowed: (error) => {
    const refusal = readOriginRefusal(error)
    return refusal ? originRefusalMessage(refusal) : null
  },
}

export type AuthStoreMessagesWithoutRevoke = Omit<AuthStoreMessages, 'revokeUnavailable'>

export interface AuthWorkspaceAdapter<User, WorkspaceId> {
  sync: (user: User) => WorkspaceId | null
  /** `keepLastPicked` when the session ended without a sign-out (`WorkspaceStore.clear`). */
  clear: (options?: WorkspaceClearOptions) => void
  setActiveWorkspace: (id: WorkspaceId | null) => WorkspaceId | null
}

export interface AuthUserAppliedContext<User, WorkspaceId> {
  previousUser: User | null
  previousWorkspaceId: WorkspaceId | null
  activeWorkspaceId: WorkspaceId | null
}

export interface AuthWorkspaceSwitchedContext<User, WorkspaceId> {
  user: User | null
  previousWorkspaceId: WorkspaceId | null
  activeWorkspaceId: WorkspaceId | null
}

export interface AuthStoreControllerOptions<User, WorkspaceId> {
  loadUser: () => Promise<User>
  hasCredentials: () => boolean
  restoreSession?: () => Promise<boolean>
  clearCredentials: () => void
  logoutSession: () => Promise<unknown>
  revokeAllSessions: () => Promise<unknown>
  workspace: AuthWorkspaceAdapter<User, WorkspaceId>
  messages?: Partial<AuthStoreMessages>
  /**
   * A user was loaded, saved or signed out. Not called when the user picks
   * another workspace (`setActiveWorkspace`): that is `onWorkspaceSwitched`.
   */
  onUserApplied?: (
    user: User | null,
    context: AuthUserAppliedContext<User, WorkspaceId>,
  ) => void
  /**
   * `setActiveWorkspace` made another workspace the active one: clear here what
   * outlives a page (a store's rows, an open connection). It runs at once,
   * before the page of the new workspace is drawn, and not when the
   * workspace stays the same.
   */
  onWorkspaceSwitched?: (context: AuthWorkspaceSwitchedContext<User, WorkspaceId>) => void
  beforeLogout?: () => void | Promise<void>
  isAuthFailure?: (error: unknown) => boolean
}

export interface AuthStoreControllerWithoutRevokeOptions<User, WorkspaceId>
  extends Omit<
    AuthStoreControllerOptions<User, WorkspaceId>,
    'revokeAllSessions' | 'messages'
  > {
  revokeAllSessions?: never
  messages?: Partial<AuthStoreMessagesWithoutRevoke>
}

export type AuthStoreControllerCapabilityOptions<User, WorkspaceId> =
  | AuthStoreControllerOptions<User, WorkspaceId>
  | AuthStoreControllerWithoutRevokeOptions<User, WorkspaceId>

export interface AuthStoreControllerBase<User, WorkspaceId> {
  user: Ref<User | null>
  activeWorkspaceId: Ref<WorkspaceId | null>
  ready: Ref<boolean>
  sessionError: Ref<string | null>
  /**
   * The page is open at an address the server refuses: the address it
   * named. `SignInPage` reads the same state and offers to open it.
   */
  originRefusal: Readonly<ShallowRef<OriginRefusal | null>>
  isAuthenticated: ComputedRef<boolean>
  session: AuthSessionController<User>
  applyUser: (user: User | null) => void
  /**
   * Run a request that returns the saved version of the signed-in user (a
   * profile or settings update) and apply its result. The result is ignored,
   * and the call resolves to `null`, when the session changed while the
   * request ran: logout, sign-in, an account switch, a session reload or an
   * `applyUser` call. A failure is rethrown only if the session is still the
   * one the request started in. Without a signed-in user the request is not
   * started. Overlapping updates in one session each apply as they finish.
   */
  updateUser: (mutate: (current: User) => PromiseLike<User>) => Promise<User | null>
  setActiveWorkspace: (id: WorkspaceId | null) => WorkspaceId | null
  applySessionResult: (
    result: AuthSessionLoadResult<User>,
    unavailableMessage: AuthStoreMessage,
    authFailureMessage?: AuthStoreMessage,
  ) => boolean | null
  bootstrap: () => Promise<void>
  retrySession: () => Promise<boolean | null>
  authenticate: <Credentials>(
    issueCredentials: () => PromiseLike<Credentials>,
    applyCredentials: (credentials: Credentials) => void,
    messages?: Partial<Pick<
      AuthStoreMessages,
      'authenticateUnavailable' | 'authenticateRejected'
    >>,
  ) => Promise<boolean | null>
  refreshUser: () => Promise<User>
  /**
   * Page-local state is cleared immediately; failed remote revocation can allow restoration after reload.
   * Resolves to what `logoutSession` answered: `ApiClient.logout`'s
   * `{ providerLogoutUrl }`, which AppScaffold's sign-out follows.
   */
  logout: () => Promise<unknown>
}

export interface AuthStoreController<User, WorkspaceId>
  extends AuthStoreControllerBase<User, WorkspaceId> {
  logoutEverywhere: () => Promise<void>
}

export interface AuthStoreControllerWithRevoke<User, WorkspaceId>
  extends AuthStoreController<User, WorkspaceId> {
  readonly canLogoutEverywhere: true
}

export interface AuthStoreControllerWithoutRevoke<User, WorkspaceId>
  extends AuthStoreControllerBase<User, WorkspaceId> {
  readonly canLogoutEverywhere: false
  logoutEverywhere?: never
}

export type AuthStoreControllerCapability<User, WorkspaceId> =
  | AuthStoreControllerWithRevoke<User, WorkspaceId>
  | AuthStoreControllerWithoutRevoke<User, WorkspaceId>

export type AuthStoreControllerWithRevokeOptions<User, WorkspaceId> =
  AuthStoreControllerOptions<User, WorkspaceId>

/**
 * Compose the stateful part of an auth store without coupling ui-kit to Pinia.
 * Apps retain their endpoint payloads and product-specific hooks while sharing
 * session retry, workspace synchronization, and logout error semantics.
 */
export function createAuthStoreController<User, WorkspaceId>(
  options: AuthStoreControllerOptions<User, WorkspaceId>,
): AuthStoreControllerWithRevoke<User, WorkspaceId>
export function createAuthStoreController<User, WorkspaceId>(
  options: AuthStoreControllerWithoutRevokeOptions<User, WorkspaceId>,
): AuthStoreControllerWithoutRevoke<User, WorkspaceId>
export function createAuthStoreController<User, WorkspaceId>(
  options: AuthStoreControllerCapabilityOptions<User, WorkspaceId>,
): AuthStoreControllerCapability<User, WorkspaceId>
export function createAuthStoreController<User, WorkspaceId>({
  loadUser,
  hasCredentials,
  restoreSession,
  clearCredentials,
  logoutSession,
  revokeAllSessions,
  workspace,
  messages: messageOverrides,
  onUserApplied,
  onWorkspaceSwitched,
  beforeLogout,
  isAuthFailure,
}: AuthStoreControllerCapabilityOptions<User, WorkspaceId>): AuthStoreControllerCapability<User, WorkspaceId> {
  const messages = { ...DEFAULT_AUTH_STORE_MESSAGES, ...messageOverrides }
  const user = ref<User | null>(null) as Ref<User | null>
  const activeWorkspaceId = ref<WorkspaceId | null>(null) as Ref<WorkspaceId | null>
  const ready = ref(false)
  const sessionError = ref<string | null>(null)
  const isAuthenticated = computed(() => user.value != null)

  // Changes on every session transition, but not on a guarded update, so an
  // update's result applies only to the session it was started in.
  let sessionEpoch = 0
  let signingOut = false

  const setUser = (nextUser: User | null) => {
    const previousUser = user.value
    const previousWorkspaceId = activeWorkspaceId.value
    user.value = nextUser
    noteSessionUser(nextUser)
    if (nextUser) {
      activeWorkspaceId.value = workspace.sync(nextUser)
    } else {
      workspace.clear({ keepLastPicked: !signingOut })
      activeWorkspaceId.value = null
      // Signed out: dates go back to this browser's own preference.
      disconnectAccountPreferences()
    }
    onUserApplied?.(nextUser, {
      previousUser,
      previousWorkspaceId,
      activeWorkspaceId: activeWorkspaceId.value,
    })
  }

  const applyUser = (nextUser: User | null) => {
    sessionEpoch += 1
    setUser(nextUser)
  }

  const updateUser = async (mutate: (current: User) => PromiseLike<User>) => {
    const current = user.value
    if (current == null) return null
    const epoch = sessionEpoch
    let saved: User
    try {
      saved = await mutate(current)
    } catch (error) {
      if (epoch !== sessionEpoch) return null
      throw error
    }
    if (epoch !== sessionEpoch) return null
    setUser(saved)
    return saved
  }

  const setActiveWorkspace = (id: WorkspaceId | null) => {
    const previousWorkspaceId = activeWorkspaceId.value
    const next = workspace.setActiveWorkspace(id)
    activeWorkspaceId.value = next
    if (next !== previousWorkspaceId) {
      onWorkspaceSwitched?.({ user: user.value, previousWorkspaceId, activeWorkspaceId: next })
    }
    return next
  }

  const session = createSessionController<User>({
    loadUser,
    hasCredentials,
    restoreSession,
    clearCredentials,
    applyUser,
    isAuthFailure,
  })

  const applySessionResult = (
    result: AuthSessionLoadResult<User>,
    unavailableMessage: AuthStoreMessage,
    authFailureMessage: AuthStoreMessage = null,
  ): boolean | null => {
    if (result.status === 'stale') return null
    if (result.status === 'authenticated') {
      sessionError.value = null
      clearOriginRefusal()
      ready.value = true
      return true
    }
    if (result.error && reportOriginRefusal(result.error)) {
      // Retrying from this address cannot work: say which one does.
      sessionError.value = resolveMessage(
        messages.originNotAllowed === undefined
          ? DEFAULT_AUTH_STORE_MESSAGES.originNotAllowed!
          : messages.originNotAllowed,
        result.error,
      )
    } else if (result.status === 'unavailable') {
      sessionError.value = resolveMessage(unavailableMessage, result.error)
    } else if (result.status === 'anonymous') {
      sessionError.value = result.error
        ? resolveMessage(authFailureMessage, result.error)
        : null
    }
    ready.value = true
    return false
  }

  const loadSessionUser = async (
    unavailableMessage: AuthStoreMessage,
    authFailureMessage: AuthStoreMessage = null,
  ) => applySessionResult(await session.load(), unavailableMessage, authFailureMessage)

  const bootstrap = async () => {
    if (ready.value) return
    await loadSessionUser(messages.restoreUnavailable)
  }

  const retrySession = async () => {
    if (!hasCredentials()) return false
    ready.value = false
    return loadSessionUser(messages.restoreUnavailable, messages.retryRejected)
  }

  const authenticate = async <Credentials>(
    issueCredentials: () => PromiseLike<Credentials>,
    applyCredentials: (credentials: Credentials) => void,
    authMessageOverrides: Partial<Pick<
      AuthStoreMessages,
      'authenticateUnavailable' | 'authenticateRejected'
    >> = {},
  ) => {
    const authMessages = { ...messages, ...authMessageOverrides }
    sessionError.value = null
    const result = await session.authenticate(issueCredentials, applyCredentials)
    return applySessionResult(
      result,
      authMessages.authenticateUnavailable,
      authMessages.authenticateRejected,
    )
  }

  const refreshUser = async () => {
    const result = await session.load()
    if (result.status === 'authenticated') return result.user
    if (result.status === 'unavailable') throw result.error
    if (result.status === 'anonymous') {
      throw result.error ?? new Error('Session is not authenticated')
    }
    throw new Error('A newer session request replaced this one')
  }

  const performLogout = async (
    revoke: () => Promise<unknown>,
    unavailableMessage: AuthStoreMessage,
  ) => {
    await beforeLogout?.()
    session.invalidate()
    sessionError.value = null
    // Start revocation before clearing: revoke-all may need the current bearer.
    // It must not keep an authenticated UI alive while the transport has
    // already entered terminal logout, including offline/error responses.
    let revocation: Promise<unknown>
    try {
      revocation = revoke()
    } catch (error) {
      revocation = Promise.reject(error)
    }
    signingOut = true
    try {
      session.clear()
    } finally {
      signingOut = false
    }
    ready.value = true
    try {
      return await revocation
    } catch (error) {
      // A new login can complete while remote sign-out is still pending.
      if (!user.value) sessionError.value = resolveMessage(unavailableMessage, error)
      throw error
    }
  }

  const controller: AuthStoreControllerBase<User, WorkspaceId> = {
    user,
    activeWorkspaceId,
    ready,
    sessionError,
    originRefusal: pageOriginRefusal,
    isAuthenticated,
    session,
    applyUser,
    updateUser,
    setActiveWorkspace,
    applySessionResult,
    bootstrap,
    retrySession,
    authenticate,
    refreshUser,
    logout: () => performLogout(logoutSession, messages.logoutUnavailable),
  }

  if (!revokeAllSessions) {
    return { ...controller, canLogoutEverywhere: false }
  }

  return {
    ...controller,
    canLogoutEverywhere: true,
    logoutEverywhere: async () => { await performLogout(revokeAllSessions, messages.revokeUnavailable) },
  }
}

function resolveMessage(message: AuthStoreMessage, error: unknown): string | null {
  return typeof message === 'function' ? message(error) : message
}
