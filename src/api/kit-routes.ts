import type {
  InviteCreatePayload,
  InviteRevealMeta,
  InviteStatus,
  TokenCreatePayload,
  TokenRevealMeta,
} from '../components/credentialTypes'
import { ACCOUNT_PREFERENCES_PATH, connectAccountPreferences, type AccountDateTimePreferences } from '../v2/datetime/preferences'
import type {
  KitAdminSettings,
  KitAdminUser,
  KitInviteSettings,
  KitPasswordReset,
  KitRegistration,
} from '../v2/credentials/admin'
import type { EntityId } from '../types'

export type {
  KitAdminSettings,
  KitAdminUser,
  KitInviteSettings,
  KitPasswordReset,
  KitRegistration,
}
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

/**
 * One invite as backend-kit lists it (`InviteOut`, or `HashedInviteOut` for
 * a table that keeps hashes). The routes below hand the managers `code: ''`
 * for a hashed invite: its code is only in the reveal, once.
 */
export interface KitInvite {
  code: string
  id?: string
  hint?: string | null
  note: string
  status: InviteStatus
  created: string | null
  expires: string | null
  redeemed_at: string | null
  redeemed_as: string | null
  /** When it was revoked (backend-kit ≥ 1.12). */
  revoked_at?: string | null
}

/**
 * One live browser session of the signed-in account as backend-kit 2.10+
 * lists it (`BrowserSessionOut`). `current` is the session the request came
 * from ("This device"); `last_active_at` its last sign-in or refresh. The
 * browser, system, device and address are `null` for a session the server
 * could not describe (an application without `BrowserSessionClientMixin`, or
 * a session from before it, until its next refresh).
 */
export interface KitBrowserSession {
  id: string
  current: boolean
  created_at: string
  last_active_at: string
  expires_at?: string
  ip_address?: string | null
  user_agent?: string | null
  browser?: string | null
  os?: string | null
  device?: 'desktop' | 'mobile' | 'tablet' | null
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

/** backend-kit's `/auth/sessions` (2.10.0+), in the shape `SettingsSessionsPage` takes. */
export interface KitSessionRoutes {
  list: (context?: KitRouteContext) => Promise<KitBrowserSession[]>
  /** Signs one session out; the calling one's id signs this browser out. */
  revoke: (session: Pick<KitBrowserSession, 'id'>, context?: KitRouteContext) => Promise<unknown>
  /** Signs out every session but the calling one. */
  revokeOthers: (context?: KitRouteContext) => Promise<{ ok: boolean, revoked: number }>
}

export interface KitInviteRoutes {
  list: (context?: KitRouteContext) => Promise<KitInvite[]>
  create: (payload: InviteCreatePayload, context?: KitRouteContext) => Promise<{
    item: KitInvite
    reveal: { code: string, meta: InviteRevealMeta }
  }>
  /** By `id` when the invite has one (a hashed invite), else by its code. */
  revoke: (invite: Pick<KitInvite, 'code' | 'id'>, context?: KitRouteContext) => Promise<unknown>
}

/** backend-kit's `/admin` routes, for an admin. */
export interface KitAdminRoutes {
  users: (context?: KitRouteContext) => Promise<KitAdminUser[]>
  disable: (user: Pick<KitAdminUser, 'id'>, context?: KitRouteContext) => Promise<KitAdminUser>
  enable: (user: Pick<KitAdminUser, 'id'>, context?: KitRouteContext) => Promise<KitAdminUser>
  setAdmin: (user: Pick<KitAdminUser, 'id'>, isAdmin: boolean, context?: KitRouteContext) => Promise<KitAdminUser>
  passwordReset: (user: Pick<KitAdminUser, 'id'>, context?: KitRouteContext) => Promise<KitPasswordReset>
  remove: (user: Pick<KitAdminUser, 'id'>, context?: KitRouteContext) => Promise<unknown>
  settings: (context?: KitRouteContext) => Promise<KitAdminSettings>
  updateSettings: (changes: Partial<KitAdminSettings>, context?: KitRouteContext) => Promise<KitAdminSettings>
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
  /** `/auth/sessions` (backend-kit 2.10.0+), for `SettingsSessionsPage`. */
  sessions: KitSessionRoutes
  /** `GET /invites/settings` (backend-kit with `setting_model`). */
  inviteSettings: (context?: KitRouteContext) => Promise<KitInviteSettings>
  /** `GET /auth/registration` (backend-kit with `setting_model` or `bootstrap`). */
  registration: (context?: KitRouteContext) => Promise<KitRegistration>
  /** `POST /auth/password-reset`: a reset code from an admin and the new password. */
  resetPassword: (payload: { code: string, newPassword: string }, context?: KitRouteContext) => Promise<unknown>
  /** `/admin` (backend-kit with `setting_model`); every route answers 403 to a non-admin. */
  admin: KitAdminRoutes
}

function hiddenCode(invite: KitInvite): KitInvite {
  // A hashed invite (it has an id) is listed without its code.
  return invite.id ? { ...invite, code: '' } : invite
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
 * The panel's payload is the request body as it is: backend-kit reads a
 * token's `expiresIn` and `scopes`, an invite's `note` (its lifetime is the
 * server's INVITE_TTL_DAYS).
 */
export function createKitRoutes<
  User extends KitAuthUser = KitAuthUser,
  Token extends KitApiToken = KitApiToken,
>(api: Pick<ApiClient, 'get' | 'post' | 'delete'> & Partial<Pick<ApiClient, 'patch'>>): KitRoutes<User, Token> {
  const instance = { workspace: false } as const
  const userPath = ({ id }: Pick<KitAdminUser, 'id'>) => `/admin/users/${encodeURIComponent(id)}`
  function patch<T>(path: string, body: unknown, signal?: AbortSignal): Promise<T> {
    if (!api.patch) throw new TypeError('createKitRoutes: the admin routes need a client with patch()')
    return api.patch<T>(path, body, { signal, ...instance })
  }
  return {
    async me({ signal } = {}) {
      const user = await api.get<User & { preferences?: AccountDateTimePreferences }>('/auth/me', { signal, workspace: false })
      // backend-kit 2.8.0+: the page writes dates the account's way from now
      // on (Settings → Account → Preferences saves them there).
      if (user && typeof user === 'object' && user.preferences && api.patch) {
        const send = api.patch
        void connectAccountPreferences({
          preferences: user.preferences,
          save: patch => send<AccountDateTimePreferences>(ACCOUNT_PREFERENCES_PATH, patch, instance),
        })
      }
      return user
    },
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
      list: async ({ signal } = {}) => (
        await api.get<(KitInvite & { code: string | null })[]>('/invites', { signal, workspace: false })
      ).map(invite => hiddenCode({ ...invite, code: invite.code ?? '' })),
      async create(payload, { signal } = {}) {
        const invite = await api.post<KitInvite>('/invites', payload, { signal, workspace: false })
        return {
          // A hashed invite's code is shown once and kept nowhere, as a token's.
          item: hiddenCode(invite),
          reveal: { code: invite.code, meta: { note: invite.note, expires: invite.expires } },
        }
      },
      revoke: ({ code, id }, { signal } = {}) => (
        id
          ? api.delete(`/invites/by-id/${encodeURIComponent(id)}`, { signal, ...instance })
          : api.delete(`/invites/${encodeURIComponent(code)}`, { signal, ...instance })
      ),
    },
    sessions: {
      list: ({ signal } = {}) => api.get<KitBrowserSession[]>('/auth/sessions', { signal, ...instance }),
      revoke: ({ id }, { signal } = {}) => api.delete(`/auth/sessions/${encodeURIComponent(id)}`, { signal, ...instance }),
      revokeOthers: ({ signal } = {}) => (
        api.post<{ ok: boolean, revoked: number }>('/auth/sessions/revoke-others', undefined, { signal, ...instance })
      ),
    },
    inviteSettings: ({ signal } = {}) => api.get<KitInviteSettings>('/invites/settings', { signal, ...instance }),
    registration: ({ signal } = {}) => api.get<KitRegistration>('/auth/registration', { signal, ...instance }),
    resetPassword: ({ code, newPassword }, { signal } = {}) => (
      api.post('/auth/password-reset', { code, new_password: newPassword }, { signal, ...instance })
    ),
    admin: {
      users: ({ signal } = {}) => api.get<KitAdminUser[]>('/admin/users', { signal, ...instance }),
      disable: (user, { signal } = {}) => api.post<KitAdminUser>(`${userPath(user)}/disable`, undefined, { signal, ...instance }),
      enable: (user, { signal } = {}) => api.post<KitAdminUser>(`${userPath(user)}/enable`, undefined, { signal, ...instance }),
      setAdmin: (user, isAdmin, { signal } = {}) => patch<KitAdminUser>(userPath(user), { is_admin: isAdmin }, signal),
      passwordReset: (user, { signal } = {}) => (
        api.post<KitPasswordReset>(`${userPath(user)}/password-reset`, undefined, { signal, ...instance })
      ),
      remove: (user, { signal } = {}) => api.delete(userPath(user), { signal, ...instance }),
      settings: ({ signal } = {}) => api.get<KitAdminSettings>('/admin/settings', { signal, ...instance }),
      updateSettings: (changes, { signal } = {}) => patch<KitAdminSettings>('/admin/settings', changes, signal),
    },
  }
}
