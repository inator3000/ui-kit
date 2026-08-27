import type {
  ApiBrowserSessionOptions,
  ApiClientOptions,
  ApiCredentialState,
  ApiRefreshOptions,
  ApiTokenSet,
} from './contracts'
import {
  apiError,
  joinUrl,
  mergeHeaders,
  parseSuccess,
} from './transport'
import {
  parseBrowserSessionMarker,
  staleSessionError,
  type BrowserSessionMarker,
} from './browser-session'

export interface ApiRefreshState {
  authGeneration: number
  browserCredentialState: ApiCredentialState
  legacyRefreshMigration: string | null
  logoutTerminal: boolean
  memoryAccessToken: string | null
  observedBrowserSessionMarker: BrowserSessionMarker | null
  refreshBlocked: boolean
}

interface StoreTokenOptions {
  migrated?: boolean
  browserSessionRevision?: string
}

export interface ApiRefreshEnvironment {
  baseUrl: string
  browserSessionOptions: ApiBrowserSessionOptions | null
  defaultHeaders: ApiClientOptions['defaultHeaders']
  enqueueCookieMutation: <T>(operation: () => Promise<T>) => Promise<T>
  fetcher: typeof globalThis.fetch
  getAccessToken: () => string | null
  getRefreshToken: () => string | null
  hasCredentials: () => boolean
  parseTokens: (payload: unknown) => ApiTokenSet
  readBrowserSessionMarkerRaw: () => string | null
  refreshOptions: ApiRefreshOptions | null
  refreshPath: string
  removeTokens: (options?: {
    removeLegacyMigration?: boolean
    state?: ApiCredentialState
    publishBrowserState?: boolean
  }) => void
  sessionRequestSignal: (
    path: string,
    signal?: AbortSignal | null,
  ) => AbortSignal | undefined
  state: ApiRefreshState
  storeTokens: (
    accessToken: string,
    refreshToken?: string,
    options?: StoreTokenOptions,
  ) => void
  syncBrowserSessionMarker: (options?: { preserveRefresh?: boolean }) => void
  writeBrowserSessionMarker: (
    state: 'present' | 'absent',
  ) => BrowserSessionMarker | null
}

/** Own refresh single-flight and rotation without owning request retry policy. */
export function createApiRefreshController(environment: ApiRefreshEnvironment) {
  const {
    baseUrl,
    browserSessionOptions,
    defaultHeaders,
    enqueueCookieMutation,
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
    state,
    storeTokens,
    syncBrowserSessionMarker,
    writeBrowserSessionMarker,
  } = environment
  let refreshInFlight: { generation: number; promise: Promise<boolean> } | null = null

  async function performRefresh(generation: number): Promise<boolean> {
    if (!refreshOptions) return false
    syncBrowserSessionMarker()
    if (
      browserSessionOptions
      && state.logoutTerminal
      && state.observedBrowserSessionMarker?.state === 'present'
    ) {
      // A newer successful login/register in another tab intentionally
      // establishes a different shared cookie session.
      state.logoutTerminal = false
    }
    if (
      browserSessionOptions
      && (
        state.logoutTerminal
        || state.refreshBlocked
        || state.browserCredentialState === 'absent'
      )
    ) return false
    const refreshToken = browserSessionOptions
      ? state.legacyRefreshMigration
      : getRefreshToken()
    if (!browserSessionOptions && !refreshToken) return false
    let expectedGeneration = generation
    let browserStateAtStart = readBrowserSessionMarkerRaw()
    let browserSessionRevision = parseBrowserSessionMarker(
      browserStateAtStart,
    )
    const authStateIsCurrent = () => (
      state.authGeneration === expectedGeneration
      && (!browserSessionOptions || readBrowserSessionMarkerRaw() === browserStateAtStart)
      && (
        browserSessionOptions
          ? !state.logoutTerminal && !state.refreshBlocked
          : getRefreshToken() === refreshToken
      )
    )
    const path = refreshPath
    const headers = mergeHeaders(defaultHeaders)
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

      if (state.memoryAccessToken === null && state.browserCredentialState !== 'present') {
        // Another cold tab established the shared cookie session while this
        // refresh waited for the Web Lock. It is safe to adopt without
        // invalidating the request that initiated this bootstrap.
        state.observedBrowserSessionMarker = currentMarker
        state.browserCredentialState = 'unknown'
        state.refreshBlocked = false
      } else {
        // A live local identity was replaced before this refresh began its
        // network exchange. Clear it, but preserve this queued single-flight
        // refresh so it can bootstrap the newer shared cookie.
        syncBrowserSessionMarker({ preserveRefresh: true })
        expectedGeneration = state.authGeneration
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
            state.refreshBlocked = true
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
      if (browserSessionOptions) state.refreshBlocked = true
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
      && state.logoutTerminal
      && state.observedBrowserSessionMarker?.state === 'present'
    ) {
      state.logoutTerminal = false
    }
    const generation = state.authGeneration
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

  return {
    invalidateRefresh: () => {
      refreshInFlight = null
    },
    refreshTokens,
    restoreSession,
  }
}
