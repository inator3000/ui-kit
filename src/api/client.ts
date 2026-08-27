import {
  type ApiClient,
  type ApiClientOptions,
  type ApiCredentialState,
  type ApiRequestOptions,
  type ApiTokenSet,
} from './contracts'
import {
  createCookieMutationQueue,
  newBrowserSessionRevision,
  parseBrowserSessionMarker,
  staleSessionError,
  type BrowserLockManager,
  type BrowserSessionMarker,
  type BrowserSessionState,
} from './browser-session'
import { resolveApiClientOptions } from './client-options'
import { createApiRefreshController } from './client-refresh'
import { prepareApiRequest } from './request-attempt'
import { requestPathMatches } from './scope'
import {
  readSharedBrowserSessionMarker,
  writeSharedBrowserSessionMarker,
} from './session-storage'
import {
  ApiError,
  apiError,
  browserTokenParser,
  defaultTokenParser,
  mergeHeaders,
  parseSuccess,
  timeoutSignal,
} from './transport'

export { DEFAULT_SESSION_REQUEST_TIMEOUT_MS } from './contracts'
export type {
  ApiAccessToken,
  ApiAuthExpiredContext,
  ApiBrowserSessionOptions,
  ApiClient,
  ApiClientOptions,
  ApiCredentialState,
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
export function createApiClient(options: ApiClientOptions): ApiClient {
  const {
    accessKey,
    assertBrowserSessionEndpoint,
    authenticationPaths,
    baseUrl,
    browserCrossTab,
    browserSessionCoordinationKey,
    browserSessionOptions,
    browserStateKey,
    fetcher,
    logoutPath,
    namespace,
    refreshKey,
    refreshOptions,
    refreshPath,
    requestScope,
    revokeAllPath,
    sessionOptions,
    sessionPaths,
    sessionTimeoutMs,
    storage,
    trustedOrigin,
    workspaceHeaderName,
    workspaceOptions,
  } = resolveApiClientOptions(options)
  let authGeneration = 0
  let sessionGeneration = 0
  let invalidateRefresh: () => void = () => undefined
  let expiryInFlight: {
    sessionGeneration: number
    promise: Promise<void>
  } | null = null
  let memoryAccessToken: string | null = null
  let legacyRefreshMigration = browserSessionOptions?.migrateLegacyRefresh
    ? storage.getItem(refreshKey)
    : null
  const localBrowserMarkerSequences = new Map<string, number | null>()
  let logoutEpoch = 0
  let logoutTerminal = false
  let refreshBlocked = false
  let authenticationExchangeSequence = 0
  let latestAuthenticationExchange = 0
  const readBrowserSessionMarkerRaw = () => (
    browserSessionOptions
      ? readSharedBrowserSessionMarker(browserSessionCoordinationKey)
      : null
  )
  const readBrowserSessionMarker = () => (
    parseBrowserSessionMarker(readBrowserSessionMarkerRaw())
  )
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
  const browserLockManager: BrowserLockManager | undefined = (
    browserCrossTab
    && typeof globalThis.navigator !== 'undefined'
  )
    ? (globalThis.navigator as unknown as {
        locks?: BrowserLockManager
      }).locks
    : undefined
  const browserLockName = `${namespace}:inator-browser-session:${trustedOrigin ?? 'same-origin'}`
  const cookieMutationQueue = createCookieMutationQueue(
    browserLockManager,
    browserLockName,
  )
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
    localBrowserMarkerSequences.set(marker.raw, cookieMutationQueue.activeSequence())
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
    if (!preserveRefresh) invalidateRefresh()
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
    invalidateRefresh()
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
    invalidateRefresh()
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

  const sessionRequestSignal = (path: string, signal?: AbortSignal | null): AbortSignal | undefined => {
    if (signal) return signal
    if (sessionTimeoutMs === null || !sessionOptions) return undefined
    const isSessionRequest = requestPathMatches(path, refreshPath)
      || sessionPaths.some((matcher) => requestPathMatches(path, matcher))
    return isSessionRequest ? timeoutSignal(sessionTimeoutMs) : undefined
  }

  const refreshController = createApiRefreshController({
    baseUrl,
    browserSessionOptions,
    defaultHeaders: options.defaultHeaders,
    enqueueCookieMutation: cookieMutationQueue.enqueue,
    fetcher,
    getAccessToken,
    getRefreshToken,
    hasCredentials,
    parseTokens,
    readBrowserSessionMarkerRaw,
    refreshOptions,
    refreshPath,
    removeTokens,
    sessionRequestSignal,
    state: {
      get authGeneration() { return authGeneration },
      get browserCredentialState() { return browserCredentialState },
      set browserCredentialState(value) { browserCredentialState = value },
      get legacyRefreshMigration() { return legacyRefreshMigration },
      set legacyRefreshMigration(value) { legacyRefreshMigration = value },
      get logoutTerminal() { return logoutTerminal },
      set logoutTerminal(value) { logoutTerminal = value },
      get memoryAccessToken() { return memoryAccessToken },
      set memoryAccessToken(value) { memoryAccessToken = value },
      get observedBrowserSessionMarker() { return observedBrowserSessionMarker },
      set observedBrowserSessionMarker(value) { observedBrowserSessionMarker = value },
      get refreshBlocked() { return refreshBlocked },
      set refreshBlocked(value) { refreshBlocked = value },
    },
    storeTokens,
    syncBrowserSessionMarker,
    writeBrowserSessionMarker,
  })
  invalidateRefresh = refreshController.invalidateRefresh
  const { refreshTokens, restoreSession } = refreshController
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
    invalidateRefresh()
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
    const activeCookieMutationSequence = cookieMutationQueue.activeSequence()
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
      accessToken,
      auth,
      fetchRequest,
      method,
      refresh,
      responseType,
    } = prepareApiRequest(path, requestOptions, {
      baseUrl,
      browserSession: Boolean(browserSessionOptions),
      defaultHeaders: options.defaultHeaders,
      fetcher,
      getAccessToken,
      requestScope,
      sessionRequestSignal,
      trustedOrigin,
      workspaceHeaderName,
      workspaceOptions,
    })
    const requestAuthGeneration = authGeneration
    const requestSessionGeneration = sessionGeneration
    let response: Response
    try {
      response = cookieMutation
        ? await cookieMutationQueue.enqueue(async () => {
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
