// Moved under src/v2 (`src/v2/api/errors.ts`), one module for both layers:
// the root re-exports it, as it does `usePageAutoLoad` and the photo helpers.
export {
  ROLE_REFUSAL_MESSAGE,
  UNREACHABLE_MESSAGE,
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
  requestFailureMessage,
  type RequestFailureMessageOptions,
} from '../v2/api/errors'
