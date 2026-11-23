// Single sign-on (backend-kit `inator_backend_kit.oidc`): the routes, their
// payloads, and what the login and account pages say for each outcome the
// callback sends back (`?sso_error=` on the login page, `?sso_link=` on the
// account page).
import { requestFailureMessage } from '../api/errors'

/** What the routes need of an `ApiClient` (the root `createApiClient` one fits). */
interface SsoApi {
  get<T>(path: string, options?: { signal?: AbortSignal, workspace?: false }): Promise<T>
  post<T>(path: string, json?: unknown, options?: { workspace?: false }): Promise<T>
}

export interface SsoProvider {
  slug: string
  label: string
  /** `GET` here starts the sign-in (a full-page navigation, not a fetch). */
  start_url: string
}

export interface SsoSignInOptions {
  /** False while `PASSWORD_LOGIN=off` is in effect on the instance. */
  password_login: boolean
  providers: SsoProvider[]
}

export interface SsoIdentity {
  id: string
  provider: string
  label: string
  email: string | null
  created_at: string | null
  last_login_at: string | null
  /** False while it is the account's only way in. */
  can_unlink: boolean
}

export interface SsoSignInMethods {
  has_password: boolean
  /** Password sign-in on the instance (`PASSWORD_LOGIN`, lockout guard applied). */
  password_login_instance: boolean
  /** The password may go: a linked identity at the enabled provider remains. */
  can_remove_password: boolean
  identities: SsoIdentity[]
  linkable: SsoProvider[]
}

/** What the server's environment configured; nothing here is editable. */
export interface SsoAdminSettings {
  configured: boolean
  enabled: boolean
  label: string | null
  issuer: string | null
  client_id: string | null
  client_secret_set: boolean
  redirect_uri: string
  /** `OIDC_AUTO_REGISTER`. */
  registration: boolean
  /** `PASSWORD_LOGIN` as set, and whether password sign-in is on in effect. */
  password_login: boolean
  password_login_effective: boolean
  /** Why `PASSWORD_LOGIN=off` is not in effect yet; null when it is (or is on). */
  password_login_lockout: string | null
  /** Enabled accounts with no identity at the enabled provider: no way in while password sign-in is off. */
  accounts_without_sso: number
  /** `PASSWORD_LOGIN_BREAK_GLASS` is set (emergency only). */
  break_glass: boolean
  /**
   * Whether an enabled admin has linked their own account at the enabled
   * provider. Optional: a backend that leaves it out gets the warning only
   * through `password_login_lockout`, while PASSWORD_LOGIN is off.
   */
  admin_linked?: boolean
}

export interface SsoAdminTest {
  ok: boolean
  issuer: string
  algorithms: string[]
  error: string | null
}

export interface SsoRoutes {
  options: (context?: { signal?: AbortSignal }) => Promise<SsoSignInOptions>
  methods: (context?: { signal?: AbortSignal }) => Promise<SsoSignInMethods>
  /** The provider's authorization URL; the caller navigates to it. */
  link: (slug: string, currentPassword: string) => Promise<{ authorize_url: string }>
  unlink: (identity: Pick<SsoIdentity, 'id'>, currentPassword: string) => Promise<SsoSignInMethods>
  /** Remove the caller's password (needs a linked identity); an admin's reset code gives one back. */
  removePassword: (currentPassword: string) => Promise<SsoSignInMethods>
  admin: {
    settings: (context?: { signal?: AbortSignal }) => Promise<SsoAdminSettings>
    /** Discovery, JWKS and the signing algorithms of the configured provider. */
    test: () => Promise<SsoAdminTest>
  }
}

// An answer of the wrong shape (a backend without the oidc routes behind a
// catch-all, a test's generic mock) is refused like a failed request, so the
// pages fall back to what they do on an error: the login page keeps its
// password form, the account page says it could not load.
// The refusal is its own class so the pages show their own words ("Couldn’t
// load …", "That did not work") rather than "Couldn’t reach the service": the
// service did answer.
export class SsoPayloadError extends Error {
  readonly name = 'SsoPayloadError'
}

function shaped<T>(path: string, ok: (value: Record<string, unknown>) => boolean) {
  return (value: unknown): T => {
    if (typeof value === 'object' && value !== null && ok(value as Record<string, unknown>)) return value as T
    throw new SsoPayloadError(`${path} answered something that is not its single sign-on payload`)
  }
}

/** `requestFailureMessage`, with an answer of the wrong shape shown as `wrongShape` (default `fallback`). */
export function ssoFailureMessage(error: unknown, fallback: string, wrongShape = fallback): string {
  return error instanceof SsoPayloadError ? wrongShape : requestFailureMessage(error, fallback)
}

const signInOptions = shaped<SsoSignInOptions>('/auth/sign-in-options', v => typeof v.password_login === 'boolean' && Array.isArray(v.providers))
const signInMethods = shaped<SsoSignInMethods>('/auth/sign-in-methods', v => (
  typeof v.has_password === 'boolean' && typeof v.can_remove_password === 'boolean'
  && typeof v.password_login_instance === 'boolean' && Array.isArray(v.identities) && Array.isArray(v.linkable)
))
const authorizeUrl = shaped<{ authorize_url: string }>('/auth/oidc/<slug>/link', v => typeof v.authorize_url === 'string' && v.authorize_url !== '')
const adminTest = shaped<SsoAdminTest>('/admin/sso/test', v => typeof v.ok === 'boolean' && Array.isArray(v.algorithms))
const adminSettings = shaped<SsoAdminSettings>('/admin/sso', v => (
  typeof v.configured === 'boolean' && typeof v.password_login_effective === 'boolean' && typeof v.redirect_uri === 'string'
))

/** backend-kit's single sign-on routes over an `ApiClient` (instance-wide, no workspace). */
export function createSsoRoutes(api: SsoApi): SsoRoutes {
  const instance = { workspace: false } as const
  return {
    options: ({ signal } = {}) => api.get<unknown>('/auth/sign-in-options', { signal, ...instance }).then(signInOptions),
    methods: ({ signal } = {}) => api.get<unknown>('/auth/sign-in-methods', { signal, ...instance }).then(signInMethods),
    link: (slug, currentPassword) => api.post<unknown>(
      `/auth/oidc/${encodeURIComponent(slug)}/link`, { current_password: currentPassword }, instance,
    ).then(authorizeUrl),
    unlink: ({ id }, currentPassword) => api.post<unknown>(
      `/auth/identities/${encodeURIComponent(id)}/unlink`, { current_password: currentPassword }, instance,
    ).then(signInMethods),
    removePassword: currentPassword => api.post<unknown>(
      '/auth/password/remove', { current_password: currentPassword }, instance,
    ).then(signInMethods),
    admin: {
      settings: ({ signal } = {}) => api.get<unknown>('/admin/sso', { signal, ...instance }).then(adminSettings),
      test: () => api.post<unknown>('/admin/sso/test', undefined, instance).then(adminTest),
    },
  }
}

/** The login page's words for `?sso_error=<code>`; `provider` is the button's label. */
export function ssoSignInErrorMessage(code: string, provider = 'the sign-in provider'): string {
  switch (code) {
    case 'state_invalid': return 'The sign-in took too long or was started in another browser. Try again.'
    case 'cancelled': return `Sign-in was cancelled at ${provider}.`
    case 'provider_error': return `${provider} could not be reached or refused the sign-in. Try again later.`
    case 'token_invalid': return `${provider}’s answer could not be verified. Ask an admin to check the single sign-on settings.`
    case 'not_linked': return `This ${provider} account is not linked to an account here. Sign in with your password and link it in Settings → Account, or ask an admin.`
    case 'account_disabled': return 'This account is disabled; ask an admin.'
    case 'registration_unavailable': return `No account could be made for this ${provider} account. Ask an admin.`
    case 'not_configured': return 'Single sign-on is not set up on this instance.'
    case 'rate_limited': return 'Too many sign-in attempts. Wait a minute and try again.'
    default: return 'Single sign-on did not work. Try again.'
  }
}

/** The account page's words for `?sso_link=<code>`, and whether it went well. */
export function ssoLinkMessage(code: string, provider = 'the sign-in provider'): { tone: 'success' | 'error', text: string } {
  switch (code) {
    case 'linked': return { tone: 'success', text: `Linked: you can now sign in with ${provider}.` }
    case 'identity_in_use': return { tone: 'error', text: `That ${provider} account is already linked to another account here.` }
    case 'already_linked': return { tone: 'error', text: `Your account is already linked to a ${provider} account. Unlink it first.` }
    default: return { tone: 'error', text: ssoSignInErrorMessage(code, provider) }
  }
}
