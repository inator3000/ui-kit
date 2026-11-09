// Moved under src/v2 (`src/v2/composables/useCredentialManager.ts`), one
// module for both layers; the root re-exports it.
export {
  useCredentialManager,
  useInviteManager,
  useTokenManager,
  type CredentialManager,
  type CredentialManagerCreated,
  type CredentialManagerMutationResult,
  type CredentialManagerOperation,
  type CredentialManagerOptions,
  type CredentialManagerRequestContext,
  type CredentialManagerResult,
  type CredentialManagerSkipReason,
  type InviteManager,
  type InviteManagerOptions,
  type InviteManagerReveal,
  type TokenManager,
  type TokenManagerOptions,
  type TokenManagerReveal,
} from '../v2/composables/useCredentialManager'
