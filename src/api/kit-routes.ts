import type {
  InviteCreatePayload,
  InviteRevealMeta,
  InviteStatus,
  TokenCreatePayload,
  TokenRevealMeta,
} from '../components/credentialTypes'
import type { EntityId } from '../types'
import type { ApiClient } from './contracts'

/**
 * The user every backend-kit application returns from `GET /auth/me`
 * (`AuthMeCoreOut`). Applications add their own fields: name them in the
 * type argument of `createKitRoutes`.
 */
export interface KitAuthUser {
  id: EntityId
  username: string
  is_admin: boolean
}

/** One API token as backend-kit lists it (`ApiTokenOut`). */
export interface KitApiToken {
  id: string
  name: string
  prefix: string
  last4: string
  created: string | null
  last_used: string | null
  expires: string | null
  status: 'active' | 'expired'
}

/** One invite as backend-kit lists it (`InviteOut`). */
export interface KitInvite {
  code: string
  note: string
  status: InviteStatus
  created: string | null
  expires: string | null
  redeemed_at: string | null
  redeemed_as: string | null
}

/** A request can be given up: the credential managers pass their signal here. */
export interface KitRouteContext {
  signal?: AbortSignal
}

export interface KitTokenRoutes<Token extends KitApiToken = KitApiToken> {
  list: (context?: KitRouteContext) => Promise<Token[]>
  /** The new token without its plaintext, and the plaintext to show once. */
  create: (payload: TokenCreatePayload, context?: KitRouteContext) => Promise<{
    item: Token
    reveal: { token: string, meta: TokenRevealMeta }
  }>
  revoke: (token: { id: EntityId }, context?: KitRouteContext) => Promise<unknown>
}

export interface KitInviteRoutes {
  list: (context?: KitRouteContext) => Promise<KitInvite[]>
  create: (payload: InviteCreatePayload, context?: KitRouteContext) => Promise<{
    item: KitInvite
    reveal: { code: string, meta: InviteRevealMeta }
  }>
  revoke: (invite: Pick<KitInvite, 'code'>, context?: KitRouteContext) => Promise<unknown>
}

export interface KitRoutes<
  User extends KitAuthUser = KitAuthUser,
  Token extends KitApiToken = KitApiToken,
> {
  /** `GET /auth/me`: the signed-in user. */
  me: (context?: KitRouteContext) => Promise<User>
  /** `/tokens`, in the shape `useTokenManager` takes. */
  tokens: KitTokenRoutes<Token>
  /** `/invites`, in the shape `useInviteManager` takes. */
  invites: KitInviteRoutes
}

/**
 * The routes backend-kit mounts in every application (`/auth/me`, `/tokens`,
 * `/invites`), typed once here instead of in each application's client.
 *
 * ```ts
 * const kit = createKitRoutes<User>(apiContext.transport)
 * const tokenManager = useTokenManager(kit.tokens)
 * const inviteManager = useInviteManager(kit.invites)
 * ```
 *
 * `/auth/me` and `/invites` belong to the instance, not to a workspace, and
 * are sent without workspace context; `/tokens` follows the client's own
 * rule, so a token is created in the active workspace where there is one.
 * The panel's payload is the request body as it is: backend-kit reads
 * `expiresIn`, `currentPassword` and `scopes`.
 */
export function createKitRoutes<
  User extends KitAuthUser = KitAuthUser,
  Token extends KitApiToken = KitApiToken,
>(api: Pick<ApiClient, 'get' | 'post' | 'delete'>): KitRoutes<User, Token> {
  return {
    me: ({ signal } = {}) => api.get<User>('/auth/me', { signal, workspace: false }),
    tokens: {
      list: ({ signal } = {}) => api.get<Token[]>('/tokens', { signal }),
      async create(payload, { signal } = {}) {
        const { plaintext, ...token } = await api.post<Token & { plaintext: string }>('/tokens', payload, { signal })
        return {
          // The plaintext is shown once and kept nowhere: not in the list either.
          item: token as unknown as Token,
          reveal: { token: plaintext, meta: { name: token.name, expires: token.expires } },
        }
      },
      revoke: ({ id }, { signal } = {}) => api.delete(`/tokens/${encodeURIComponent(String(id))}`, { signal }),
    },
    invites: {
      list: ({ signal } = {}) => api.get<KitInvite[]>('/invites', { signal, workspace: false }),
      async create(payload, { signal } = {}) {
        const invite = await api.post<KitInvite>('/invites', payload, { signal, workspace: false })
        return {
          item: invite,
          reveal: { code: invite.code, meta: { note: invite.note, expiresIn: payload.expiresIn } },
        }
      },
      revoke: ({ code }, { signal } = {}) => (
        api.delete(`/invites/${encodeURIComponent(code)}`, { signal, workspace: false })
      ),
    },
  }
}
