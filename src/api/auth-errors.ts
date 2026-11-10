// Moved under src/v2 (`src/v2/api/auth-errors.ts`), one module for both
// layers, as `requestFailureMessage` was: the root re-exports it.
export {
  registrationError,
  retryAfterSeconds,
  signInError,
  type AuthFormErrorOptions,
} from '../v2/api/auth-errors'
