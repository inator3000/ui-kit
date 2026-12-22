import {
  DEFAULT_SESSION_REQUEST_TIMEOUT_MS,
  type ApiBrowserSessionOptions,
  type ApiClient,
  type ApiLogoutResult,
  type ApiClientOptions,
  type ApiCredentialState,
  type ApiRequestOptions,
  type ApiTokenSet,
} from './contracts'
import { requestPathMatches } from './scope'
import { absoluteHttpUrl } from '../v2/api/provider-sign-out'
import {
  defaultApiStorage,
  enableBrowserSessionBroadcast,
  readSharedBrowserSessionMarker,
  receiveSharedBrowserSessionMarker,
  writeSharedBrowserSessionMarker,
} from './session-storage'
import { tabTurnsAvailable, takeTabTurn } from './tab-turns'
import {
  ApiError,
  absoluteOrigin,
  apiError,
  browserTokenParser,
  defaultTokenParser,
  isFormData,
  joinUrl,
  mergeHeaders,
  parseSuccess,
  releaseBody,
  timeoutSignal,
  withQuery,
} from './transport'
import { requestTimeZone, TIME_ZONE_HEADER } from '../v2/datetime/preferences'

export { DEFAULT_SESSION_REQUEST_TIMEOUT_MS } from './contracts'
export type {
  ApiAccessToken,
  ApiAuthExpiredContext,
  ApiBrowserSessionOptions,
  ApiClient,
  ApiClientOptions,
  ApiCredentialState,
  ApiLogoutResult,
  ApiQuery,
  ApiQueryPrimitive,
  ApiQueryValue,
  ApiRefreshOptions,
  ApiRequestOptions,
  ApiResponseType,
  ApiSessionOptions,
  ApiStorage,
  ApiTokenPair,
  ApiTokenSet,
  ApiWorkspaceOptions,
} from './contracts'
export { ApiError, isApiError, withQuery } from './transport'

/**
 * Create an endpoint-agnostic API client. The client owns credential storage
 * (persistent legacy pairs or memory-only cookie sessions), refresh
 * concurrency, one authenticated retry, response decoding, and errors;
 * consuming apps keep their domain-specific endpoint functions and types.
 */
// The page's zone (X-Timezone) for the server's "today"; an X-Timezone the app
// or the request already names wins. Read per request, so a change counts at once.
function nameTimeZone(headers: Headers): Headers {
  if (!headers.has(TIME_ZONE_HEADER)) {
    const zone = requestTimeZone()
    if (zone) headers.set(TIME_ZONE_HEADER, zone)
  }
  return headers
}

export function createApiClient(options: ApiClientOptions): ApiClient {
  const namespace = options.storageNamespace.trim().replace(/_+$/, '')
  if (!namespace) throw new TypeError('storageNamespace is required')
  const baseUrl = options.baseUrl ?? '/api'
  const browserLocation = typeof globalThis.location === 'undefined'
    ? undefined
    : globalThis.location.href
  const trustedOrigin = absoluteOrigin(baseUrl, browserLocation)
  const storage = options.storage ?? defaultApiStorage()
  const fetcher = options.fetch ?? globalThis.fetch
  if (typeof fetcher !== 'function') throw new TypeError('A fetch implementation is required')
  // Requests to the application's API name the page's zone unless the app opts
  // out; a foreign origin gets no more about the viewer than it asked for.
  const sendTimeZone = options.timeZoneHeader !== false
  const withTimeZone = (headers: Headers) => (sendTimeZone ? nameTimeZone(headers) : headers)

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
  // Plain http is no secure context and has no Web Locks: the tabs take turns
  // through localStorage there.
  const browserTabTurns = browserCrossTab && !browserLockManager && tabTurnsAvailable()
  const browserLockName = `${namespace}:inator-browser-session:${trustedOrigin ?? 'same-origin'}`
  const responseAuthenticationExchange = new WeakMap<object, {
    id: number
    logoutEpoch: number
    browserSessionRevision?: string
  }>()
  const responseBrowserSessionRevision = new WeakMap<Response, string>()

  if (browserSessionOptions) {
    // Tokens persisted by the legacy localStorage client are never reused.
    storage.removeItem(accessKey)
    storage.removeItem(refreshKey)
    // Older browser-session releases persisted a non-secret revision marker.
    // Remove it once and never write it back.
    storage.removeItem(browserStateKey)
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
  const storeTokens = (
    accessToken: string,
    refreshToken?: string,
    {
      browserSessionRevision,
    }: {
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
      return
    }
    storage.setItem(accessKey, accessToken)
    storage.setItem(refreshKey, refreshToken!)
  }
  const removeTokens = ({
    state = 'absent',
    publishBrowserState = false,
  }: {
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
      return
    }
    storage.removeItem(refreshKey)
  }
  const setTokens = (accessToken: string, refreshToken?: string) => {
    if (browserSessionOptions) {
      if (logoutTerminal) throw staleSessionError()
      sessionGeneration += 1
      storeTokens(accessToken, refreshToken)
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
        { browserSessionRevision: exchange?.browserSessionRevision },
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
    const execute = () => {
      if (browserLockManager) return browserLockManager.request(browserLockName, run)
      if (!browserTabTurns) return run()
      const known = readBrowserSessionMarkerRaw()
      return takeTabTurn(browserLockName, {
        leave: readBrowserSessionMarkerRaw,
        // Anything heard while waiting is as new or newer (a sign-out).
        take: (marker) => {
          if (readBrowserSessionMarkerRaw() === known) {
            receiveSharedBrowserSessionMarker(browserSessionCoordinationKey, marker)
          }
        },
      }, run)
    }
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
    const refreshToken = getRefreshToken()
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
    const headers = withTimeZone(mergeHeaders(options.defaultHeaders))
    if (!browserSessionOptions && !headers.has('Content-Type')) {
      headers.set('Content-Type', 'application/json')
    }
    const fetchRefresh = () => fetcher(joinUrl(baseUrl, path), {
      method: 'POST',
      headers,
      body: browserSessionOptions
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
          { browserSessionRevision: browserSessionRevision?.revision },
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
    try {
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
        )
      } catch (error) {
        if (error instanceof Error && error.name === 'AbortError') return false
        throw error
      }
      return true
    } finally {
      // Every path that returns without reading the response releases it.
      await releaseBody(response)
    }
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
    // The user signed out: the app opens its login page itself. A hard
    // redirect here would reload the app, and after a sign-out the server
    // could not confirm, the still-valid refresh cookie signs the user back in.
    if (logoutTerminal) throw error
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
    if (!requestOrigin || requestOrigin === trustedOrigin) withTimeZone(headers)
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

    // A response this attempt rejects without reading is released (#40).
    const rejectUnread = async (error: Error): Promise<Error> => {
      await releaseBody(response)
      return error
    }

    syncBrowserSessionMarker()
    if (
      cookieMutation?.kind === 'authenticate'
      && !cookieMutationIsCurrent(cookieMutation)
    ) {
      throw await rejectUnread(staleSessionError())
    }
    if (
      browserSessionOptions
      && cookieMutation?.kind === 'authenticate'
      && response.ok
      && !responseBrowserSessionRevision.has(response)
    ) {
      throw await rejectUnread(staleSessionError())
    }

    if (auth && sessionGeneration !== requestSessionGeneration) {
      throw await rejectUnread(staleSessionError())
    }

    const readCurrentResponse = async <Payload>(read: () => Promise<Payload>): Promise<Payload> => {
      try {
        return await read()
      } finally {
        // Headers may precede a streamed body by seconds. Check at delivery,
        // including error/malformed bodies, before exposing the old account's
        // response to consumers.
        syncBrowserSessionMarker()
        if (
          (auth && sessionGeneration !== requestSessionGeneration)
          || (cookieMutation?.kind === 'authenticate' && !cookieMutationIsCurrent(cookieMutation))
        ) {
          throw await rejectUnread(staleSessionError())
        }
      }
    }

    if (response.status === 401 && auth && refresh && refreshOptions) {
      if (sessionGeneration !== requestSessionGeneration) {
        throw await rejectUnread(staleSessionError())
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
          throw await rejectUnread(staleSessionError())
        }
        const latestAccessToken = getAccessToken()
        const authWasReplacedDuringRefresh = Boolean(
          latestAccessToken
          && sessionGeneration === requestSessionGeneration
          && (latestAccessToken !== accessToken || authGeneration !== requestAuthGeneration),
        )
        if (authWasAlreadyRefreshed || refreshed || authWasReplacedDuringRefresh) {
          await releaseBody(response)
          return requestAttempt<T>(path, requestOptions, 1, cookieMutation)
        }
      }
      return authExpired(
        await readCurrentResponse(() => apiError(response, method)),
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
      throw await readCurrentResponse(() => apiError(response, method))
    }
    const result = await readCurrentResponse(() => parseSuccess<T>(response, responseType, method))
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
  const logout = async (): Promise<ApiLogoutResult> => {
    if (!browserSessionOptions) {
      clearTokens()
      return { providerLogoutUrl: null }
    }
    const answer = await request<unknown>(logoutPath, {
      method: 'POST',
      auth: false,
      refresh: false,
      workspace: false,
    })
    return { providerLogoutUrl: providerLogoutUrl(answer) }
  }
  const revokeAll = async (): Promise<void> => {
    if (!browserSessionOptions) {
      throw new TypeError('revokeAll requires browserSession mode')
    }
    const accessToken = getAccessToken()
    const cookieMutation = beginLogout()
    // The tombstone this sign-out published. Another tab that signs in
    // replaces it, and from then on the refresh cookie is not this account's.
    const tombstone = readBrowserSessionMarkerRaw()
    const sameSignedOutSession = () => (
      tombstone !== null && readBrowserSessionMarkerRaw() === tombstone
    )
    const revokeWith = (bearer: string | null) => {
      const headers = withTimeZone(mergeHeaders(options.defaultHeaders))
      if (bearer && !headers.has('Authorization')) {
        headers.set('Authorization', `Bearer ${bearer}`)
      }
      return requestAttempt<unknown>(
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
    try {
      await revokeWith(accessToken)
    } catch (error) {
      if (
        !accessToken
        || !(error instanceof ApiError)
        || error.status !== 401
        || !sameSignedOutSession()
      ) {
        throw error
      }
      // Access tokens are short-lived and bound to their session, so the one
      // a tab kept while idle may have lapsed although the session is live.
      // Prove the session once with the refresh cookie, inside this sign-out,
      // and revoke with the token that yields. It is never stored: this tab
      // is already signed out, and nothing may reinstall access here. Renew
      // only for a bearer this tab held, and only while no other tab has
      // signed in since: the cookie would then mint a token for the other
      // account, and revoke-all would sign that account out everywhere.
      let renewed: string
      try {
        const payload = await requestAttempt<unknown>(
          refreshPath,
          {
            method: 'POST',
            auth: false,
            refresh: false,
            workspace: false,
          },
          0,
          cookieMutation,
        )
        renewed = parseTokens(payload).accessToken
      } catch {
        throw error
      }
      if (!sameSignedOutSession()) throw error
      await revokeWith(renewed)
    }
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

/**
 * The single sign-on provider's sign-out page from a `POST /auth/logout`
 * answer (backend kit `provider_logout_url`): an absolute `https://` or
 * `http://` URL, anything else is no page at all.
 */
function providerLogoutUrl(answer: unknown): string | null {
  if (typeof answer !== 'object' || answer === null) return null
  return absoluteHttpUrl((answer as { provider_logout_url?: unknown }).provider_logout_url)
}
