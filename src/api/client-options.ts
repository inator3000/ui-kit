import {
  DEFAULT_SESSION_REQUEST_TIMEOUT_MS,
  type ApiBrowserSessionOptions,
  type ApiClientOptions,
} from './contracts'
import {
  defaultApiStorage,
  enableBrowserSessionBroadcast,
} from './session-storage'
import { absoluteOrigin, joinUrl } from './transport'

/** Resolve and validate the immutable environment shared by one API client. */
export function resolveApiClientOptions(options: ApiClientOptions) {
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
    const endpointOrigin = absoluteOrigin(joinUrl(baseUrl, path), browserLocation)
    if (endpointOrigin !== trustedOrigin) {
      throw new TypeError(`${optionName} must target the configured API origin`)
    }
  }
  assertBrowserSessionEndpoint(refreshPath, 'refresh.path')
  assertBrowserSessionEndpoint(logoutPath, 'browserSession.logoutPath')
  assertBrowserSessionEndpoint(revokeAllPath, 'browserSession.revokeAllPath')

  const requestScope = options.requestScope === false ? null : options.requestScope ?? null
  const workspaceOptions = options.workspace === false ? null : options.workspace ?? null
  const workspaceHeaderName = workspaceOptions?.headerName?.trim() || 'X-Workspace-ID'

  return {
    accessKey,
    assertBrowserSessionEndpoint,
    authenticationPaths,
    baseUrl,
    browserCrossTab,
    browserLocation,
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
  }
}

export type ResolvedApiClientOptions = ReturnType<typeof resolveApiClientOptions>
