// What the Equipment page says when a request failed: the kit's sentences for
// a server that is down, does not answer in time or was never reached (not
// the runtime's "Failed to fetch"), except that a 502 or 503 the application
// answered itself keeps its reason: the device or its bridge refused.
import { ApiError } from '../api/error'
import { isNetworkFailure, isTimeoutFailure, requestFailureMessage } from '../api/errors'

export function equipmentFailure(error: unknown, fallback: string): string {
  if (error instanceof ApiError) {
    const { body, detail, status } = error
    const answered = typeof body === 'object' && body !== null && 'detail' in body
    if ((status === 502 || status === 503) && answered && detail) return detail
    return requestFailureMessage(error, fallback)
  }
  if (isNetworkFailure(error) || isTimeoutFailure(error)) return requestFailureMessage(error, fallback)
  return error instanceof Error && error.message ? error.message : fallback
}
