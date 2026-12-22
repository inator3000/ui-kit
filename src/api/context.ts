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
  authExpiry?: false | Omit<AuthExpiryOptions, 'clearTokens'>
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
        restoreSession: () => transport.restoreSession(),
        ...authExpiry,
        clearTokens: clearState,
      })
    },
  })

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
