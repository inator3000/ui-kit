import type {
  ApiClientOptions,
  ApiRequestOptions,
  ApiWorkspaceOptions,
} from './contracts'
import type { RequestScopeResolver } from './scope'
import {
  absoluteOrigin,
  isFormData,
  joinUrl,
  mergeHeaders,
  withQuery,
} from './transport'

export interface ApiRequestEnvironment {
  baseUrl: string
  browserSession: boolean
  defaultHeaders: ApiClientOptions['defaultHeaders']
  fetcher: typeof globalThis.fetch
  getAccessToken: () => string | null
  requestScope: RequestScopeResolver | null
  sessionRequestSignal: (
    path: string,
    signal?: AbortSignal | null,
  ) => AbortSignal | undefined
  trustedOrigin: string | null
  workspaceHeaderName: string
  workspaceOptions: ApiWorkspaceOptions | null
}

/** Normalize one request without owning retry or session-transition policy. */
export function prepareApiRequest(
  path: string,
  requestOptions: ApiRequestOptions,
  environment: ApiRequestEnvironment,
) {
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
  const scope = environment.requestScope?.(path)
  const auth = requestAuth ?? scope?.auth ?? true
  const workspace = requestWorkspace ?? scope?.workspace ?? true
  const requestOrigin = absoluteOrigin(path)
  if (
    requestOrigin
    && requestOrigin !== environment.trustedOrigin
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

  const headers = mergeHeaders(environment.defaultHeaders, requestHeaders)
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
  const accessToken = auth ? environment.getAccessToken() : null
  if (accessToken && !headers.has('Authorization')) {
    headers.set('Authorization', `Bearer ${accessToken}`)
  }
  const includeWorkspace = auth && workspace
  if (
    includeWorkspace
    && environment.workspaceOptions
    && !headers.has(environment.workspaceHeaderName)
  ) {
    const workspaceId = environment.workspaceOptions.getActiveWorkspaceId()
    if (workspaceId) headers.set(environment.workspaceHeaderName, workspaceId)
  }
  const method = (fetchOptions.method ?? 'GET').toUpperCase()
  const browserCredentials: RequestCredentials | undefined = (
    environment.browserSession
    && (!requestOrigin || requestOrigin === environment.trustedOrigin)
  ) ? 'include' : undefined
  const fetchRequest = () => environment.fetcher(
    joinUrl(environment.baseUrl, withQuery(path, query)),
    {
      ...fetchOptions,
      method,
      headers,
      body,
      credentials: browserCredentials ?? fetchOptions.credentials,
      signal: environment.sessionRequestSignal(path, fetchOptions.signal),
    },
  )

  return {
    accessToken,
    auth,
    fetchRequest,
    method,
    refresh,
    responseType,
  }
}
