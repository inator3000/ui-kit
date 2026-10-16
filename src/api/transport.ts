import type {
  ApiAccessToken,
  ApiClientOptions,
  ApiQuery,
  ApiQueryPrimitive,
  ApiResponseType,
  ApiTokenPair,
} from './contracts'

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

export function mergeHeaders(
  defaults: ApiClientOptions['defaultHeaders'],
  requestHeaders?: HeadersInit,
): Headers {
  const headers = new Headers(typeof defaults === 'function' ? defaults() : defaults)
  new Headers(requestHeaders).forEach((value, key) => headers.set(key, value))
  return headers
}

export function isFormData(value: unknown): value is FormData {
  return typeof FormData !== 'undefined' && value instanceof FormData
}

export function joinUrl(baseUrl: string, path: string): string {
  if (/^[a-z][a-z\d+.-]*:\/\//i.test(path)) return path
  if (!baseUrl) return path
  return `${baseUrl.replace(/\/+$/, '')}/${path.replace(/^\/+/, '')}`
}

export function absoluteOrigin(value: string, base?: string): string | null {
  try {
    return base ? new URL(value, base).origin : new URL(value).origin
  } catch {
    return null
  }
}

export function timeoutSignal(timeoutMs: number): AbortSignal {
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

export async function apiError(response: Response, method: string): Promise<ApiError> {
  const { body, text } = await responsePayload(response)
  return new ApiError(response, messageFromValue(body) || text || `HTTP ${response.status}`, body, method)
}

/**
 * Cancel the body of a response the client drops unread. Chromium keeps an
 * unread `no-store` response open until the request's timeout (#40).
 */
export async function releaseBody(response: Response): Promise<void> {
  if (response.bodyUsed) return
  try {
    await response.body?.cancel()
  } catch {
    // The stream is already closed or errored: nothing is held.
  }
}

export function defaultTokenParser(payload: unknown): ApiTokenPair {
  if (!payload || typeof payload !== 'object') throw new TypeError('Refresh response must be an object')
  const accessToken = 'access_token' in payload ? payload.access_token : undefined
  const refreshToken = 'refresh_token' in payload ? payload.refresh_token : undefined
  if (typeof accessToken !== 'string' || !accessToken || typeof refreshToken !== 'string' || !refreshToken) {
    throw new TypeError('Refresh response must contain access_token and refresh_token')
  }
  return { accessToken, refreshToken }
}

export function browserTokenParser(payload: unknown): ApiAccessToken {
  if (!payload || typeof payload !== 'object') throw new TypeError('Auth response must be an object')
  const accessToken = 'access_token' in payload ? payload.access_token : undefined
  if (typeof accessToken !== 'string' || !accessToken) {
    throw new TypeError('Auth response must contain access_token')
  }
  return { accessToken }
}

export async function parseSuccess<T>(
  response: Response,
  responseType: ApiResponseType,
  method: string,
): Promise<T> {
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
