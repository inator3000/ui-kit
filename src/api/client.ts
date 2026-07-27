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

export interface ApiRefreshOptions {
  /** Refresh endpoint relative to `baseUrl`. */
  path?: string
  /** Request payload builder. Defaults to `{ refresh_token: token }`. */
  createBody?: (refreshToken: string) => unknown
  /** Maps the refresh response to tokens stored by the client. */
  parseTokens?: (payload: unknown) => ApiTokenPair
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
   */
  storageNamespace: string
  storage?: ApiStorage
  fetch?: typeof globalThis.fetch
  defaultHeaders?: HeadersInit | (() => HeadersInit)
  refresh?: false | ApiRefreshOptions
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
  setTokens(accessToken: string, refreshToken: string): void
  clearTokens(): void
  refreshTokens(): Promise<boolean>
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
 * Create an endpoint-agnostic API client. The client owns token persistence,
 * refresh concurrency, one authenticated retry, response decoding, and errors;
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
  const refreshOptions = options.refresh === false ? null : options.refresh ?? {}
  const sessionOptions = options.session === false ? null : options.session ?? {}
  const configuredSessionTimeout = sessionOptions?.timeoutMs ?? DEFAULT_SESSION_REQUEST_TIMEOUT_MS
  const sessionTimeoutMs = configuredSessionTimeout === false ? null : configuredSessionTimeout
  if (sessionTimeoutMs !== null && (!Number.isFinite(sessionTimeoutMs) || sessionTimeoutMs <= 0)) {
    throw new TypeError('session.timeoutMs must be a positive finite number or false')
  }
  const sessionPaths = sessionOptions?.paths ?? ['/auth/me']
  const refreshPath = refreshOptions?.path ?? '/auth/refresh'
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

  const getAccessToken = () => storage.getItem(accessKey)
  const getRefreshToken = () => storage.getItem(refreshKey)
  const storeTokens = (accessToken: string, refreshToken: string) => {
    authGeneration += 1
    refreshInFlight = null
    storage.setItem(accessKey, accessToken)
    storage.setItem(refreshKey, refreshToken)
  }
  const removeTokens = () => {
    authGeneration += 1
    refreshInFlight = null
    storage.removeItem(accessKey)
    storage.removeItem(refreshKey)
  }
  const setTokens = (accessToken: string, refreshToken: string) => {
    sessionGeneration += 1
    storeTokens(accessToken, refreshToken)
  }
  const clearTokens = () => {
    sessionGeneration += 1
    removeTokens()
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
    const refreshToken = getRefreshToken()
    if (!refreshToken) return false
    const authStateIsCurrent = () => (
      authGeneration === generation
      && getRefreshToken() === refreshToken
    )
    const path = refreshPath
    const headers = mergeHeaders(options.defaultHeaders)
    if (!headers.has('Content-Type')) headers.set('Content-Type', 'application/json')
    let response: Response
    try {
      response = await fetcher(joinUrl(baseUrl, path), {
        method: 'POST',
        headers,
        body: JSON.stringify((refreshOptions.createBody ?? ((token: string) => ({ refresh_token: token })))(refreshToken)),
        signal: sessionRequestSignal(path),
      })
    } catch (error) {
      if (!authStateIsCurrent()) return false
      throw error
    }
    if (!authStateIsCurrent()) return false
    if (response.status === 401 || response.status === 403) {
      // A forbidden refresh response explicitly rejects this refresh
      // credential; ordinary domain 403 responses never reach this branch.
      removeTokens()
      return false
    }
    if (!response.ok) {
      const error = await apiError(response, 'POST')
      if (!authStateIsCurrent()) return false
      throw error
    }
    let payload: unknown
    try {
      payload = await parseSuccess<unknown>(response, 'json', 'POST')
    } catch (error) {
      if (!authStateIsCurrent()) return false
      throw error
    }
    const tokens = (refreshOptions.parseTokens ?? defaultTokenParser)(payload)
    if (!authStateIsCurrent()) return false
    // Refresh rotation belongs to the same logical authenticated session.
    // Explicit setTokens() calls represent login/account replacement instead.
    storeTokens(tokens.accessToken, tokens.refreshToken)
    return true
  }

  function refreshTokens(): Promise<boolean> {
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

  function staleSessionError(): Error {
    const error = new Error(
      'Authenticated session changed while the request was in flight',
    )
    error.name = 'AbortError'
    return error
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

  async function requestAttempt<T>(path: string, requestOptions: ApiRequestOptions, attempt: number): Promise<T> {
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
    const response = await fetcher(joinUrl(baseUrl, withQuery(path, query)), {
      ...fetchOptions,
      method,
      headers,
      body,
      signal: sessionRequestSignal(path, fetchOptions.signal),
    })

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
          return requestAttempt<T>(path, requestOptions, 1)
        }
      }
      return authExpired(
        await apiError(response, method),
        requestSessionGeneration,
      )
    }
    if (!response.ok) throw await apiError(response, method)
    return parseSuccess<T>(response, responseType, method)
  }

  const request = <T>(path: string, requestOptions: ApiRequestOptions = {}) => requestAttempt<T>(path, requestOptions, 0)
  const jsonRequest = <T>(method: string, path: string, json: unknown, requestOptions: ApiRequestOptions = {}) => {
    const nextOptions: ApiRequestOptions = { ...requestOptions, method }
    if (json !== undefined) nextOptions.json = json
    return request<T>(path, nextOptions)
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
    setTokens,
    clearTokens,
    refreshTokens,
  }
}
