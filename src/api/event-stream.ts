import { consumeSse } from '../runtime/sse'
import { apiErrorCode, isAbortFailure, isClientFailure } from './errors'
import { isApiError } from './transport'

/**
 * The request an event stream is opened with: the application's own
 * `transport.request`, so the stream carries the same session, workspace and
 * refresh as every other call. It must resolve to the raw `Response`, and
 * throw an `ApiError` for an HTTP failure.
 */
export type EventStreamRequest = (
  path: string,
  options: { signal: AbortSignal; responseType: 'response' },
) => Promise<Response>

/** What `onEvent` receives when `reportError` delivers the failure that ended a stream. */
export interface EventStreamError {
  readonly type: 'error'
  readonly message: string
  /** Only when the server answered, with the HTTP status of the answer. */
  readonly status?: number
  /**
   * Only when the answer was backend-kit's canonical error body, with its
   * `detail.code` (see `apiErrorCode`): what a page branches on where the
   * status is not enough, such as a 404 for a job that is gone.
   */
  readonly code?: string
}

/**
 * Where an event came from, next to its data: the frame's `event:` name (null
 * for an unnamed event, which `EventSource` calls "message") and the id as of
 * the last event delivered: the SSE rules keep it across events, and this
 * client across reconnects, until the next `id:` line (an empty one clears
 * it). An `id:` in a frame without data is seen only with the next event.
 */
export interface EventStreamFrame {
  readonly event: string | null
  readonly id: string | null
}

export interface EventStreamOptions {
  /**
   * Deliver the failure that ends the stream to `onEvent`, as an
   * `EventStreamError`. Defaults to true. Without `reconnect` every failure
   * ends the stream; with it only a refusal does (see `reconnect`), and every
   * other failure is retried unreported.
   */
  reportError?: boolean
  /**
   * Keep the stream open across drops.
   *
   * A drop is a clean end, a network failure, a 5xx, a 408 or a 429. Any other
   * 4xx is a refusal: the server has answered, and the same request gets the
   * same answer. A refusal ends the stream for good, whatever
   * `shouldReconnect` would say, and is delivered as the failure that ended it.
   *
   * From the client's side a server that closed the stream and one that
   * dropped off the network look the same. A stream that never ends on its own
   * (a cursor poll) needs `reconnect` alone. A stream that ends with its job
   * needs `shouldReconnect` as well, or it is reopened at the shortest delay
   * for as long as the page stays open.
   */
  reconnect?: boolean
  /**
   * Asked before every retry. Answering false, or throwing, ends the stream
   * for good, the same as `abort()`. A connect that immediately ends still counts as a
   * success and resets the backoff.
   */
  shouldReconnect?: () => boolean
  /** Called whenever the live connection goes down or comes back up. */
  onConnectionChange?: (connected: boolean) => void
  /**
   * Called after a reconnect, never after the first connect: the moment to
   * re-read state the stream does not replay. It fires before the reopened
   * stream is read, so a round trip started here can land after the replay
   * has already moved the state on.
   */
  onResync?: () => void
}

export interface EventStream {
  /** Close the stream and cancel any pending reconnect. */
  abort(): void
}

// 1s, 2s, 4s, 8s, then every 15s. Long enough not to hammer a backend that is
// restarting, short enough that a page left open comes back on its own.
const RECONNECT_DELAYS_MS = [1000, 2000, 4000, 8000, 15000]

// 408 and 429 say "not now" rather than "no", so they are retried like a 5xx.
function isRefusal(error: unknown): boolean {
  return isClientFailure(error) && error.status !== 408 && error.status !== 429
}

/**
 * Open a server-sent event stream and deliver each event's data, parsed as
 * JSON, to `onEvent`, with its `EventStreamFrame` (`event:` name and last
 * `id:`) as the second argument; a stream that multiplexes named events
 * switches on `frame.event`. The failure the kit itself reports arrives with
 * `frame` null, so it cannot be mistaken for a server event. A frame that is
 * not JSON is skipped, and an `onEvent`, `onConnectionChange` or `onResync`
 * that throws does not end the stream. A reconnect does not resume from the
 * last id.
 *
 * Events arrive as `unknown`: the stream's contract is `text/event-stream`, so
 * the caller reads them with the types it expects.
 */
export function openEventStream(
  request: EventStreamRequest,
  path: string,
  onEvent: (data: unknown, frame: EventStreamFrame | null) => void,
  options: EventStreamOptions = {},
): EventStream {
  const reportError = options.reportError ?? true
  const controller = new AbortController()
  const { signal } = controller

  function aborted(error?: unknown) {
    return signal.aborted || isAbortFailure(error)
  }

  // The caller's hooks run between reads of a live stream. One that throws is
  // a bug in the page, not a drop: treating it as one would leave the open
  // body unread and uncancelled, and reconnect beside it.
  function notify(hook: (() => void) | undefined) {
    try {
      hook?.()
    } catch {
      // Same as a throwing `onEvent`: the stream stays open.
    }
  }

  function wantsReconnect() {
    try {
      return options.shouldReconnect?.() ?? true
    } catch {
      return false
    }
  }

  async function run() {
    let attempt = 0
    let everConnected = false
    // The SSE rules keep the last id for the whole stream. Every connection
    // gets a fresh decoder, so the id as of the last delivered event is
    // carried here across reconnects; an empty `id:` line clears it.
    let lastId: string | null = null
    while (!signal.aborted) {
      try {
        const response = await request(path, { signal, responseType: 'response' })
        if (signal.aborted) return
        const reconnected = everConnected
        everConnected = true
        attempt = 0
        notify(() => options.onConnectionChange?.(true))
        if (reconnected) notify(options.onResync)
        await consumeSse(response, signal, ({ data, event, id }) => {
          if (id !== null) lastId = id === '' ? null : id
          try {
            onEvent(JSON.parse(data), { event, id: lastId })
          } catch {
            // A malformed frame or a failing handler must not close a live stream.
          }
        })
      } catch (error) {
        if (aborted(error)) return
        // A refusal ends even a reconnecting stream: asking again only gets it
        // again, every 15s, for as long as the page stays open.
        if (!options.reconnect || isRefusal(error)) {
          if (reportError) {
            const code = apiErrorCode(error)
            const failure: EventStreamError = {
              type: 'error',
              message: error instanceof Error ? error.message : String(error),
              ...(isApiError(error) ? { status: error.status } : {}),
              ...(code === undefined ? {} : { code }),
            }
            notify(() => onEvent(failure, null))
          }
          return
        }
      }
      // Reached on a clean end of the stream as well as on a failure; only the
      // caller knows which it was, and that is what `shouldReconnect` is for.
      if (!options.reconnect || signal.aborted) return
      if (!wantsReconnect()) return
      notify(() => options.onConnectionChange?.(false))
      const delay = RECONNECT_DELAYS_MS[Math.min(attempt, RECONNECT_DELAYS_MS.length - 1)]
      attempt += 1
      await new Promise<void>((resolve) => {
        const timer = setTimeout(finish, delay)
        function finish() {
          clearTimeout(timer)
          // `{ once: true }` only removes the listener when abort fires, so a
          // stream that never aborts would keep one live listener per retry.
          signal.removeEventListener('abort', finish)
          resolve()
        }
        signal.addEventListener('abort', finish, { once: true })
      })
    }
  }

  void run()
  return { abort: () => controller.abort() }
}
