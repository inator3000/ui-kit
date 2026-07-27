export {
  ApiError,
  createApiClient,
  isApiError,
  withQuery,
  type ApiAuthExpiredContext,
  type ApiClient,
  type ApiClientOptions,
  type ApiQuery,
  type ApiQueryPrimitive,
  type ApiQueryValue,
  type ApiRefreshOptions,
  type ApiRequestOptions,
  type ApiResponseType,
  type ApiStorage,
  type ApiTokenPair,
  type ApiWorkspaceOptions,
} from './client'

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
  createAuthSessionController,
  handleAuthExpiry,
  isAuthFailure,
  type AuthExpiryOptions,
  type AuthSessionController,
  type AuthSessionControllerOptions,
  type AuthSessionLoadResult,
} from '../auth'
export type { EntityId } from '../types'
