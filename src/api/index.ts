export {
  ApiError,
  DEFAULT_SESSION_REQUEST_TIMEOUT_MS,
  createApiClient,
  isApiError,
  withQuery,
  type ApiAuthExpiredContext,
  type ApiAccessToken,
  type ApiBrowserSessionOptions,
  type ApiClient,
  type ApiClientOptions,
  type ApiCredentialState,
  type ApiQuery,
  type ApiQueryPrimitive,
  type ApiQueryValue,
  type ApiRefreshOptions,
  type ApiRequestOptions,
  type ApiResponseType,
  type ApiSessionOptions,
  type ApiStorage,
  type ApiTokenPair,
  type ApiTokenSet,
  type ApiWorkspaceOptions,
} from './client'

export {
  apiErrorCode,
  errorMessage,
  hasApiStatus,
  isAbortFailure,
  isAuthenticationFailure,
  isAuthorizationFailure,
  isClientFailure,
  isConflictFailure,
  isNetworkFailure,
  isNotFoundFailure,
  isServerFailure,
  isTimeoutFailure,
  isWorkspaceRoleRefusal,
  ROLE_REFUSAL_MESSAGE,
  requestFailureMessage,
  type RequestFailureMessageOptions,
} from './errors'
export {
  registrationError,
  retryAfterSeconds,
  signInError,
  type AuthFormErrorOptions,
} from './auth-errors'

export {
  eventStreamEndMessage,
  openEventStream,
  type EventStream,
  type EventStreamError,
  type EventStreamFrame,
  type EventStreamOptions,
  type EventStreamRequest,
} from './event-stream'

export {
  createRequestScope,
  requestEndpointPath,
  requestPathMatches,
  requestScope,
  type RequestPathMatcher,
  type RequestScope,
  type RequestScopeOptions,
  type RequestScopeResolver,
} from './scope'

export {
  createWorkspaceStore,
  type WorkspaceAccess,
  type WorkspaceBootstrap,
  type WorkspaceKind,
  type WorkspaceProvider,
  type WorkspaceRole,
  type WorkspaceStore,
  type WorkspaceStoreOptions,
} from './workspace'

export {
  createInatorApiContext,
  type InatorApiContext,
  type InatorApiContextOptions,
} from './context'

export {
  createAuthSessionController,
  handleAuthExpiry,
  isAuthFailure,
  type AuthExpiryOptions,
  type AuthSessionController,
  type AuthSessionControllerOptions,
  type AuthSessionLoadResult,
} from '../auth'
export {
  DEFAULT_AUTH_STORE_MESSAGES,
  createAuthStoreController,
  type AuthStoreController,
  type AuthStoreControllerBase,
  type AuthStoreControllerCapability,
  type AuthStoreControllerCapabilityOptions,
  type AuthStoreControllerOptions,
  type AuthStoreControllerWithRevoke,
  type AuthStoreControllerWithRevokeOptions,
  type AuthStoreControllerWithoutRevoke,
  type AuthStoreControllerWithoutRevokeOptions,
  type AuthStoreMessages,
  type AuthStoreMessage,
  type AuthStoreMessagesWithoutRevoke,
  type AuthUserAppliedContext,
  type AuthWorkspaceAdapter,
} from './auth-store'
export {
  useAuthPageController,
  type AuthPageActionResult,
  type AuthPageAuthenticationCallbacks,
  type AuthPageAuthenticationResult,
  type AuthPageCallback,
  type AuthPageController,
  type AuthPageControllerOptions,
  type AuthPageErrorCallback,
  type AuthPageFailureCallbacks,
  type AuthPageMessageCallback,
  type AuthPageRegistrationCallbacks,
  type AuthPageRegistrationResult,
  type AuthPageSessionRequest,
} from './auth-page'
export {
  createKitRoutes,
  type KitAdminRoutes,
  type KitAdminSettings,
  type KitAdminUser,
  type KitApiToken,
  type KitAuthUser,
  type KitBrowserSession,
  type KitInvite,
  type KitInviteRoutes,
  type KitInviteSettings,
  type KitPasswordReset,
  type KitRegistration,
  type KitRouteContext,
  type KitRoutes,
  type KitSessionRoutes,
  type KitTokenRoutes,
} from './kit-routes'
export type { EntityId } from '../types'

export { createEquipmentClient, type EquipmentClientOptions } from './equipment'
