// Moved under src/v2 (`src/v2/composables/usePasswordChange.ts`), one module
// for both layers; the root re-exports it. `api` is a `PasswordTransport`
// there (anything with `post(path, json, options)`), which the kit's
// `ApiClient` is.
export {
  PASSWORD_CHANGE_PATH,
  usePasswordChange,
  type PasswordChange,
  type PasswordChangeOptions,
  type PasswordChangeResult,
  type PasswordChanged,
  type PasswordTransport,
} from '../v2/composables/usePasswordChange'
