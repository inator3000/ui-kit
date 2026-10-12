import { handleAuthExpiry, type AuthExpiryOptions } from '../auth'
import {
  createApiClient,
  type ApiBrowserSessionOptions,
  type ApiClient,
  type ApiClientOptions,
  type ApiStorage,
} from './client'
import {
  createRequestScope,
  type RequestScopeOptions,
  type RequestScopeResolver,
} from './scope'
import {
  createWorkspaceStore,
  type WorkspaceStore,
} from './workspace'

type CanonicalClientOption =
  | 'storageNamespace'
  | 'browserSession'
  | 'requestScope'
  | 'workspace'
  | 'onAuthExpired'

export interface InatorApiContextOptions
  extends Omit<ApiClientOptions, CanonicalClientOption> {
  storageNamespace: string
  /** HttpOnly-cookie mode is mandatory for the canonical context. */
  browserSession?: true | ApiBrowserSessionOptions
  /** App-specific additions to the canonical request scope, or a full resolver. */
  requestScope?: false | RequestScopeOptions | RequestScopeResolver
  /** Reuse an app-owned store when one already exists. */
  workspaceStore?: WorkspaceStore
  /** Session storage override used only when the context creates the store. */
  workspaceStorage?: ApiStorage
  /** Set false to clear expired state without browser navigation. */
  authExpiry?: false | Omit<AuthExpiryOptions, 'clearTokens'>
  /** Clear app-owned historical or cached auth state together with the client. */
  onClearCredentials?: () => void
}

export interface InatorApiContext {
  readonly transport: ApiClient
  readonly workspaceStore: WorkspaceStore
  /** Clear the client's credentials, the workspace and `onClearCredentials` state. */
  clearTokens(): void
  // The transport's session calls under the names createAuthStoreController
  // takes, so an application exports them with one destructuring.
  readonly request: ApiClient['request']
  readonly hasCredentials: ApiClient['hasCredentials']
  readonly restoreSession: ApiClient['restoreSession']
  readonly setTokensFromResponse: ApiClient['setTokensFromResponse']
  /** `transport.logout`. */
  readonly logoutSession: ApiClient['logout']
  /** `transport.revokeAll`. */
  readonly revokeAllSessions: ApiClient['revokeAll']
}

/**
 * Wire the canonical browser-session transport, request scope, workspace
 * context, and auth-expiry cleanup without owning domain endpoint adapters.
 */
export function createInatorApiContext({
  storageNamespace,
  browserSession = true,
  requestScope: requestedScope,
  workspaceStore: providedWorkspaceStore,
  workspaceStorage,
  authExpiry = {},
  onClearCredentials,
  ...clientOptions
}: InatorApiContextOptions): InatorApiContext {
  const workspaceStore = providedWorkspaceStore ?? createWorkspaceStore({
    storageNamespace,
    storage: workspaceStorage,
  })
  const requestScope = requestedScope === false
    ? false
    : typeof requestedScope === 'function'
      ? requestedScope
      : createRequestScope(requestedScope)

  const clearOwnedState = (clearClientTokens: () => void) => {
    clearClientTokens()
    workspaceStore.clear()
    onClearCredentials?.()
  }

  const transport = createApiClient({
    ...clientOptions,
    storageNamespace,
    browserSession,
    requestScope,
    workspace: workspaceStore,
    onAuthExpired: ({ clearTokens }) => {
      const clearState = () => clearOwnedState(clearTokens)
      if (authExpiry === false) {
        clearState()
        return
      }
      return handleAuthExpiry({
        ...authExpiry,
        clearTokens: clearState,
      })
    },
  })

  return {
    transport,
    workspaceStore,
    clearTokens: () => clearOwnedState(transport.clearTokens),
    request: transport.request,
    hasCredentials: transport.hasCredentials,
    restoreSession: transport.restoreSession,
    setTokensFromResponse: transport.setTokensFromResponse,
    logoutSession: transport.logout,
    revokeAllSessions: transport.revokeAll,
  }
}
