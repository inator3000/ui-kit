import type { EntityId } from '../types'

export type TokenStatus = 'active' | 'expired' | 'revoked'

export interface TokenListItem {
  id: EntityId
  name: string
  prefix: string
  last4: string
  created: string | null
  last_used: string | null
  status: TokenStatus
}

export type InviteStatus = 'unused' | 'redeemed' | 'expired' | 'revoked'

export interface InviteListItem {
  code: string
  note: string
  status: InviteStatus
  created: string | null
  expires: string | null
  redeemed_at?: string | null
  redeemed_as?: string | null
}

export type CredentialExpiryPreset = readonly [value: string, label: string]

export interface TokenCreatePayload {
  name: string
  expiresIn: string
}

export interface InviteCreatePayload {
  note: string
  expiresIn: string
}

export interface TokenRevealMeta {
  name: string
  expires?: string | null
}

export interface InviteRevealMeta {
  note?: string
  expiresIn?: string
}
