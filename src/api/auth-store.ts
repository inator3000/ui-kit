import { computed, ref, type ComputedRef, type Ref } from 'vue'

import {
  createAuthSessionController,
  type AuthSessionController,
  type AuthSessionLoadResult,
} from '../auth'

export interface AuthStoreMessages {
  restoreUnavailable: string
  retryRejected: string
  authenticateUnavailable: string
  authenticateRejected: string
  logoutUnavailable: string
  revokeUnavailable: string
}

export interface AuthWorkspaceAdapter<User, WorkspaceId> {
  sync: (user: User) => WorkspaceId | null
  clear: () => void
  setActiveWorkspace: (id: WorkspaceId | null) => WorkspaceId | null
}

export interface AuthStoreControllerOptions<User, WorkspaceId> {
  loadUser: () => Promise<User>
  hasCredentials: () => boolean
  restoreSession?: () => Promise<boolean>
  clearCredentials: () => void
  logoutSession: () => Promise<unknown>
  revokeAllSessions: () => Promise<unknown>
  workspace: AuthWorkspaceAdapter<User, WorkspaceId>
  messages: AuthStoreMessages
  onUserApplied?: (user: User | null) => void
  isAuthFailure?: (error: unknown) => boolean
}

export interface AuthStoreController<User, WorkspaceId> {
  user: Ref<User | null>
  activeWorkspaceId: Ref<WorkspaceId | null>
  ready: Ref<boolean>
  sessionError: Ref<string | null>
  isAuthenticated: ComputedRef<boolean>
  session: AuthSessionController<User>
  applyUser: (user: User | null) => void
  setActiveWorkspace: (id: WorkspaceId | null) => WorkspaceId | null
  applySessionResult: (
    result: AuthSessionLoadResult<User>,
    unavailableMessage: string,
    authFailureMessage?: string | null,
  ) => boolean | null
  bootstrap: () => Promise<void>
  retrySession: () => Promise<boolean | null>
  authenticate: <Credentials>(
    issueCredentials: () => PromiseLike<Credentials>,
    applyCredentials: (credentials: Credentials) => void,
    messages?: Pick<AuthStoreMessages, 'authenticateUnavailable' | 'authenticateRejected'>,
  ) => Promise<boolean | null>
  refreshUser: () => Promise<User>
  logout: () => Promise<void>
  logoutEverywhere: () => Promise<void>
}

/**
 * Compose the stateful part of an auth store without coupling ui-kit to Pinia.
 * Apps retain their endpoint payloads and product-specific hooks while sharing
 * session retry, workspace synchronization, and logout error semantics.
 */
export function createAuthStoreController<User, WorkspaceId>({
  loadUser,
  hasCredentials,
  restoreSession,
  clearCredentials,
  logoutSession,
  revokeAllSessions,
  workspace,
  messages,
  onUserApplied,
  isAuthFailure,
}: AuthStoreControllerOptions<User, WorkspaceId>): AuthStoreController<User, WorkspaceId> {
  const user = ref<User | null>(null) as Ref<User | null>
  const activeWorkspaceId = ref<WorkspaceId | null>(null) as Ref<WorkspaceId | null>
  const ready = ref(false)
  const sessionError = ref<string | null>(null)
  const isAuthenticated = computed(() => user.value != null)

  const applyUser = (nextUser: User | null) => {
    user.value = nextUser
    if (nextUser) {
      activeWorkspaceId.value = workspace.sync(nextUser)
    } else {
      workspace.clear()
      activeWorkspaceId.value = null
    }
    onUserApplied?.(nextUser)
  }

  const setActiveWorkspace = (id: WorkspaceId | null) => {
    activeWorkspaceId.value = workspace.setActiveWorkspace(id)
    return activeWorkspaceId.value
  }

  const session = createAuthSessionController<User>({
    loadUser,
    hasCredentials,
    restoreSession,
    clearCredentials,
    applyUser,
    isAuthFailure,
  })

  const applySessionResult = (
    result: AuthSessionLoadResult<User>,
    unavailableMessage: string,
    authFailureMessage: string | null = null,
  ): boolean | null => {
    if (result.status === 'stale') return null
    if (result.status === 'authenticated') {
      sessionError.value = null
      ready.value = true
      return true
    }
    if (result.status === 'unavailable') {
      sessionError.value = unavailableMessage
    } else if (result.status === 'anonymous') {
      sessionError.value = result.error ? authFailureMessage : null
    }
    ready.value = true
    return false
  }

  const loadSessionUser = async (
    unavailableMessage: string,
    authFailureMessage: string | null = null,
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
    authMessages: Pick<
      AuthStoreMessages,
      'authenticateUnavailable' | 'authenticateRejected'
    > = messages,
  ) => {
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
    unavailableMessage: string,
  ) => {
    session.invalidate()
    sessionError.value = null
    try {
      await revoke()
    } catch (error) {
      sessionError.value = unavailableMessage
      throw error
    }
    session.clear()
    ready.value = true
  }

  return {
    user,
    activeWorkspaceId,
    ready,
    sessionError,
    isAuthenticated,
    session,
    applyUser,
    setActiveWorkspace,
    applySessionResult,
    bootstrap,
    retrySession,
    authenticate,
    refreshUser,
    logout: () => performLogout(logoutSession, messages.logoutUnavailable),
    logoutEverywhere: () => performLogout(revokeAllSessions, messages.revokeUnavailable),
  }
}
