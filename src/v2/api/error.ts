/**
 * The error the kit's API client throws for a response that is not 2xx:
 * the status, the server's `detail` as the message, the parsed body, the
 * request. One class whichever entry an application imports it from (the
 * root's `src/api/transport.ts` re-exports it), so `instanceof` and the
 * `is*Failure` helpers in `./errors.ts` agree across the layers.
 */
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
