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
  /**
   * Only when the stream ended because the server kept sending
   * `revokedEvent` right after every reopen (see `revokedEvent`).
   */
  readonly revoked?: true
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
   * A drop is a clean end, a network failure, a 5xx, a 408, a 429 or a silence
   * (see `silenceLimitMs`). Any other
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
  /**
   * The event a server sends when it stops a stream because the stream's
   * credentials no longer pass, before it closes it: backend-kit's
   * `event_stream` sends `revoked`. Without it such an event reaches
   * `onEvent` like any other.
   *
   * With it the event is not delivered, and the stream is reopened at once
   * through `request`, which carries the current access token and refreshes
   * an expired one: an access token that expired under an open stream is the
   * usual reason, and the session behind it is still fine. A session that
   * really is over refuses the reopen, and the refusal ends the stream as
   * usual. A server that keeps revoking a reopened stream before it delivers
   * any event gets the reconnect backoff, and on the third revoke in a row the
   * stream ends with an `EventStreamError` with `revoked: true`. Applies with
   * or without `reconnect`; `shouldReconnect` is asked before every reopen.
   */
  revokedEvent?: string
  /**
   * How long the server may send nothing before the connection counts as
   * dropped. A network that goes away without a word (sleep, another Wi-Fi, a
   * router that restarts) leaves a stream that looks open and never delivers
   * anything again. Any byte counts, so a server that sends a keepalive comment
   * is never silent: backend-kit's `event_stream` sends one every 15 s.
   * Defaults to 40 000. `null` waits forever, for a server that sends nothing
   * while it has no event.
   */
  silenceLimitMs?: number | null
}

export interface EventStream {
  /** Close the stream and cancel any pending reconnect. */
  abort(): void
}

// 1s, 2s, 4s, 8s, then every 15s. Long enough not to hammer a backend that is
// restarting, short enough that a page left open comes back on its own.
const RECONNECT_DELAYS_MS = [1000, 2000, 4000, 8000, 15000]

// Two keepalives of backend-kit's `event_stream` missed, and some to spare.
const SILENCE_LIMIT_MS = 40_000
const SILENCE_CHECK_MS = 5_000
// After a silence the browser may send the reopen over another connection of
// the same dead network, one after the other: each gets this long to answer.
const REOPEN_ANSWER_LIMIT_MS = 10_000

// Revokes in a row, with no event between them, that end a stream. One reopen
// can still carry an access token about to expire, so two are not enough.
const REVOKES_THAT_END = 3

const SILENCE_MESSAGE = 'The live updates went silent'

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
  const silenceLimit = options.silenceLimitMs === undefined ? SILENCE_LIMIT_MS : options.silenceLimitMs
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

  function report(failure: EventStreamError) {
    if (reportError) notify(() => onEvent(failure, null))
  }

  function wait(delay: number) {
    return new Promise<void>((resolve) => {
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

  async function run() {
    let attempt = 0
    // Revokes since the last delivered event, and whether the connection just
    // reopened after one was reported down (see `revokedEvent`).
    let revokes = 0
    let quietReopen = false
    let everConnected = false
    let afterSilence = false
    // The SSE rules keep the last id for the whole stream. Every connection
    // gets a fresh decoder, so the id as of the last delivered event is
    // carried here across reconnects; an empty `id:` line clears it.
    let lastId: string | null = null
    while (!signal.aborted) {
      // Each connection has its own signal, so a revoke or a silence can close
      // it without ending the stream.
      const connection = new AbortController()
      const close = () => connection.abort(signal.reason)
      signal.addEventListener('abort', close, { once: true })
      let revoked = false
      let silent = false
      let heardAt = performance.now()
      const heard = () => { heardAt = performance.now() }
      // An answer that never comes is a silence too: on a dead HTTP/2
      // connection the reopen itself would hang.
      let answered = false
      const silenceCheck = silenceLimit === null ? undefined : setInterval(() => {
        const limit = afterSilence && !answered ? Math.min(REOPEN_ANSWER_LIMIT_MS, silenceLimit) : silenceLimit
        if (performance.now() - heardAt < limit) return
        silent = true
        connection.abort()
      }, Math.min(SILENCE_CHECK_MS, silenceLimit))
      // Under Node a stream left open must not keep the process alive.
      ;(silenceCheck as { unref?: () => void } | undefined)?.unref?.()
      try {
        const response = await request(path, { signal: connection.signal, responseType: 'response' })
        if (signal.aborted) return
        answered = true
        heard()
        const reconnected = everConnected
        everConnected = true
        attempt = 0
        // A reopen after a revoke was never reported down.
        if (!quietReopen) notify(() => options.onConnectionChange?.(true))
        quietReopen = false
        if (reconnected) notify(options.onResync)
        await consumeSse(response, connection.signal, ({ data, event, id }) => {
          if (options.revokedEvent !== undefined && event === options.revokedEvent) {
            revoked = true
            revokes += 1
            connection.abort()
            return
          }
          if (id !== null) lastId = id === '' ? null : id
          revokes = 0
          try {
            onEvent(JSON.parse(data), { event, id: lastId })
          } catch {
            // A malformed frame or a failing handler must not close a live stream.
          }
        }, heard)
        if (silent) throw new Error(SILENCE_MESSAGE)
      } catch (caught) {
        const error = silent ? new Error(SILENCE_MESSAGE) : caught
        if (signal.aborted || (aborted(error) && !revoked)) return
        // A refusal ends even a reconnecting stream: asking again only gets it
        // again, every 15s, for as long as the page stays open. A revoke
        // closed its connection itself; reopening is decided below.
        if (!revoked && (!options.reconnect || isRefusal(error))) {
          const code = apiErrorCode(error)
          report({
            type: 'error',
            message: error instanceof Error ? error.message : String(error),
            ...(isApiError(error) ? { status: error.status } : {}),
            ...(code === undefined ? {} : { code }),
          })
          return
        }
      } finally {
        clearInterval(silenceCheck)
        afterSilence = silent
        signal.removeEventListener('abort', close)
      }
      if (signal.aborted) return
      if (revoked) {
        if (revokes >= REVOKES_THAT_END) {
          report({ type: 'error', message: 'The server revoked the event stream', revoked: true })
          return
        }
        if (!wantsReconnect()) return
        // The first revoke reopens at once and stays connected for the
        // caller; a stream revoked again before any event backs off.
        if (revokes === 1) {
          quietReopen = true
          continue
        }
        notify(() => options.onConnectionChange?.(false))
        await wait(RECONNECT_DELAYS_MS[Math.min(revokes - 2, RECONNECT_DELAYS_MS.length - 1)])
        continue
      }
      // Reached on a clean end of the stream as well as on a failure; only the
      // caller knows which it was, and that is what `shouldReconnect` is for.
      if (!options.reconnect) return
      if (!wantsReconnect()) return
      quietReopen = false
      notify(() => options.onConnectionChange?.(false))
      const delay = RECONNECT_DELAYS_MS[Math.min(attempt, RECONNECT_DELAYS_MS.length - 1)]
      attempt += 1
      await wait(delay)
    }
  }

  void run()
  return { abort: () => controller.abort() }
}

/**
 * What a live view says when its stream has ended with `failure`: a stream
 * that ended for want of a session (a 401, or `revoked: true`) asks the user
 * to sign in again, any other with the failure's message.
 */
export function eventStreamEndMessage(failure: EventStreamError): string {
  if (failure.revoked || failure.status === 401) {
    return 'Live updates stopped: sign in again to resume them'
  }
  return failure.message || 'Live updates stopped'
}
