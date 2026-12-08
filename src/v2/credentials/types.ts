// The token and invite records backend-kit's `/tokens` and `/invites` routes
// return, and what the dialogs send. Moved from the root's
// `components/credentialTypes.ts` (removed in 3.0.0) unchanged, but for the token id: the root
// typed it `EntityId`, which is `string`; v2 says `string`.
export type TokenStatus = 'active' | 'expired' | 'revoked'

export interface TokenListItem {
  id: string
  name: string
  prefix: string
  last4: string
  created: string | null
  last_used: string | null
  status: TokenStatus
  /** The workspace the token acts in (backend-kit sends it for a workspace-scoped token). */
  workspace_id?: string | null
  /** When it stops working; null never (shown in its details and an expired one's tooltip). */
  expires?: string | null
}

export type InviteStatus = 'unused' | 'redeemed' | 'expired' | 'revoked'

export interface InviteListItem {
  /**
   * The code, or `''` when the server keeps only its hash (backend-kit
   * `InviteCodeHintMixin`): then only the answer that created the invite
   * carried it, and the row shows `hint`.
   */
  code: string
  /** The invite's id, which a hashed invite is revoked by. */
  id?: string
  /** The code's last four characters, for a hashed invite. */
  hint?: string | null
  note: string
  status: InviteStatus
  created: string | null
  expires: string | null
  redeemed_at?: string | null
  redeemed_as?: string | null
  /** When it was revoked (backend-kit ≥ 1.12): a revoked one reads so; one deleted once expired leaves the list. */
  revoked_at?: string | null
  /** Who made it (its details say so). */
  created_by?: string | null
}

export type CredentialExpiryPreset = readonly [value: string, label: string]

/**
 * A scope the token dialog offers: the backend's scope name, its label, and
 * an optional one-line help text shown while it is picked.
 */
export type TokenScopeOption = readonly [value: string, label: string, help?: string]

/**
 * A workspace a token can act in, for the create dialog's picker and the
 * token list's Workspace column (backend-kit 2.22.0: `POST /tokens` takes
 * `workspaceId`).
 */
export interface TokenWorkspaceOption {
  id: string
  name: string
}

export interface TokenCreatePayload {
  name: string
  expiresIn: string
  /**
   * @deprecated The kit's dialogs no longer send it (1.68.0); backend-kit
   * 1.12 ignores it. Removed in 3.0.
   */
  currentPassword?: string
  /**
   * The one scope the user picked, present only when the dialog has
   * `scopeOptions` (backend-kit `token_scopes`).
   */
  scopes?: string[]
  /**
   * The workspace the token acts in, present only when the dialog has
   * `workspaces` (backend-kit 2.22.0+); without it the server mints for the
   * request's current workspace.
   */
  workspaceId?: string
}

/** `POST /invites`: only a note; the lifetime is the server's INVITE_TTL_DAYS. */
export interface InviteCreatePayload {
  note: string
}

export interface TokenRevealMeta {
  name: string
  expires?: string | null
}

export interface InviteRevealMeta {
  note?: string
  /** When the code stops working (the created invite's `expires`); the reveal says it. */
  expires?: string | null
}
