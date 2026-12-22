import type { RequestPathMatcher, RequestScopeResolver } from './scope'
import type { ApiError } from './transport'
import type { WorkspaceProvider } from './workspace'

export const DEFAULT_SESSION_REQUEST_TIMEOUT_MS = 15_000

export interface ApiStorage {
  getItem(key: string): string | null
  setItem(key: string, value: string): void
  removeItem(key: string): void
}

export interface ApiTokenPair {
  accessToken: string
  refreshToken: string
}

export interface ApiAccessToken {
  accessToken: string
}

export type ApiTokenSet = ApiAccessToken | ApiTokenPair
export type ApiCredentialState = 'unknown' | 'present' | 'absent'

export interface ApiRefreshOptions {
  /** Refresh endpoint relative to `baseUrl`. */
  path?: string
  /** Request payload builder. Defaults to `{ refresh_token: token }`. */
  createBody?: (refreshToken: string) => unknown
  /** Maps the refresh response to tokens stored by the client. */
  parseTokens?: (payload: unknown) => ApiTokenPair
}

export interface ApiBrowserSessionOptions {
  /** Endpoint that expires the HttpOnly refresh cookie. */
  logoutPath?: string
  /** Bearer-protected endpoint that revokes every browser session for the user. */
  revokeAllPath?: string
  /**
   * Login and registration endpoints whose cookie mutations must be ordered.
   * Defaults to `/auth/login` and `/auth/register`.
   */
  authenticationPaths?: readonly RequestPathMatcher[]
  /** Maps login/register/refresh output to the in-memory access token. */
  parseTokens?: (payload: unknown) => ApiAccessToken
  /** Coordinate cookie mutations through Web Locks (on plain http, which has none, through `localStorage`) and state through BroadcastChannel. */
  crossTab?: boolean
}

export interface ApiAuthExpiredContext {
  error: ApiError
  clearTokens: () => void
}

export interface ApiWorkspaceOptions extends WorkspaceProvider {
  /** Header used to carry workspace context. Defaults to X-Workspace-ID. */
  headerName?: string
}

export interface ApiSessionOptions {
  /** Session request deadline. Defaults to 15 seconds; false disables it. */
  timeoutMs?: number | false
  /**
   * Session bootstrap endpoints. Defaults to `/auth/me`; the configured
   * refresh endpoint is always treated as session traffic.
   */
  paths?: readonly RequestPathMatcher[]
}

export interface ApiClientOptions {
  baseUrl?: string
  /**
   * Prefix used for local token keys. `healthinator` produces
   * `healthinator_access_token` and `healthinator_refresh_token`.
   * Browser-session mode uses it only to delete keys left by legacy clients;
   * current credentials never enter Web Storage. On plain http, where tabs
   * take turns through `localStorage`, their short-lived claims carry it too,
   * and with them the session's opaque revision (docs/api-client.md).
   */
  storageNamespace: string
  storage?: ApiStorage
  fetch?: typeof globalThis.fetch
  defaultHeaders?: HeadersInit | (() => HeadersInit)
  /**
   * Name the page's time zone in `X-Timezone` on every request (the zone
   * chosen in Settings → Preferences, else the browser's), so the server's
   * "today" is the viewer's (backend-kit `request_time_zone`). On by default;
   * an `X-Timezone` in `defaultHeaders` or a request's headers wins.
   */
  timeZoneHeader?: boolean
  refresh?: false | ApiRefreshOptions
  /**
   * Keep the access token in memory and rotate the refresh token through an
   * HttpOnly cookie. `true` uses `/auth/logout`; omitted preserves the legacy
   * localStorage token-pair contract.
   */
  browserSession?: boolean | ApiBrowserSessionOptions
  /**
   * Apply a deadline to session bootstrap and refresh traffic. Enabled with a
   * 15-second deadline by default; set false to preserve unbounded requests.
   */
  session?: false | ApiSessionOptions
  /** Resolve default auth/workspace flags from the endpoint path. */
  requestScope?: false | RequestScopeResolver
  /** Add active workspace context to authenticated requests by default. */
  workspace?: false | ApiWorkspaceOptions
  onAuthExpired?: (context: ApiAuthExpiredContext) => void | Promise<void>
}

export type ApiResponseType = 'auto' | 'json' | 'text' | 'blob' | 'arrayBuffer' | 'response'

export type ApiQueryPrimitive = string | number | boolean | Date | null | undefined
export type ApiQueryValue = ApiQueryPrimitive | readonly ApiQueryPrimitive[]
export type ApiQuery = Record<string, ApiQueryValue>

export interface ApiRequestOptions extends Omit<RequestInit, 'body' | 'headers'> {
  headers?: HeadersInit
  body?: BodyInit | null
  /** JSON-serializes the value and sets Content-Type unless already set. */
  json?: unknown
  query?: ApiQuery
  responseType?: ApiResponseType
  /** Set false for login, registration, version, and other public endpoints. */
  auth?: boolean
  /** Set false when the caller must receive and handle a 401 directly. */
  refresh?: boolean
  /** Set false for auth, version, health, and workspace-management endpoints. */
  workspace?: boolean
}

/** What `ApiClient.logout` answers. */
export interface ApiLogoutResult {
  /** The single sign-on provider's sign-out page (`https://` or `http://`), or null. */
  providerLogoutUrl: string | null
}

export interface ApiClient {
  request<T>(path: string, options?: ApiRequestOptions): Promise<T>
  get<T>(path: string, options?: ApiRequestOptions): Promise<T>
  post<T>(path: string, json?: unknown, options?: ApiRequestOptions): Promise<T>
  put<T>(path: string, json?: unknown, options?: ApiRequestOptions): Promise<T>
  patch<T>(path: string, json?: unknown, options?: ApiRequestOptions): Promise<T>
  delete<T>(path: string, options?: ApiRequestOptions): Promise<T>
  getAccessToken(): string | null
  getRefreshToken(): string | null
  /** Browser-cookie state is unknown until a refresh, login, or logout resolves. */
  getCredentialState(): ApiCredentialState
  /** True when a session probe should run. Unknown browser-cookie state counts as true. */
  hasCredentials(): boolean
  setTokens(accessToken: string, refreshToken: string): void
  /** Parse login/register output according to the configured session mode. */
  setTokensFromResponse(payload: unknown): void
  clearTokens(): void
  refreshTokens(): Promise<boolean>
  /** Restore an access token before the initial session probe. */
  restoreSession(): Promise<boolean>
  /**
   * Clear local credentials and, in cookie mode, expire the server cookie.
   * A session that single sign-on started may also have to sign out at the
   * provider: `providerLogoutUrl` is where the browser goes next (the
   * backend kit's `provider_logout_url`), null when the sign-out is complete.
   */
  logout(): Promise<ApiLogoutResult>
  /** Revoke every server-side browser session owned by the authenticated user. */
  revokeAll(): Promise<void>
}
