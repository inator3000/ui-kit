// Moved under src/v2 (`src/v2/credentials/manager.ts`), one module for both
// layers; the root re-exports it.
export {
  useCredentialManager,
  type CredentialManager,
  type CredentialManagerCreated,
  type CredentialManagerMutationResult,
  type CredentialManagerOperation,
  type CredentialManagerOptions,
  type CredentialManagerRequestContext,
  type CredentialManagerResult,
  type CredentialManagerSkipReason,
} from '../v2/credentials/manager'
