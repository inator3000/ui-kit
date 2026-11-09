// Moved under src/v2 (`src/v2/credentials/types.ts`); the root re-exports
// the same types. A token's `id` is `string` there, which `EntityId` is.
export type {
  CredentialExpiryPreset,
  InviteCreatePayload,
  InviteListItem,
  InviteRevealMeta,
  InviteStatus,
  TokenCreatePayload,
  TokenListItem,
  TokenRevealMeta,
  TokenScopeOption,
  TokenStatus,
} from '../v2/credentials/types'
