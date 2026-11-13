import type { Ref } from 'vue'
import type {
  InviteCreatePayload,
  InviteListItem,
  InviteRevealMeta,
  TokenCreatePayload,
  TokenListItem,
  TokenRevealMeta,
} from '../credentials/types'
import {
  useCredentialManager,
  type CredentialManager,
  type CredentialManagerOptions,
} from '../credentials/manager'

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
} from '../credentials/manager'

export interface TokenManagerReveal {
  token: string
  meta: TokenRevealMeta
}

export interface InviteManagerReveal {
  code: string
  meta: InviteRevealMeta
}

export type TokenManagerOptions = Omit<
  CredentialManagerOptions<TokenListItem, TokenCreatePayload, TokenManagerReveal>,
  'key' | 'markRevoked'
>

export type InviteManagerOptions = Omit<
  CredentialManagerOptions<InviteListItem, InviteCreatePayload, InviteManagerReveal>,
  'key' | 'markRevoked'
>

export type TokenManager = Omit<
  CredentialManager<TokenListItem, TokenCreatePayload, TokenManagerReveal>,
  'items'
> & {
  tokens: Readonly<Ref<readonly TokenListItem[]>>
}

export type InviteManager = Omit<
  CredentialManager<InviteListItem, InviteCreatePayload, InviteManagerReveal>,
  'items'
> & {
  invites: Readonly<Ref<readonly InviteListItem[]>>
}

export function useTokenManager(options: TokenManagerOptions): TokenManager {
  const { items, ...manager } = useCredentialManager<
    TokenListItem,
    TokenCreatePayload,
    TokenManagerReveal
  >({
    ...options,
    key: token => token.id,
    markRevoked: (token): TokenListItem => ({ ...token, status: 'revoked' }),
  })
  return { ...manager, tokens: items }
}

export function useInviteManager(options: InviteManagerOptions): InviteManager {
  const { items, ...manager } = useCredentialManager<
    InviteListItem,
    InviteCreatePayload,
    InviteManagerReveal
  >({
    ...options,
    // A hashed invite is listed without its code; its id names it.
    key: invite => invite.id || invite.code,
    markRevoked: (invite): InviteListItem => ({ ...invite, status: 'revoked' }),
  })
  return { ...manager, invites: items }
}
