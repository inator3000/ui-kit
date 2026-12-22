import type { ApiError } from '../v2/api/error'
import { checkSessionReturn, sessionEnded, sessionUserId, type SessionReturn } from '../v2/session/sessionEnded'
import { handleAuthExpiry, type AuthExpiryOptions } from '../auth'
import {
  createApiClient,
  type ApiBrowserSessionOptions,
  type ApiClient,
  type ApiClientOptions,
  type ApiRequestOptions,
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
import {
  createAuthedImages,
  type AuthedImages,
  type AuthedImagesOptions,
} from '../v2/composables/useAuthedImage'
import { setDefaultAccountAvatarImages } from '../v2/avatars/defaultImages'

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
  /** Local storage override for the last pick, used only when the context creates the store. */
  workspaceLastPickedStorage?: ApiStorage
  /** Set false to clear expired state without browser navigation. */
  authExpiry?: false | Omit<AuthExpiryOptions, 'clearTokens' | 'whoIsBack'>
  /** Clear app-owned historical or cached auth state together with the client. */
  onClearCredentials?: () => void
  /** Options for the context's `images` (the base URL is the client's). */
  images?: Omit<AuthedImagesOptions, 'baseUrl'>
}

export interface InatorApiContext {
  readonly transport: ApiClient
  readonly workspaceStore: WorkspaceStore
  /**
   * The API's images loaded through `transport` (`createAuthedImages`), shared
   * by photos and avatars and released with the credentials. They are also
   * what `AccountAvatar` and `WorkspaceAvatar` load through when no
   * `provideAccountAvatars` is above them; with several contexts in a page,
   * the most recently made one's.
   */
  readonly images: AuthedImages
  /**
   * Clear the client's credentials, the workspace, `images` and
   * `onClearCredentials` state. The user's last picked workspace stays for
   * their next sign-in; `workspaceStore.clear()` forgets it.
   */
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
  workspaceLastPickedStorage,
  authExpiry = {},
  onClearCredentials,
  images: imageOptions,
  ...clientOptions
}: InatorApiContextOptions): InatorApiContext {
  const workspaceStore = providedWorkspaceStore ?? createWorkspaceStore({
    storageNamespace,
    storage: workspaceStorage,
    lastPickedStorage: workspaceLastPickedStorage,
  })
  const requestScope = requestedScope === false
    ? false
    : typeof requestedScope === 'function'
      ? requestedScope
      : createRequestScope(requestedScope)

  let images: AuthedImages | undefined
  const clearOwnedState = (clearClientTokens: () => void) => {
    clearClientTokens()
    // Credentials also go when a session expires; only a sign-out
    // (createAuthStoreController's) forgets the last pick.
    workspaceStore.clear({ keepLastPicked: true })
    images?.clear()
    onClearCredentials?.()
  }

  // The session ended under a changed form, and the page is kept for it. Until
  // the same account is back nothing is sent for the page: the refresh cookie
  // may be another account's by now, and the workspace is still the first one's.
  let held: { error: ApiError, userId: string } | null = null
  const whoIsBack = async (): Promise<SessionReturn> => {
    const hold = held
    if (!hold) return client.getAccessToken() ? 'same' : 'none'
    if (!await client.restoreSession()) return 'none'
    const me = await client.request<{ id?: unknown } | null>('/auth/me', { workspace: false })
    if (me?.id == null || String(me.id) !== hold.userId) return 'other'
    if (held === hold) held = null
    return 'same'
  }
  const needsSession = (path: string, options: ApiRequestOptions) => (
    options.auth ?? (requestScope ? requestScope(path)?.auth : undefined) ?? true
  )
  const request = <T>(path: string, options: ApiRequestOptions = {}): Promise<T> => {
    if (!held || !needsSession(path, options)) return client.request<T>(path, options)
    const { error } = held
    return checkSessionReturn().then((signedIn) => {
      if (signedIn !== 'same') throw error
      return client.request<T>(path, options)
    })
  }
  const send = (method: string) => <T>(path: string, json?: unknown, options: ApiRequestOptions = {}) => (
    request<T>(path, { ...options, method, ...(json === undefined ? {} : { json }) })
  )

  const client = createApiClient({
    ...clientOptions,
    storageNamespace,
    browserSession,
    requestScope,
    workspace: workspaceStore,
    onAuthExpired: ({ clearTokens, error }) => {
      const clearState = () => clearOwnedState(clearTokens)
      if (authExpiry === false) {
        clearState()
        return
      }
      // An account the page cannot name cannot be told from another: no waiting then.
      const userId = held?.userId ?? sessionUserId()
      const leaving = handleAuthExpiry({
        ...authExpiry,
        clearTokens: clearState,
        whoIsBack: userId === null ? undefined : whoIsBack,
      })
      if (userId !== null && sessionEnded.value) held = { error, userId }
      return leaving
    },
  })
  const transport: ApiClient = {
    ...client,
    request,
    get: (path, options = {}) => request(path, { ...options, method: 'GET' }),
    post: send('POST'),
    put: send('PUT'),
    patch: send('PATCH'),
    delete: (path, options = {}) => request(path, { ...options, method: 'DELETE' }),
  }

  images = createAuthedImages(transport, {
    ...imageOptions,
    baseUrl: clientOptions.baseUrl ?? '/api',
  })
  setDefaultAccountAvatarImages(images)

  return {
    transport,
    workspaceStore,
    images,
    clearTokens: () => clearOwnedState(transport.clearTokens),
    request: transport.request,
    hasCredentials: transport.hasCredentials,
    restoreSession: transport.restoreSession,
    setTokensFromResponse: transport.setTokensFromResponse,
    logoutSession: transport.logout,
    revokeAllSessions: transport.revokeAll,
  }
}
