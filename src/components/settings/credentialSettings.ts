// Moved under src/v2 (`src/v2/credentials/settings.ts`), one module for both
// layers; the root re-exports it.
export {
  createCredentialSettingsActions,
  type CredentialSettingsNoticeTone,
  type InviteSettingsCreateResult,
  type InviteSettingsLoadResult,
  type InviteSettingsRevokeResult,
  type TokenSettingsCreateResult,
  type TokenSettingsLoadResult,
  type TokenSettingsRevokeResult,
} from '../../v2/credentials/settings'
