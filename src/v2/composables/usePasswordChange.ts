import { computed, readonly, shallowRef, type ComputedRef, type Ref } from 'vue'
import { requestFailureMessage } from '../api/errors'

/** The backend kit's password-change route, relative to the API base URL. */
export const PASSWORD_CHANGE_PATH = '/auth/password'

/**
 * What the change is sent through: anything with `post(path, json, options)`
 * that resolves once the server has answered and rejects with the request's
 * error, which the kit's `ApiClient` (`createInatorApiContext(...).transport`,
 * `createApiClient(...)`) is. Structural, as `ImageTransport` is: v2 names no
 * root type.
 */
export interface PasswordTransport {
  post(path: string, json?: unknown, options?: { workspace?: boolean }): PromiseLike<unknown>
}

export interface PasswordChangeOptions {
  /** The application's API client, e.g. `createInatorApiContext(...).transport`. */
  api: PasswordTransport
  /** Route relative to the client's base URL. Defaults to `/auth/password`. */
  path?: string
  /** Turns a failed request into copy. Defaults to `requestFailureMessage`. */
  errorMessage?: (error: unknown) => string
}

/** What a password change did besides changing the password. */
export interface PasswordChanged {
  /** Every API token of the account ended with this change. */
  revokedApiTokens: boolean
}

export type PasswordChangeResult =
  /** `revokedApiTokens`: `revokeApiTokens` was on when the change was sent. */
  | ({ status: 'applied' } & PasswordChanged)
  | { status: 'failed'; error: unknown }
  | { status: 'invalid'; reason: 'incomplete' | 'mismatch' }
  | { status: 'busy' }

export interface PasswordChange {
  currentPassword: Ref<string>
  newPassword: Ref<string>
  confirmPassword: Ref<string>
  /**
   * Also end every API token of the account with this change (backend-kit
   * 0.16.0 `revoke_api_tokens`; an older backend ignores it). Sent only
   * while true; cleared with the fields.
   */
  revokeApiTokens: Ref<boolean>
  /** A confirmation has been typed and differs from the new password. */
  mismatch: ComputedRef<boolean>
  /** Every field is filled, the confirmation matches, and nothing is in flight. */
  canSubmit: ComputedRef<boolean>
  submitting: Readonly<Ref<boolean>>
  /** The last refusal as copy; the server's message for a 4xx. */
  error: Readonly<Ref<string | null>>
  /** The last submission changed the password. Cleared by the next one. */
  changed: Readonly<Ref<boolean>>
  submit: () => Promise<PasswordChangeResult>
  /** Clear the fields and any outcome. */
  reset: () => void
}

/**
 * Form state for the backend kit's `POST /auth/password`. The request carries
 * the bearer of the calling browser session; on success the server signs out
 * every other session and keeps this one.
 */
export function usePasswordChange(options: PasswordChangeOptions): PasswordChange {
  const path = options.path ?? PASSWORD_CHANGE_PATH
  const formatError = options.errorMessage
    ?? ((error: unknown) => requestFailureMessage(error, 'Password change failed.'))
  const currentPassword = shallowRef('')
  const newPassword = shallowRef('')
  const confirmPassword = shallowRef('')
  const revokeApiTokens = shallowRef(false)
  const submitting = shallowRef(false)
  const error = shallowRef<string | null>(null)
  const changed = shallowRef(false)

  const mismatch = computed(() => (
    confirmPassword.value !== '' && confirmPassword.value !== newPassword.value
  ))
  const complete = computed(() => (
    currentPassword.value !== '' && newPassword.value !== '' && confirmPassword.value !== ''
  ))
  const canSubmit = computed(() => complete.value && !mismatch.value && !submitting.value)

  function clearFields(): void {
    currentPassword.value = ''
    newPassword.value = ''
    confirmPassword.value = ''
    revokeApiTokens.value = false
  }

  async function submit(): Promise<PasswordChangeResult> {
    if (submitting.value) return { status: 'busy' }
    changed.value = false
    if (!complete.value) return { status: 'invalid', reason: 'incomplete' }
    if (mismatch.value) return { status: 'invalid', reason: 'mismatch' }
    submitting.value = true
    error.value = null
    // Read before the fields, and this with them, are cleared on success.
    const revokedApiTokens = revokeApiTokens.value
    try {
      await options.api.post(
        path,
        {
          current_password: currentPassword.value,
          new_password: newPassword.value,
          // Absent unless asked: the request stays what every backend knows.
          ...(revokedApiTokens ? { revoke_api_tokens: true } : {}),
        },
        { workspace: false },
      )
    } catch (failure) {
      error.value = formatError(failure)
      return { status: 'failed', error: failure }
    } finally {
      submitting.value = false
    }
    clearFields()
    changed.value = true
    return { status: 'applied', revokedApiTokens }
  }

  function reset(): void {
    clearFields()
    error.value = null
    changed.value = false
  }

  return {
    currentPassword,
    newPassword,
    confirmPassword,
    revokeApiTokens,
    mismatch,
    canSubmit,
    submitting: readonly(submitting),
    error: readonly(error),
    changed: readonly(changed),
    submit,
    reset,
  }
}
