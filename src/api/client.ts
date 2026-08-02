import type { WorkspaceProvider } from './workspace'
import {
  requestPathMatches,
  type RequestPathMatcher,
  type RequestScopeResolver,
} from './scope'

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
  /**
   * Perform one transitional exchange with a refresh token left by the
   * legacy localStorage client. Disabled by default and ignored after a
   * browser-session logout observed in the current JavaScript realm.
   */
  migrateLegacyRefresh?: boolean
  /** Coordinate cookie mutations through Web Locks and state through BroadcastChannel. */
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
   * current credentials and cross-tab state never enter Web Storage.
   */
  storageNamespace: string
  storage?: ApiStorage
  fetch?: typeof globalThis.fetch
  defaultHeaders?: HeadersInit | (() => HeadersInit)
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
  /** Clear local credentials and, in cookie mode, expire the server cookie. */
  logout(): Promise<void>
  /** Revoke every server-side browser session owned by the authenticated user. */
  revokeAll(): Promise<void>
}

export class ApiError extends Error {
  readonly name = 'ApiError'
  readonly status: number
  readonly statusText: string
  readonly detail: string
  readonly body: unknown
  readonly url: string
  readonly method: string
  readonly response: Response

  constructor(response: Response, detail: string, body: unknown, method: string) {
    super(detail || `HTTP ${response.status}`)
    this.status = response.status
    this.statusText = response.statusText
    this.detail = detail || `HTTP ${response.status}`
    this.body = body
    this.url = response.url
    this.method = method
    this.response = response
  }
}

export function isApiError(error: unknown): error is ApiError {
  return error instanceof ApiError
}

function queryValue(value: Exclude<ApiQueryPrimitive, null | undefined>): string {
  return value instanceof Date ? value.toISOString() : String(value)
}

/** Append encoded query values while preserving an existing query and hash. */
export function withQuery(path: string, values: ApiQuery = {}): string {
  const hashIndex = path.indexOf('#')
  const hash = hashIndex >= 0 ? path.slice(hashIndex) : ''
  const pathWithoutHash = hashIndex >= 0 ? path.slice(0, hashIndex) : path
  const queryIndex = pathWithoutHash.indexOf('?')
  const pathname = queryIndex >= 0 ? pathWithoutHash.slice(0, queryIndex) : pathWithoutHash
  const params = new URLSearchParams(queryIndex >= 0 ? pathWithoutHash.slice(queryIndex + 1) : '')

  for (const [key, rawValue] of Object.entries(values)) {
    const items = Array.isArray(rawValue) ? rawValue : [rawValue]
    const populated = items.filter(
      (item): item is Exclude<ApiQueryPrimitive, null | undefined> => item !== null && item !== undefined && item !== '',
    )
    if (!populated.length) continue
    params.delete(key)
    for (const item of populated) params.append(key, queryValue(item))
  }

  const encoded = params.toString()
  return `${pathname}${encoded ? `?${encoded}` : ''}${hash}`
}

function memoryStorage(): ApiStorage {
  const values = new Map<string, string>()
  return {
    getItem: (key) => values.get(key) ?? null,
    setItem: (key, value) => values.set(key, value),
    removeItem: (key) => values.delete(key),
  }
}

function defaultStorage(): ApiStorage {
  try {
    if (typeof globalThis.localStorage !== 'undefined') return globalThis.localStorage
  } catch {
    // Sandboxed browsers may expose localStorage while denying access to it.
  }
  return memoryStorage()
}

// Browser-session coordination deliberately lives outside Web Storage. The
// in-memory map keeps clients in the same JavaScript realm coherent, while a
// BroadcastChannel carries revisions between tabs. A full reload starts from
// `unknown` and proves the HttpOnly cookie through `/auth/refresh`.
const browserSessionMarkers = new Map<string, string>()
const browserSessionChannels = new Map<string, BroadcastChannel>()

function enableBrowserSessionBroadcast(key: string): void {
  if (
    browserSessionChannels.has(key)
    || typeof globalThis.window === 'undefined'
    || typeof globalThis.BroadcastChannel !== 'function'
  ) return

  const channel = new globalThis.BroadcastChannel(`inator-browser-session:${key}`)
  channel.addEventListener('message', (event: MessageEvent<unknown>) => {
    if (typeof event.data === 'string') browserSessionMarkers.set(key, event.data)
  })
  browserSessionChannels.set(key, channel)
}

function readSharedBrowserSessionMarker(key: string): string | null {
  return browserSessionMarkers.get(key) ?? null
}

function writeSharedBrowserSessionMarker(key: string, marker: string): void {
  browserSessionMarkers.set(key, marker)
  browserSessionChannels.get(key)?.postMessage(marker)
}

function resolveHeaders(value: ApiClientOptions['defaultHeaders']): Headers {
  return new Headers(typeof value === 'function' ? value() : value)
}

function mergeHeaders(defaults: ApiClientOptions['defaultHeaders'], requestHeaders?: HeadersInit): Headers {
  const headers = resolveHeaders(defaults)
  new Headers(requestHeaders).forEach((value, key) => headers.set(key, value))
  return headers
}

function isFormData(value: unknown): value is FormData {
  return typeof FormData !== 'undefined' && value instanceof FormData
}

function joinUrl(baseUrl: string, path: string): string {
  if (/^[a-z][a-z\d+.-]*:\/\//i.test(path)) return path
  if (!baseUrl) return path
  return `${baseUrl.replace(/\/+$/, '')}/${path.replace(/^\/+/, '')}`
}

function absoluteOrigin(value: string, base?: string): string | null {
  try {
    return base ? new URL(value, base).origin : new URL(value).origin
  } catch {
    return null
  }
}

function timeoutSignal(timeoutMs: number): AbortSignal {
  if (typeof AbortSignal.timeout === 'function') return AbortSignal.timeout(timeoutMs)

  const controller = new AbortController()
  globalThis.setTimeout(() => {
    const reason = typeof DOMException === 'function'
      ? new DOMException(`The operation timed out after ${timeoutMs} ms`, 'TimeoutError')
      : Object.assign(new Error(`The operation timed out after ${timeoutMs} ms`), { name: 'TimeoutError' })
    controller.abort(reason)
  }, timeoutMs)
  return controller.signal
}

function messageFromValue(value: unknown): string {
  if (typeof value === 'string') return value
  if (Array.isArray(value)) {
    const messages = value.map(messageFromValue).filter(Boolean)
    return messages.join(' · ')
  }
  if (value && typeof value === 'object') {
    if ('msg' in value && typeof value.msg === 'string') return value.msg
    if ('detail' in value) return messageFromValue(value.detail)
    if ('message' in value && typeof value.message === 'string') {
      const nested = 'errors' in value ? messageFromValue(value.errors) : ''
      return nested ? `${value.message}: ${nested}` : value.message
    }
    try {
      return JSON.stringify(value)
    } catch {
      return ''
    }
  }
  return value === null || value === undefined ? '' : String(value)
}

async function responsePayload(response: Response): Promise<{ body: unknown; text: string }> {
  const text = await response.text()
  if (!text) return { body: null, text: '' }
  const contentType = response.headers.get('content-type')?.toLowerCase() ?? ''
  if (contentType.includes('json') || /^\s*[\[{]/.test(text)) {
    try {
      const body: unknown = JSON.parse(text)
      return { body, text }
    } catch {
      // Return the source text when a server mislabels an invalid JSON body.
    }
  }
  return { body: text, text }
}

async function apiError(response: Response, method: string): Promise<ApiError> {
  const { body, text } = await responsePayload(response)
  return new ApiError(response, messageFromValue(body) || text || `HTTP ${response.status}`, body, method)
}

function defaultTokenParser(payload: unknown): ApiTokenPair {
  if (!payload || typeof payload !== 'object') throw new TypeError('Refresh response must be an object')
  const accessToken = 'access_token' in payload ? payload.access_token : undefined
  const refreshToken = 'refresh_token' in payload ? payload.refresh_token : undefined
  if (typeof accessToken !== 'string' || !accessToken || typeof refreshToken !== 'string' || !refreshToken) {
    throw new TypeError('Refresh response must contain access_token and refresh_token')
  }
  return { accessToken, refreshToken }
}

function browserTokenParser(payload: unknown): ApiAccessToken {
  if (!payload || typeof payload !== 'object') throw new TypeError('Auth response must be an object')
  const accessToken = 'access_token' in payload ? payload.access_token : undefined
  if (typeof accessToken !== 'string' || !accessToken) {
    throw new TypeError('Auth response must contain access_token')
  }
  return { accessToken }
}

async function parseSuccess<T>(response: Response, responseType: ApiResponseType, method: string): Promise<T> {
  if (responseType === 'response') return response as T
  if (response.status === 204 || response.status === 205 || method === 'HEAD') return undefined as T
  if (responseType === 'blob') return await response.blob() as T
  if (responseType === 'arrayBuffer') return await response.arrayBuffer() as T

  const contentType = response.headers.get('content-type')?.toLowerCase() ?? ''
  if (responseType === 'text') return await response.text() as T
  if (responseType === 'json' || contentType.includes('json')) {
    const text = await response.text()
    return (text ? JSON.parse(text) : undefined) as T
  }
  if (contentType.startsWith('text/') || !contentType) {
    const text = await response.text()
    return (text || undefined) as T
  }
  return await response.blob() as T
}

/**
 * Create an endpoint-agnostic API client. The client owns credential storage
 * (persistent legacy pairs or memory-only cookie sessions), refresh
 * concurrency, one authenticated retry, response decoding, and errors;
 * consuming apps keep their domain-specific endpoint functions and types.
 */
export function createApiClient(options: ApiClientOptions): ApiClient {
  const namespace = options.storageNamespace.trim().replace(/_+$/, '')
  if (!namespace) throw new TypeError('storageNamespace is required')
  const baseUrl = options.baseUrl ?? '/api'
  const browserLocation = typeof globalThis.location === 'undefined'
    ? undefined
    : globalThis.location.href
  const trustedOrigin = absoluteOrigin(baseUrl, browserLocation)
  const storage = options.storage ?? defaultStorage()
  const fetcher = options.fetch ?? globalThis.fetch
  if (typeof fetcher !== 'function') throw new TypeError('A fetch implementation is required')

  const accessKey = `${namespace}_access_token`
  const refreshKey = `${namespace}_refresh_token`
  const browserStateKey = `${namespace}_browser_session_state`
  const browserSessionOptions: ApiBrowserSessionOptions | null = options.browserSession === true
    ? {}
    : options.browserSession || null
  const browserCrossTab = Boolean(
    browserSessionOptions && browserSessionOptions.crossTab !== false,
  )
  const browserSessionCoordinationKey = `${namespace}:${trustedOrigin ?? 'same-origin'}`
  if (browserSessionOptions && browserCrossTab) {
    enableBrowserSessionBroadcast(browserSessionCoordinationKey)
  }
  const refreshOptions = options.refresh === false ? null : options.refresh ?? {}
  if (browserSessionOptions && !refreshOptions) {
    throw new TypeError('browserSession requires refresh support')
  }
  const sessionOptions = options.session === false ? null : options.session ?? {}
  const configuredSessionTimeout = sessionOptions?.timeoutMs ?? DEFAULT_SESSION_REQUEST_TIMEOUT_MS
  const sessionTimeoutMs = configuredSessionTimeout === false ? null : configuredSessionTimeout
  if (sessionTimeoutMs !== null && (!Number.isFinite(sessionTimeoutMs) || sessionTimeoutMs <= 0)) {
    throw new TypeError('session.timeoutMs must be a positive finite number or false')
  }
  const sessionPaths = sessionOptions?.paths ?? ['/auth/me']
  const refreshPath = refreshOptions?.path ?? '/auth/refresh'
  const logoutPath = browserSessionOptions?.logoutPath ?? '/auth/logout'
  const revokeAllPath = browserSessionOptions?.revokeAllPath ?? '/auth/revoke-all'
  const authenticationPaths = browserSessionOptions?.authenticationPaths
    ?? ['/auth/login', '/auth/register']
  const assertBrowserSessionEndpoint = (
    path: string,
    optionName: string,
  ) => {
    if (!browserSessionOptions) return
    const endpointOrigin = absoluteOrigin(
      joinUrl(baseUrl, path),
      browserLocation,
    )
    if (endpointOrigin !== trustedOrigin) {
      throw new TypeError(
        `${optionName} must target the configured API origin`,
      )
    }
  }
  assertBrowserSessionEndpoint(refreshPath, 'refresh.path')
  assertBrowserSessionEndpoint(logoutPath, 'browserSession.logoutPath')
  assertBrowserSessionEndpoint(revokeAllPath, 'browserSession.revokeAllPath')
  const requestScope = options.requestScope === false ? null : options.requestScope ?? null
  const workspaceOptions = options.workspace === false ? null : options.workspace ?? null
  const workspaceHeaderName = workspaceOptions?.headerName?.trim() || 'X-Workspace-ID'
  let authGeneration = 0
  let sessionGeneration = 0
  let refreshInFlight: { generation: number; promise: Promise<boolean> } | null = null
  let expiryInFlight: {
    sessionGeneration: number
    promise: Promise<void>
  } | null = null
  let memoryAccessToken: string | null = null
  let legacyRefreshMigration = browserSessionOptions?.migrateLegacyRefresh
    ? storage.getItem(refreshKey)
    : null
  let cookieMutationTail: Promise<void> = Promise.resolve()
  let cookieMutationSequence = 0
  let activeCookieMutationSequence: number | null = null
  const localBrowserMarkerSequences = new Map<string, number | null>()
  let logoutEpoch = 0
  let logoutTerminal = false
  let refreshBlocked = false
  let authenticationExchangeSequence = 0
  let latestAuthenticationExchange = 0
  type BrowserSessionState = 'present' | 'absent'
  type BrowserSessionMarker = {
    raw: string
    revision: string
    state: BrowserSessionState
  }
  const parseBrowserSessionMarker = (raw: string | null): BrowserSessionMarker | null => {
    if (!raw) return null
    const separator = raw.indexOf(':')
    if (separator <= 0) return null
    const state = raw.slice(0, separator)
    const revision = raw.slice(separator + 1)
    if ((state !== 'present' && state !== 'absent') || !revision) return null
    return { raw, revision, state }
  }
  const readBrowserSessionMarkerRaw = () => (
    browserSessionOptions
      ? readSharedBrowserSessionMarker(browserSessionCoordinationKey)
      : null
  )
  const readBrowserSessionMarker = () => (
    parseBrowserSessionMarker(readBrowserSessionMarkerRaw())
  )
  const newBrowserSessionRevision = () => {
    const randomUuid = globalThis.crypto?.randomUUID?.()
    return randomUuid ?? `${Date.now().toString(36)}-${Math.random().toString(36).slice(2)}`
  }
  let observedBrowserSessionMarker = readBrowserSessionMarker()
  const sharedLogoutBlocksBootstrap = Boolean(
    observedBrowserSessionMarker?.state === 'absent',
  )
  if (sharedLogoutBlocksBootstrap) {
    storage.removeItem(refreshKey)
    legacyRefreshMigration = null
  }
  let browserCredentialState: ApiCredentialState = sharedLogoutBlocksBootstrap
    ? 'absent'
    : 'unknown'
  if (sharedLogoutBlocksBootstrap) refreshBlocked = true
  type BrowserLockManager = {
    request<T>(name: string, callback: () => T | PromiseLike<T>): Promise<T>
  }
  const browserLockManager: BrowserLockManager | undefined = (
    browserCrossTab
    && typeof globalThis.navigator !== 'undefined'
  )
    ? (globalThis.navigator as unknown as {
        locks?: BrowserLockManager
      }).locks
    : undefined
  const browserLockName = `${namespace}:inator-browser-session:${trustedOrigin ?? 'same-origin'}`
  const responseAuthenticationExchange = new WeakMap<object, {
    id: number
    logoutEpoch: number
    browserSessionRevision?: string
  }>()
  const responseBrowserSessionRevision = new WeakMap<Response, string>()

  if (browserSessionOptions) {
    // A legacy bearer is never reused. A persisted legacy refresh token is
    // staged only when the consumer explicitly opts into one migration.
    storage.removeItem(accessKey)
    // Older browser-session releases persisted a non-secret revision marker.
    // Remove it once and never write it back.
    storage.removeItem(browserStateKey)
    if (!browserSessionOptions.migrateLegacyRefresh) {
      storage.removeItem(refreshKey)
    }
  }

  const writeBrowserSessionMarker = (
    state: BrowserSessionState,
  ): BrowserSessionMarker | null => {
    if (!browserSessionOptions) return null
    const revision = newBrowserSessionRevision()
    const marker = {
      raw: `${state}:${revision}`,
      revision,
      state,
    }
    writeSharedBrowserSessionMarker(browserSessionCoordinationKey, marker.raw)
    observedBrowserSessionMarker = marker
    localBrowserMarkerSequences.set(marker.raw, activeCookieMutationSequence)
    if (localBrowserMarkerSequences.size > 16) {
      const oldest = localBrowserMarkerSequences.keys().next().value
      if (oldest !== undefined) localBrowserMarkerSequences.delete(oldest)
    }
    return marker
  }

  const syncBrowserSessionMarker = ({
    preserveRefresh = false,
  }: {
    preserveRefresh?: boolean
  } = {}) => {
    if (!browserSessionOptions) return
    const marker = readBrowserSessionMarker()
    if (!marker || marker.raw === observedBrowserSessionMarker?.raw) return

    observedBrowserSessionMarker = marker
    authGeneration += 1
    sessionGeneration += 1
    if (!preserveRefresh) refreshInFlight = null
    memoryAccessToken = null
    if (marker.state === 'absent') {
      browserCredentialState = 'absent'
      refreshBlocked = true
      storage.removeItem(refreshKey)
      legacyRefreshMigration = null
    } else {
      browserCredentialState = 'unknown'
      refreshBlocked = false
    }
  }

  const getAccessToken = () => {
    if (browserSessionOptions) {
      syncBrowserSessionMarker()
      return memoryAccessToken
    }
    return storage.getItem(accessKey)
  }
  const getRefreshToken = () => (
    browserSessionOptions ? null : storage.getItem(refreshKey)
  )
  const getCredentialState = (): ApiCredentialState => {
    if (browserSessionOptions) {
      syncBrowserSessionMarker()
      return browserCredentialState
    }
    return getAccessToken() || getRefreshToken() ? 'present' : 'absent'
  }
  const hasCredentials = () => (
    getCredentialState() !== 'absent'
  )
  const finishLegacyMigration = () => {
    if (!browserSessionOptions || legacyRefreshMigration === null) return
    storage.removeItem(refreshKey)
    legacyRefreshMigration = null
  }
  const storeTokens = (
    accessToken: string,
    refreshToken?: string,
    {
      migrated = false,
      browserSessionRevision,
    }: {
      migrated?: boolean
      browserSessionRevision?: string
    } = {},
  ) => {
    if (!accessToken) throw new TypeError('accessToken is required')
    if (!browserSessionOptions && !refreshToken) {
      throw new TypeError('refreshToken is required in legacy session mode')
    }
    authGeneration += 1
    refreshInFlight = null
    if (browserSessionOptions) {
      syncBrowserSessionMarker()
      if (browserSessionOptions) {
        const currentMarker = observedBrowserSessionMarker
        if (browserSessionRevision) {
          if (
            currentMarker?.state !== 'present'
            || currentMarker.revision !== browserSessionRevision
          ) {
            throw staleSessionError()
          }
        } else if (currentMarker?.state === 'absent') {
          throw staleSessionError()
        } else if (!currentMarker) {
          browserSessionRevision = writeBrowserSessionMarker('present')?.revision
        } else {
          browserSessionRevision = currentMarker.revision
        }
      }
      memoryAccessToken = accessToken
      browserCredentialState = 'present'
      refreshBlocked = false
      if (migrated) finishLegacyMigration()
      return
    }
    storage.setItem(accessKey, accessToken)
    storage.setItem(refreshKey, refreshToken!)
  }
  const removeTokens = ({
    removeLegacyMigration = true,
    state = 'absent',
    publishBrowserState = false,
  }: {
    removeLegacyMigration?: boolean
    state?: ApiCredentialState
    publishBrowserState?: boolean
  } = {}) => {
    if (browserSessionOptions && publishBrowserState) {
      writeBrowserSessionMarker('absent')
    }
    authGeneration += 1
    refreshInFlight = null
    memoryAccessToken = null
    storage.removeItem(accessKey)
    if (browserSessionOptions) {
      browserCredentialState = state
      if (removeLegacyMigration) finishLegacyMigration()
      return
    }
    storage.removeItem(refreshKey)
  }
  const setTokens = (accessToken: string, refreshToken?: string) => {
    if (browserSessionOptions) {
      if (logoutTerminal) throw staleSessionError()
      sessionGeneration += 1
      storeTokens(accessToken, refreshToken, { migrated: true })
      return
    }
    sessionGeneration += 1
    storeTokens(accessToken, refreshToken)
  }
  const parseTokens = (payload: unknown): ApiTokenSet => (
    browserSessionOptions
      ? (browserSessionOptions.parseTokens ?? browserTokenParser)(payload)
      : (refreshOptions?.parseTokens ?? defaultTokenParser)(payload)
  )
  const setTokensFromResponse = (payload: unknown) => {
    const exchange = payload && typeof payload === 'object'
      ? responseAuthenticationExchange.get(payload)
      : undefined
    if (
      browserSessionOptions
      && (
        logoutTerminal
        || (
          exchange
          && (
            exchange.id !== latestAuthenticationExchange
            || exchange.logoutEpoch !== logoutEpoch
            || (
              exchange.browserSessionRevision !== undefined
              && exchange.browserSessionRevision
                !== readBrowserSessionMarker()?.revision
            )
          )
        )
      )
    ) {
      throw staleSessionError()
    }
    const tokens = parseTokens(payload)
    if (browserSessionOptions) {
      sessionGeneration += 1
      storeTokens(
        tokens.accessToken,
        'refreshToken' in tokens ? tokens.refreshToken : undefined,
        {
          migrated: true,
          browserSessionRevision: exchange?.browserSessionRevision,
        },
      )
      return
    }
    setTokens(
      tokens.accessToken,
      'refreshToken' in tokens ? tokens.refreshToken : undefined,
    )
  }
  const clearTokens = () => {
    if (browserSessionOptions && logoutTerminal) {
      // beginLogout() already cleared this tab and published the tombstone.
      // Auth-store cleanup commonly calls clearTokens() again in a finally
      // block; repeating the write could erase a newer login from another tab.
      syncBrowserSessionMarker()
      return
    }
    sessionGeneration += 1
    if (browserSessionOptions) refreshBlocked = true
    removeTokens({ publishBrowserState: Boolean(browserSessionOptions) })
  }

  const enqueueCookieMutation = <T>(operation: () => Promise<T>): Promise<T> => {
    const sequence = ++cookieMutationSequence
    const run = async () => {
      const previousSequence = activeCookieMutationSequence
      activeCookieMutationSequence = sequence
      try {
        return await operation()
      } finally {
        activeCookieMutationSequence = previousSequence
      }
    }
    const execute = () => (
      browserLockManager
        ? browserLockManager.request(browserLockName, run)
        : run()
    )
    const result = cookieMutationTail.then(execute, execute)
    cookieMutationTail = result.then(() => undefined, () => undefined)
    return result
  }

  const sessionRequestSignal = (path: string, signal?: AbortSignal | null): AbortSignal | undefined => {
    if (signal) return signal
    if (sessionTimeoutMs === null || !sessionOptions) return undefined
    const isSessionRequest = requestPathMatches(path, refreshPath)
      || sessionPaths.some((matcher) => requestPathMatches(path, matcher))
    return isSessionRequest ? timeoutSignal(sessionTimeoutMs) : undefined
  }

  async function performRefresh(generation: number): Promise<boolean> {
    if (!refreshOptions) return false
    syncBrowserSessionMarker()
    if (
      browserSessionOptions
      && logoutTerminal
      && observedBrowserSessionMarker?.state === 'present'
    ) {
      // A newer successful login/register in another tab intentionally
      // establishes a different shared cookie session.
      logoutTerminal = false
    }
    if (
      browserSessionOptions
      && (
        logoutTerminal
        || refreshBlocked
        || browserCredentialState === 'absent'
      )
    ) return false
    const refreshToken = browserSessionOptions
      ? legacyRefreshMigration
      : getRefreshToken()
    if (!browserSessionOptions && !refreshToken) return false
    let expectedGeneration = generation
    let browserStateAtStart = readBrowserSessionMarkerRaw()
    let browserSessionRevision = parseBrowserSessionMarker(
      browserStateAtStart,
    )
    const authStateIsCurrent = () => (
      authGeneration === expectedGeneration
      && (!browserSessionOptions || readBrowserSessionMarkerRaw() === browserStateAtStart)
      && (
        browserSessionOptions
          ? !logoutTerminal && !refreshBlocked
          : getRefreshToken() === refreshToken
      )
    )
    const path = refreshPath
    const headers = mergeHeaders(options.defaultHeaders)
    if ((!browserSessionOptions || refreshToken) && !headers.has('Content-Type')) {
      headers.set('Content-Type', 'application/json')
    }
    const fetchRefresh = () => fetcher(joinUrl(baseUrl, path), {
      method: 'POST',
      headers,
      body: browserSessionOptions && !refreshToken
        ? undefined
        : JSON.stringify(
            (refreshOptions.createBody
              ?? ((token: string) => ({ refresh_token: token })))(refreshToken!),
          ),
      credentials: browserSessionOptions ? 'include' : undefined,
      signal: sessionRequestSignal(path),
    })
    const adoptQueuedBrowserSession = () => {
      if (!browserSessionOptions) return
      const currentRaw = readBrowserSessionMarkerRaw()
      if (currentRaw === browserStateAtStart) return
      const currentMarker = parseBrowserSessionMarker(currentRaw)
      if (currentMarker?.state !== 'present') return

      if (memoryAccessToken === null && browserCredentialState !== 'present') {
        // Another cold tab established the shared cookie session while this
        // refresh waited for the Web Lock. It is safe to adopt without
        // invalidating the request that initiated this bootstrap.
        observedBrowserSessionMarker = currentMarker
        browserCredentialState = 'unknown'
        refreshBlocked = false
      } else {
        // A live local identity was replaced before this refresh began its
        // network exchange. Clear it, but preserve this queued single-flight
        // refresh so it can bootstrap the newer shared cookie.
        syncBrowserSessionMarker({ preserveRefresh: true })
        expectedGeneration = authGeneration
      }
      browserStateAtStart = currentRaw
      browserSessionRevision = currentMarker
    }
    const installBrowserRefresh = async (response: Response): Promise<boolean> => {
      if (!response.ok || !authStateIsCurrent()) return false
      const payload = await parseSuccess<unknown>(response, 'json', 'POST')
      const tokens = parseTokens(payload)
      if (!authStateIsCurrent()) return false
      if (
        browserSessionOptions
        && browserSessionRevision?.state !== 'present'
        && readBrowserSessionMarkerRaw() === browserStateAtStart
      ) {
        browserSessionRevision = writeBrowserSessionMarker('present')
      }
      try {
        storeTokens(
          tokens.accessToken,
          'refreshToken' in tokens ? tokens.refreshToken : undefined,
          {
            migrated: Boolean(refreshToken),
            browserSessionRevision: browserSessionRevision?.revision,
          },
        )
      } catch (error) {
        if (error instanceof Error && error.name === 'AbortError') return false
        throw error
      }
      return true
    }
    let response: Response
    let browserRefreshInstalled = false
    let browserRefreshRejected = false
    try {
      if (browserSessionOptions) {
        const result = await enqueueCookieMutation(async () => {
            adoptQueuedBrowserSession()
            if (!authStateIsCurrent()) {
              throw staleSessionError()
            }
            const queuedResponse = await fetchRefresh()
            const rejected = (
              queuedResponse.status === 401
              && authStateIsCurrent()
            )
            if (rejected) {
              refreshBlocked = true
              removeTokens({ publishBrowserState: true })
            }
            return {
              response: queuedResponse,
              installed: rejected
                ? false
                : await installBrowserRefresh(queuedResponse),
              rejected,
            }
          })
        response = result.response
        browserRefreshInstalled = result.installed
        browserRefreshRejected = result.rejected
      } else {
        response = await fetchRefresh()
      }
    } catch (error) {
      if (!authStateIsCurrent()) return false
      throw error
    }
    if (browserRefreshInstalled) return true
    if (browserRefreshRejected) return false
    if (!authStateIsCurrent()) return false
    if (response.status === 401) {
      if (browserSessionOptions) refreshBlocked = true
      removeTokens({ publishBrowserState: Boolean(browserSessionOptions) })
      return false
    }
    if (response.status === 403) {
      const error = await apiError(response, 'POST')
      if (!authStateIsCurrent()) return false
      throw error
    }
    if (!response.ok) {
      const error = await apiError(response, 'POST')
      if (!authStateIsCurrent()) return false
      throw error
    }
    if (browserSessionOptions) return false
    let payload: unknown
    try {
      payload = await parseSuccess<unknown>(response, 'json', 'POST')
    } catch (error) {
      if (!authStateIsCurrent()) return false
      throw error
    }
    const tokens = parseTokens(payload)
    if (!authStateIsCurrent()) return false
    // Refresh rotation belongs to the same logical authenticated session.
    // Explicit setTokens() calls represent login/account replacement instead.
    try {
      storeTokens(
        tokens.accessToken,
        'refreshToken' in tokens ? tokens.refreshToken : undefined,
        {
          migrated: false,
        },
      )
    } catch (error) {
      if (error instanceof Error && error.name === 'AbortError') return false
      throw error
    }
    return true
  }

  function refreshTokens(): Promise<boolean> {
    syncBrowserSessionMarker()
    if (
      browserSessionOptions
      && logoutTerminal
      && observedBrowserSessionMarker?.state === 'present'
    ) {
      logoutTerminal = false
    }
    const generation = authGeneration
    if (refreshInFlight?.generation === generation) return refreshInFlight.promise
    let promise!: Promise<boolean>
    promise = (async () => {
      try {
        return await performRefresh(generation)
      } finally {
        if (refreshInFlight?.promise === promise) refreshInFlight = null
      }
    })()
    refreshInFlight = { generation, promise }
    return promise
  }

  async function restoreSession(): Promise<boolean> {
    for (let attempt = 0; attempt < 2; attempt += 1) {
      if (getAccessToken()) return true
      if (!hasCredentials()) return false
      if (await refreshTokens()) return true
    }
    // A refresh can become stale when another tab replaces the shared cookie
    // session. Keep that newer session authoritative and let the user probe's
    // normal retry path settle exceptionally busy cross-tab races.
    return Boolean(getAccessToken()) || hasCredentials()
  }

  function staleSessionError(): Error {
    const error = new Error(
      'Authenticated session changed while the request was in flight',
    )
    error.name = 'AbortError'
    return error
  }

  type CookieMutationContext =
    | {
        kind: 'authenticate'
        exchangeId: number
        logoutEpoch: number
        requestedAfterLogout: boolean
        browserStateAtRequest: string | null
      }
    | {
        kind: 'logout'
        logoutEpoch: number
      }
    | {
        kind: 'refresh'
        logoutEpoch: number
      }

  const beginLogout = (): CookieMutationContext => {
    logoutEpoch += 1
    logoutTerminal = true
    refreshBlocked = true
    latestAuthenticationExchange = ++authenticationExchangeSequence
    sessionGeneration += 1
    removeTokens({ publishBrowserState: true })
    return { kind: 'logout', logoutEpoch }
  }

  const prepareCookieMutation = (
    path: string,
    requestOptions: ApiRequestOptions,
  ): CookieMutationContext | undefined => {
    if (!browserSessionOptions) return undefined
    const method = (requestOptions.method ?? 'GET').toUpperCase()
    if (method !== 'POST') return undefined
    if (requestPathMatches(path, logoutPath)) {
      assertBrowserSessionEndpoint(path, 'Browser-session mutation')
      return beginLogout()
    }
    if (requestPathMatches(path, refreshPath)) {
      assertBrowserSessionEndpoint(path, 'Browser-session mutation')
      return { kind: 'refresh', logoutEpoch }
    }
    if (!authenticationPaths.some((matcher) => requestPathMatches(path, matcher))) {
      return undefined
    }
    assertBrowserSessionEndpoint(path, 'Browser-session mutation')

    const requestedAfterLogout = logoutTerminal
    const exchangeId = ++authenticationExchangeSequence
    latestAuthenticationExchange = exchangeId
    sessionGeneration += 1
    authGeneration += 1
    refreshInFlight = null
    memoryAccessToken = null
    browserCredentialState = 'unknown'
    refreshBlocked = true
    return {
      kind: 'authenticate',
      exchangeId,
      logoutEpoch,
      requestedAfterLogout,
      browserStateAtRequest: readBrowserSessionMarkerRaw(),
    }
  }

  const authenticationMarkerIsCurrent = (
    mutation: Extract<CookieMutationContext, { kind: 'authenticate' }>,
  ): boolean => {
    if (!browserSessionOptions) return true
    const currentRaw = readBrowserSessionMarkerRaw()
    if (currentRaw === mutation.browserStateAtRequest) return true
    if (!currentRaw || activeCookieMutationSequence === null) return false
    const localSequence = localBrowserMarkerSequences.get(currentRaw)
    return (
      localSequence !== undefined
      && localSequence !== null
      && localSequence < activeCookieMutationSequence
    )
  }

  const cookieMutationIsCurrent = (
    mutation: CookieMutationContext,
  ): boolean => {
    if (mutation.kind === 'logout') return mutation.logoutEpoch === logoutEpoch
    if (mutation.kind === 'refresh') {
      return !logoutTerminal && mutation.logoutEpoch === logoutEpoch
    }
    return (
      mutation.exchangeId === latestAuthenticationExchange
      && mutation.logoutEpoch === logoutEpoch
      && !logoutTerminal
    )
  }

  async function authExpired(
    error: ApiError,
    expectedSessionGeneration: number,
  ): Promise<never> {
    if (sessionGeneration !== expectedSessionGeneration) {
      throw staleSessionError()
    }

    clearTokens()
    const expiredSessionGeneration = sessionGeneration
    if (expiryInFlight?.sessionGeneration !== expiredSessionGeneration) {
      const clearExpiredTokens = () => {
        if (sessionGeneration === expiredSessionGeneration) removeTokens()
      }
      const expiry: {
        sessionGeneration: number
        promise: Promise<void>
      } = {
        sessionGeneration: expiredSessionGeneration,
        promise: Promise.resolve(),
      }
      expiryInFlight = expiry
      expiry.promise = Promise.resolve()
        .then(() => options.onAuthExpired?.({
            error,
            clearTokens: clearExpiredTokens,
          }))
        .then(() => undefined)
        .finally(() => {
          if (expiryInFlight === expiry) expiryInFlight = null
        })
    }
    const expiry = expiryInFlight
    if (expiry) await expiry.promise
    throw error
  }

  async function requestAttempt<T>(
    path: string,
    requestOptions: ApiRequestOptions,
    attempt: number,
    cookieMutation?: CookieMutationContext,
  ): Promise<T> {
    if (cookieMutation) {
      assertBrowserSessionEndpoint(path, 'Browser-session mutation')
    }
    const {
      json,
      query,
      responseType = 'auto',
      auth: requestAuth,
      refresh = true,
      workspace: requestWorkspace,
      headers: requestHeaders,
      body: requestBody,
      ...fetchOptions
    } = requestOptions
    const scope = requestScope?.(path)
    const auth = requestAuth ?? scope?.auth ?? true
    const workspace = requestWorkspace ?? scope?.workspace ?? true
    const requestOrigin = absoluteOrigin(path)
    if (
      requestOrigin
      && requestOrigin !== trustedOrigin
      && (auth || workspace)
    ) {
      throw new TypeError(
        'Cross-origin requests require auth: false and workspace: false',
      )
    }
    const hasJson = Object.prototype.hasOwnProperty.call(requestOptions, 'json')
    if (hasJson && requestBody !== undefined && requestBody !== null) {
      throw new TypeError('Use either json or body, not both')
    }

    const headers = mergeHeaders(options.defaultHeaders, requestHeaders)
    let body = requestBody
    if (hasJson) {
      const encoded = JSON.stringify(json)
      if (encoded === undefined) throw new TypeError('json must be JSON-serializable')
      body = encoded
      if (!headers.has('Content-Type')) headers.set('Content-Type', 'application/json')
    }
    if (isFormData(body) && !new Headers(requestHeaders).has('Content-Type')) {
      // A configured JSON default must not suppress the browser-generated
      // multipart boundary. Callers may still provide an explicit header.
      headers.delete('Content-Type')
    }
    const accessToken = auth ? getAccessToken() : null
    if (accessToken && !headers.has('Authorization')) headers.set('Authorization', `Bearer ${accessToken}`)
    const includeWorkspace = auth && workspace
    if (includeWorkspace && workspaceOptions && !headers.has(workspaceHeaderName)) {
      const workspaceId = workspaceOptions.getActiveWorkspaceId()
      if (workspaceId) headers.set(workspaceHeaderName, workspaceId)
    }
    const method = (fetchOptions.method ?? 'GET').toUpperCase()
    const requestAuthGeneration = authGeneration
    const requestSessionGeneration = sessionGeneration
    const browserCredentials: RequestCredentials | undefined = (
      browserSessionOptions && (!requestOrigin || requestOrigin === trustedOrigin)
    ) ? 'include' : undefined
    const fetchRequest = () => fetcher(joinUrl(baseUrl, withQuery(path, query)), {
      ...fetchOptions,
      method,
      headers,
      body,
      credentials: browserCredentials ?? fetchOptions.credentials,
      signal: sessionRequestSignal(path, fetchOptions.signal),
    })
    let response: Response
    try {
      response = cookieMutation
        ? await enqueueCookieMutation(async () => {
            if (
              cookieMutation.kind === 'authenticate'
              && !authenticationMarkerIsCurrent(cookieMutation)
            ) {
              throw staleSessionError()
            }
            const browserStateBefore = (
              browserSessionOptions && cookieMutation.kind === 'authenticate'
            ) ? readBrowserSessionMarkerRaw() : null
            if (
              cookieMutation.kind === 'authenticate'
              && cookieMutation.requestedAfterLogout
              && cookieMutation.logoutEpoch === logoutEpoch
              && cookieMutation.exchangeId === latestAuthenticationExchange
            ) {
              // A deliberate login/register after logout is the only action
              // that can reopen the terminal state. The queue guarantees the
              // logout request has completed before this operation starts.
              logoutTerminal = false
              browserCredentialState = 'unknown'
            }
            if (!cookieMutationIsCurrent(cookieMutation)) {
              throw staleSessionError()
            }
            const mutationResponse = await fetchRequest()
            if (
              browserSessionOptions
              && cookieMutation.kind === 'authenticate'
              && mutationResponse.ok
              && readBrowserSessionMarkerRaw() === browserStateBefore
            ) {
              const marker = writeBrowserSessionMarker('present')
              if (marker) {
                responseBrowserSessionRevision.set(
                  mutationResponse,
                  marker.revision,
                )
              }
            }
            return mutationResponse
          })
        : await fetchRequest()
    } catch (error) {
      if (
        cookieMutation?.kind === 'authenticate'
        && cookieMutation.exchangeId === latestAuthenticationExchange
        && cookieMutation.logoutEpoch === logoutEpoch
        && !logoutTerminal
      ) {
        browserCredentialState = 'absent'
        refreshBlocked = true
      }
      throw error
    }

    syncBrowserSessionMarker()
    if (
      cookieMutation?.kind === 'authenticate'
      && !cookieMutationIsCurrent(cookieMutation)
    ) {
      throw staleSessionError()
    }
    if (
      browserSessionOptions
      && cookieMutation?.kind === 'authenticate'
      && response.ok
      && !responseBrowserSessionRevision.has(response)
    ) {
      throw staleSessionError()
    }

    if (auth && sessionGeneration !== requestSessionGeneration) {
      throw staleSessionError()
    }

    if (response.status === 401 && auth && refresh && refreshOptions) {
      if (sessionGeneration !== requestSessionGeneration) {
        throw staleSessionError()
      }
      if (attempt === 0) {
        const currentAccessToken = getAccessToken()
        const authWasAlreadyRefreshed = Boolean(
          currentAccessToken
          && sessionGeneration === requestSessionGeneration
          && (currentAccessToken !== accessToken || authGeneration !== requestAuthGeneration),
        )
        const refreshed = authWasAlreadyRefreshed ? false : await refreshTokens()
        if (sessionGeneration !== requestSessionGeneration) {
          throw staleSessionError()
        }
        const latestAccessToken = getAccessToken()
        const authWasReplacedDuringRefresh = Boolean(
          latestAccessToken
          && sessionGeneration === requestSessionGeneration
          && (latestAccessToken !== accessToken || authGeneration !== requestAuthGeneration),
        )
        if (authWasAlreadyRefreshed || refreshed || authWasReplacedDuringRefresh) {
          return requestAttempt<T>(path, requestOptions, 1, cookieMutation)
        }
      }
      return authExpired(
        await apiError(response, method),
        requestSessionGeneration,
      )
    }
    if (!response.ok) {
      if (
        cookieMutation?.kind === 'authenticate'
        && cookieMutationIsCurrent(cookieMutation)
      ) {
        browserCredentialState = 'absent'
        refreshBlocked = true
      }
      throw await apiError(response, method)
    }
    const result = await parseSuccess<T>(response, responseType, method)
    if (
      cookieMutation?.kind === 'authenticate'
      && result
      && typeof result === 'object'
    ) {
      responseAuthenticationExchange.set(result, {
        id: cookieMutation.exchangeId,
        logoutEpoch: cookieMutation.logoutEpoch,
        browserSessionRevision: responseBrowserSessionRevision.get(response),
      })
    }
    return result
  }

  const request = async <T>(
    path: string,
    requestOptions: ApiRequestOptions = {},
  ): Promise<T> => {
    const cookieMutation = prepareCookieMutation(path, requestOptions)
    return requestAttempt<T>(path, requestOptions, 0, cookieMutation)
  }
  const jsonRequest = <T>(method: string, path: string, json: unknown, requestOptions: ApiRequestOptions = {}) => {
    const nextOptions: ApiRequestOptions = { ...requestOptions, method }
    if (json !== undefined) nextOptions.json = json
    return request<T>(path, nextOptions)
  }
  const logout = async (): Promise<void> => {
    if (!browserSessionOptions) {
      clearTokens()
      return
    }
    await request<unknown>(logoutPath, {
      method: 'POST',
      auth: false,
      refresh: false,
      workspace: false,
    })
  }
  const revokeAll = async (): Promise<void> => {
    if (!browserSessionOptions) {
      throw new TypeError('revokeAll requires browserSession mode')
    }
    const accessToken = getAccessToken()
    const cookieMutation = beginLogout()
    const headers = mergeHeaders(options.defaultHeaders)
    if (accessToken && !headers.has('Authorization')) {
      headers.set('Authorization', `Bearer ${accessToken}`)
    }
    await requestAttempt<unknown>(
      revokeAllPath,
      {
        method: 'POST',
        headers,
        auth: false,
        refresh: false,
        workspace: false,
      },
      0,
      cookieMutation,
    )
  }

  return {
    request,
    get: <T>(path: string, requestOptions: ApiRequestOptions = {}) => request<T>(path, { ...requestOptions, method: 'GET' }),
    post: <T>(path: string, json?: unknown, requestOptions: ApiRequestOptions = {}) => jsonRequest<T>('POST', path, json, requestOptions),
    put: <T>(path: string, json?: unknown, requestOptions: ApiRequestOptions = {}) => jsonRequest<T>('PUT', path, json, requestOptions),
    patch: <T>(path: string, json?: unknown, requestOptions: ApiRequestOptions = {}) => jsonRequest<T>('PATCH', path, json, requestOptions),
    delete: <T>(path: string, requestOptions: ApiRequestOptions = {}) => request<T>(path, { ...requestOptions, method: 'DELETE' }),
    getAccessToken,
    getRefreshToken,
    getCredentialState,
    hasCredentials,
    setTokens,
    setTokensFromResponse,
    clearTokens,
    refreshTokens,
    restoreSession,
    logout,
    revokeAll,
  }
}
