// Moved under src/v2 (`src/v2/api/auth-page.ts`), one module for both
// layers: the v2 sign-in and sign-up pages run on it. Re-exported here.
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
} from '../v2/api/auth-page'
