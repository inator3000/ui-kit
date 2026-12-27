import assert from './support/assert.mjs'
import { getEventListeners } from 'node:events'
import test from 'node:test'

import { ApiError, eventStreamEndMessage, openEventStream } from '../dist/api.js'

const encoder = new TextEncoder()
const realSetImmediate = globalThis.setImmediate

async function flush(rounds = 30) {
  for (let i = 0; i < rounds; i += 1) await new Promise(resolve => realSetImmediate(resolve))
}

// Records every delay the stream waits for. `auto` fires each timer on the
// next turn; otherwise the test fires them itself.
function fakeTimers(t, { auto }) {
  const realSetTimeout = globalThis.setTimeout
  const realClearTimeout = globalThis.clearTimeout
  const timers = []
  globalThis.setTimeout = (callback, ms) => {
    const timer = { callback, ms, cleared: false, fired: false }
    timers.push(timer)
    if (auto) realSetImmediate(() => timer.cleared || timer.callback())
    return timer
  }
  globalThis.clearTimeout = timer => {
    if (timer && typeof timer === 'object' && 'cleared' in timer) timer.cleared = true
    else realClearTimeout(timer)
  }
  t.after(() => {
    globalThis.setTimeout = realSetTimeout
    globalThis.clearTimeout = realClearTimeout
  })
  return {
    reset: () => timers.splice(0),
    delays: () => timers.map(timer => timer.ms),
    pending: () => timers.filter(timer => !timer.cleared && !timer.fired),
    fire() {
      for (const timer of this.pending()) {
        timer.fired = true
        timer.callback()
      }
    },
  }
}

// The signals made from here on; `signal()` is the first, the stream's own.
function recordSignals(t) {
  const RealAbortController = globalThis.AbortController
  const signals = []
  globalThis.AbortController = class extends RealAbortController {
    constructor() {
      super()
      signals.push(this.signal)
    }
  }
  t.after(() => { globalThis.AbortController = RealAbortController })
  return { signal: () => signals[0] }
}

function eventBody(frames, signal, { hold = false } = {}) {
  return new ReadableStream({
    start(controller) {
      for (const frame of frames) controller.enqueue(encoder.encode(`data: ${frame}\n\n`))
      if (!hold) {
        controller.close()
        return
      }
      // What fetch does to a body when its request is aborted.
      signal.addEventListener(
        'abort',
        () => controller.error(new DOMException('The operation was aborted.', 'AbortError')),
        { once: true },
      )
    },
  })
}

// A scripted `transport.request`: each call takes the next step. A number is
// an HTTP failure with that status, 'network' a failed fetch, an array a
// stream that sends those frames and ends, `{ hold }` one that stays open,
// `{ status, message, body }` an HTTP failure that answered with a body.
// Past the script the request never settles.
function scriptedRequest(steps) {
  const calls = []
  const request = async (path, options) => {
    calls.push({ path, options })
    const step = steps.shift()
    if (step === undefined) return new Promise(() => {})
    if (typeof step === 'number') {
      throw new ApiError(new Response(null, { status: step }), `HTTP ${step}`, null, 'GET')
    }
    if (step === 'network') throw new TypeError('Failed to fetch')
    if (step.status !== undefined) {
      throw new ApiError(new Response(null, { status: step.status }), step.message, step.body, 'GET')
    }
    const frames = Array.isArray(step) ? step : step.frames
    return new Response(eventBody(frames, options.signal, { hold: !Array.isArray(step) }), {
      headers: { 'Content-Type': 'text/event-stream' },
    })
  }
  return { request, calls }
}

test('a dropped stream reconnects with backoff and resyncs before reading the reopened stream', async t => {
  const timers = fakeTimers(t, { auto: true })
  const { request, calls } = scriptedRequest([
    ['{"n":1}'],
    503,
    'network',
    503,
    503,
    502,
    ['{"n":2}'],
  ])
  const log = []
  const stream = openEventStream(request, '/accounts/7/events', data => log.push(`event ${data.n}`), {
    reconnect: true,
    onResync: () => log.push('resync'),
    onConnectionChange: connected => log.push(connected ? 'up' : 'down'),
  })
  await flush(80)
  stream.abort()

  assert.equal(calls.length, 8)
  assert.ok(calls.every(call => call.path === '/accounts/7/events'))
  // Consecutive failures back off; a successful connect resets the backoff.
  assert.deepEqual(timers.delays(), [1000, 2000, 4000, 8000, 15000, 15000, 1000])
  assert.deepEqual(
    log.filter(entry => entry !== 'down'),
    ['up', 'event 1', 'up', 'resync', 'event 2'],
  )
  assert.equal(log.filter(entry => entry === 'down').length, 7)
})

test('a refusal ends even a reconnecting stream and is reported', async t => {
  const timers = fakeTimers(t, { auto: true })
  for (const status of [400, 401, 403, 404, 422]) {
    timers.reset()
    const { request, calls } = scriptedRequest([status, ['{"late":true}']])
    const events = []
    openEventStream(request, '/items/steam-send-items/9/events', data => events.push(data), {
      reconnect: true,
      shouldReconnect: () => true,
    })
    await flush()

    assert.equal(calls.length, 1, `HTTP ${status} was retried`)
    assert.deepEqual(timers.delays(), [], `HTTP ${status} scheduled a retry`)
    assert.deepEqual(events, [{ type: 'error', message: `HTTP ${status}`, status }])
  }
})

test('a refusal that answered with the canonical error body reports its code', async t => {
  fakeTimers(t, { auto: true })
  const body = { detail: { code: 'send_job_not_found', message: 'Send job is gone', params: {} } }
  const { request, calls } = scriptedRequest([{ status: 404, message: 'Send job is gone', body }])
  const events = []
  openEventStream(request, '/items/steam-send-items/9/events', (data, frame) => events.push({ data, frame }), {
    reconnect: true,
    shouldReconnect: () => true,
  })
  await flush()

  assert.equal(calls.length, 1)
  assert.deepEqual(events, [
    {
      data: { type: 'error', message: 'Send job is gone', status: 404, code: 'send_job_not_found' },
      frame: null,
    },
  ])
})

test('408, 429, 5xx and network failures are retried unreported', async t => {
  const timers = fakeTimers(t, { auto: true })
  for (const failure of [408, 429, 500, 503, 'network']) {
    timers.reset()
    const { request, calls } = scriptedRequest([failure, ['{"ok":true}']])
    const events = []
    openEventStream(request, '/pipeline/events', data => events.push(data), {
      reconnect: true,
      shouldReconnect: () => calls.length < 2,
    })
    await flush()

    assert.equal(calls.length, 2, `${failure} was not retried`)
    assert.deepEqual(timers.delays(), [1000])
    assert.deepEqual(events, [{ ok: true }], `${failure} was reported`)
  }
})

test('without reconnect the first failure ends the stream and is reported unless muted', async t => {
  const timers = fakeTimers(t, { auto: true })

  const failed = scriptedRequest([503, []])
  const failedEvents = []
  openEventStream(failed.request, '/jobs/1/events', data => failedEvents.push(data))
  const network = scriptedRequest(['network', []])
  const networkEvents = []
  openEventStream(network.request, '/jobs/2/events', data => networkEvents.push(data))
  const muted = scriptedRequest([503, []])
  const mutedEvents = []
  openEventStream(muted.request, '/jobs/3/events', data => mutedEvents.push(data), {
    reportError: false,
  })
  await flush()

  assert.deepEqual([failed.calls.length, network.calls.length, muted.calls.length], [1, 1, 1])
  assert.deepEqual(timers.delays(), [])
  assert.deepEqual(failedEvents, [{ type: 'error', message: 'HTTP 503', status: 503 }])
  assert.deepEqual(networkEvents, [{ type: 'error', message: 'Failed to fetch' }])
  assert.deepEqual(mutedEvents, [])
})

test('shouldReconnect answering false ends the stream at its clean end', async t => {
  const timers = fakeTimers(t, { auto: true })
  const { request, calls } = scriptedRequest([['{"done":true}'], ['{"again":true}']])
  const events = []
  const changes = []
  openEventStream(request, '/jobs/4/events', data => events.push(data), {
    reconnect: true,
    shouldReconnect: () => false,
    onConnectionChange: connected => changes.push(connected),
  })
  await flush()

  assert.equal(calls.length, 1)
  assert.deepEqual(timers.delays(), [])
  assert.deepEqual(events, [{ done: true }])
  assert.deepEqual(changes, [true])
})

test('a malformed frame or a throwing handler does not end a live stream', async t => {
  fakeTimers(t, { auto: true })
  const { request, calls } = scriptedRequest([['not json', '{"n":1}', '{"n":2}']])
  const seen = []
  openEventStream(request, '/jobs/5/events', data => {
    seen.push(data.n)
    if (data.n === 1) throw new Error('handler bug')
  })
  await flush()

  assert.equal(calls.length, 1)
  assert.deepEqual(seen, [1, 2])
})

test('a throwing connection hook neither drops the stream nor holds back the backoff reset', async t => {
  const timers = fakeTimers(t, { auto: true })
  const { request, calls } = scriptedRequest([['{"n":1}'], 503, ['{"n":2}'], ['{"n":3}']])
  const events = []
  const hookBug = () => {
    throw new Error('hook bug')
  }
  openEventStream(request, '/accounts/10/events', data => events.push(data), {
    reconnect: true,
    shouldReconnect: () => calls.length < 4,
    onConnectionChange: hookBug,
    onResync: hookBug,
  })
  await flush()

  assert.equal(calls.length, 4)
  assert.deepEqual(events, [{ n: 1 }, { n: 2 }, { n: 3 }])
  assert.deepEqual(timers.delays(), [1000, 2000, 1000])
})

test('a throwing shouldReconnect ends the stream', async t => {
  const timers = fakeTimers(t, { auto: true })
  const { request, calls } = scriptedRequest([503, ['{"late":true}']])
  const events = []
  openEventStream(request, '/jobs/6/events', data => events.push(data), {
    reconnect: true,
    shouldReconnect: () => {
      throw new Error('store gone')
    },
  })
  await flush()

  assert.equal(calls.length, 1)
  assert.deepEqual(timers.delays(), [])
  assert.deepEqual(events, [])
})

test('a handler that throws on the final error report does not reject', async t => {
  fakeTimers(t, { auto: true })
  const rejections = []
  const onRejection = reason => rejections.push(reason)
  process.on('unhandledRejection', onRejection)
  t.after(() => process.off('unhandledRejection', onRejection))
  const { request } = scriptedRequest([503])
  const seen = []
  openEventStream(request, '/jobs/7/events', data => {
    seen.push(data.type)
    throw new Error('handler bug on error')
  })
  await flush()

  assert.deepEqual(seen, ['error'])
  assert.equal(rejections.length, 0)
})

test('retries keep at most one abort listener, and abort during a wait removes it', async t => {
  const timers = fakeTimers(t, { auto: false })
  // Every request has its own signal; the listeners are on the stream's.
  const { signal } = recordSignals(t)
  const { request, calls } = scriptedRequest([503, 503, 503, 503, 503, 503])
  const stream = openEventStream(request, '/accounts/8/events', () => {}, { reconnect: true })

  for (let retry = 1; retry <= 5; retry += 1) {
    await flush()
    assert.equal(calls.length, retry)
    assert.equal(getEventListeners(signal(), 'abort').length, 1, `retry ${retry}`)
    timers.fire()
  }
  await flush()
  assert.equal(calls.length, 6)
  const [waiting] = timers.pending()

  stream.abort()
  await flush()
  assert.equal(getEventListeners(signal(), 'abort').length, 0)
  assert.equal(waiting.cleared, true)
  timers.fire()
  await flush()
  assert.equal(calls.length, 6)
})

test('abort closes a connected stream without reporting it or reconnecting', async t => {
  const timers = fakeTimers(t, { auto: true })
  const { request, calls } = scriptedRequest([{ frames: ['{"n":1}'] }, ['{"n":2}']])
  const events = []
  const changes = []
  const stream = openEventStream(request, '/accounts/9/events', data => events.push(data), {
    reconnect: true,
    onConnectionChange: connected => changes.push(connected),
  })
  await flush()
  const { signal } = calls[0].options
  stream.abort()
  await flush()

  assert.equal(calls.length, 1)
  assert.deepEqual(timers.delays(), [])
  assert.deepEqual(events, [{ n: 1 }])
  assert.deepEqual(changes, [true])
  assert.equal(getEventListeners(signal, 'abort').length, 0)
})

test('each event arrives with its name and the last id, and the kit failure report with no frame', async t => {
  fakeTimers(t, { auto: true })
  const body = [
    'event: ready\ndata: {"n":1}\n\n',
    'id: 7\ndata: {"n":2}\n\n',
    'event: upstream\ndata: {"n":3}\n\n',
  ].join('')
  const request = async () => new Response(body, { headers: { 'Content-Type': 'text/event-stream' } })
  const received = []
  openEventStream(request, '/cert/stream', (data, frame) => received.push([data, frame]))
  const failed = scriptedRequest([503])
  const failures = []
  openEventStream(failed.request, '/cert/stream', (data, frame) => failures.push([data, frame]))
  await flush()

  assert.deepEqual(received, [
    [{ n: 1 }, { event: 'ready', id: null }],
    [{ n: 2 }, { event: null, id: '7' }],
    // The SSE rules keep the last id until the next `id:` line.
    [{ n: 3 }, { event: 'upstream', id: '7' }],
  ])
  assert.deepEqual(failures, [[{ type: 'error', message: 'HTTP 503', status: 503 }, null]])
})

test('the last id survives a reconnect, and an empty id line clears it', async t => {
  fakeTimers(t, { auto: true })
  const bodies = [
    'id: 7\ndata: {"n":1}\n\n',
    'data: {"n":2}\n\n',
    'id:\ndata: {"n":3}\n\n',
  ]
  const request = async () => {
    const body = bodies.shift()
    if (body === undefined) return new Promise(() => {})
    return new Response(body, { headers: { 'Content-Type': 'text/event-stream' } })
  }
  const ids = []
  const stream = openEventStream(request, '/cert/stream', (data, frame) => ids.push([data.n, frame.id]), {
    reconnect: true,
  })
  await flush(60)
  stream.abort()

  // Each body is its own connection: the id from the first reaches the
  // second, as EventSource's lastEventId would.
  assert.deepEqual(ids, [[1, '7'], [2, '7'], [3, null]])
})

// Each call answers the next body, raw SSE text; `hold` keeps it open until
// the request is aborted or the reader cancels it. Past the list the request
// never settles.
function namedRequest(bodies) {
  const calls = []
  const cancelled = []
  const request = async (path, options) => {
    calls.push({ path, options })
    const next = bodies.shift()
    if (next === undefined) return new Promise(() => {})
    const { text, hold } = typeof next === 'string' ? { text: next, hold: false } : next
    const index = calls.length
    const body = new ReadableStream({
      start(controller) {
        controller.enqueue(encoder.encode(text))
        if (!hold) controller.close()
      },
      cancel() {
        cancelled.push(index)
      },
    })
    return new Response(body, { headers: { 'Content-Type': 'text/event-stream' } })
  }
  return { request, calls, cancelled }
}

const REVOKED = 'event: revoked\ndata: {"reason":"access_revoked"}\n\n'

test('with revokedEvent a revoke reopens the stream at once, unseen, and it stays up', async t => {
  const timers = fakeTimers(t, { auto: true })
  // The second server keeps the revoked stream open: the kit closes it itself.
  const { request, calls, cancelled } = namedRequest([
    `data: {"n":1}\n\n${REVOKED}`,
    { text: `data: {"n":2}\n\n${REVOKED}`, hold: true },
    { text: 'data: {"n":3}\n\n', hold: true },
  ])
  const events = []
  const log = []
  const stream = openEventStream(request, '/accounts/11/events', (data, frame) => events.push([data, frame?.event]), {
    revokedEvent: 'revoked',
    onConnectionChange: connected => log.push(connected ? 'up' : 'down'),
    onResync: () => log.push('resync'),
  })
  await flush(60)
  stream.abort()

  assert.equal(calls.length, 3)
  assert.deepEqual(events, [[{ n: 1 }, null], [{ n: 2 }, null], [{ n: 3 }, null]], 'the revoke itself is not delivered')
  assert.deepEqual(timers.delays(), [], 'reopened without waiting')
  assert.deepEqual(log, ['up', 'resync', 'resync'], 'never shown as down')
  assert.ok(cancelled.includes(2), 'the revoked connection that stayed open is closed')
})

test('a stream revoked again before any event backs off, and the third revoke in a row ends it', async t => {
  const timers = fakeTimers(t, { auto: true })
  const { request, calls } = namedRequest([REVOKED, REVOKED, REVOKED, 'data: {"late":true}\n\n'])
  const events = []
  const changes = []
  openEventStream(request, '/accounts/12/events', (data, frame) => events.push([data, frame]), {
    reconnect: true,
    revokedEvent: 'revoked',
    onConnectionChange: connected => changes.push(connected),
  })
  await flush(60)

  assert.equal(calls.length, 3)
  assert.deepEqual(timers.delays(), [1000])
  assert.deepEqual(changes, [true, false, true])
  const failure = { type: 'error', message: 'The server revoked the event stream', revoked: true }
  assert.deepEqual(events, [[failure, null]])
  assert.equal(eventStreamEndMessage(failure), 'Live updates stopped: sign in again to resume them')
})

test('an event between revokes keeps a revoked stream reopening', async t => {
  const timers = fakeTimers(t, { auto: true })
  // The server closes each stream after its revoke; the reopened one sends an
  // event before it is revoked in turn.
  const { request, calls } = namedRequest([
    REVOKED,
    ...[1, 2, 3, 4].map(n => `data: {"n":${n}}\n\n${REVOKED}`),
  ])
  const events = []
  openEventStream(request, '/accounts/13/events', data => events.push(data), { revokedEvent: 'revoked' })
  await flush(80)

  assert.equal(calls.length, 6)
  assert.deepEqual(events, [{ n: 1 }, { n: 2 }, { n: 3 }, { n: 4 }])
  assert.deepEqual(timers.delays(), [])
})

test('a reopen after a revoke that the server refuses ends the stream with the refusal', async t => {
  fakeTimers(t, { auto: true })
  const answers = [
    () => new Response(REVOKED, { headers: { 'Content-Type': 'text/event-stream' } }),
    () => { throw new ApiError(new Response(null, { status: 401 }), 'HTTP 401', null, 'GET') },
    () => new Response('data: {"late":true}\n\n', { headers: { 'Content-Type': 'text/event-stream' } }),
  ]
  let calls = 0
  const request = async () => answers[calls++]()
  const events = []
  openEventStream(request, '/accounts/14/events', data => events.push(data), { reconnect: true, revokedEvent: 'revoked' })
  await flush(60)

  assert.equal(calls, 2)
  assert.deepEqual(events, [{ type: 'error', message: 'HTTP 401', status: 401 }])
  assert.equal(eventStreamEndMessage(events[0]), 'Live updates stopped: sign in again to resume them')
})

test('without revokedEvent a revoked event is delivered like any other', async t => {
  fakeTimers(t, { auto: true })
  const { request, calls } = namedRequest([REVOKED])
  const events = []
  openEventStream(request, '/accounts/15/events', (data, frame) => events.push([data, frame?.event]))
  await flush()

  assert.equal(calls.length, 1)
  assert.deepEqual(events, [[{ reason: 'access_revoked' }, 'revoked']])
})

// A server whose bytes stop while the connection stays open: what a network
// that went away without a word looks like. `beat` sends a keepalive.
function silentServer() {
  const calls = []
  const request = (path, { signal }) => {
    const call = { signal, cancelled: false }
    calls.push(call)
    // The third request is never answered: the network is still away.
    if (calls.length === 3) {
      return new Promise((_, reject) => signal.addEventListener('abort', () => reject(signal.reason), { once: true }))
    }
    const body = new ReadableStream({
      start(controller) { call.send = text => controller.enqueue(encoder.encode(text)) },
      cancel() { call.cancelled = true },
    })
    return Promise.resolve(new Response(body, { headers: { 'Content-Type': 'text/event-stream' } }))
  }
  return { request, calls }
}

function mockClock(t) {
  t.mock.timers.enable({ apis: ['setTimeout', 'setInterval'] })
  let now = 0
  t.mock.method(performance, 'now', () => now)
  return async seconds => {
    for (let second = 0; second < seconds; second += 1) {
      now += 1000
      t.mock.timers.tick(1000)
      await flush(3)
    }
  }
}

test('a stream that goes silent is dropped and reopened, and keepalives keep it open', async t => {
  const pass = mockClock(t)
  const { request, calls } = silentServer()
  const events = []
  const changes = []
  let resyncs = 0
  const stream = openEventStream(request, '/cert/stream', data => events.push(data), {
    reconnect: true,
    onConnectionChange: connected => changes.push(connected),
    onResync: () => { resyncs += 1 },
  })
  await flush(3)
  // A quiet but living server: a comment every 15 s, for five minutes.
  for (let beat = 0; beat < 20; beat += 1) {
    await pass(15)
    calls[0].send(': keep-alive\n\n')
    await flush(3)
  }
  assert.equal(calls.length, 1)
  assert.deepEqual(changes, [true])

  await pass(30)
  assert.equal(calls.length, 1, 'half a minute is not a silence yet')
  await pass(20)
  assert.equal(calls.length, 2)
  assert.ok(calls[0].cancelled, 'the dead connection is closed')
  assert.deepEqual(changes, [true, false, true])
  assert.equal(resyncs, 1)
  calls[1].send('data: {"n":2}\n\n')
  await flush(3)
  assert.deepEqual(events, [{ n: 2 }])

  // The network is away: the reopen is never answered, and is given up sooner.
  await pass(50)
  assert.equal(calls.length, 3)
  await pass(15)
  assert.equal(calls.length, 4)
  assert.deepEqual(changes, [true, false, true, false, false, true])

  stream.abort()
  await pass(120)
  assert.equal(calls.length, 4)
  assert.deepEqual(events, [{ n: 2 }], 'nothing is reported')
})

test('without reconnect a silence ends the stream and is reported', async t => {
  const pass = mockClock(t)
  const { request, calls } = silentServer()
  const events = []
  openEventStream(request, '/jobs/1/events', data => events.push(data))
  await pass(50)
  assert.equal(calls.length, 1)
  assert.deepEqual(events, [{ type: 'error', message: 'The live updates went silent' }])
})

test('silenceLimitMs null waits for a server that sends no keepalive', async t => {
  const pass = mockClock(t)
  const { request, calls } = silentServer()
  const events = []
  const stream = openEventStream(request, '/jobs/1/events', data => events.push(data), { reconnect: true, silenceLimitMs: null })
  await pass(600)
  assert.equal(calls.length, 1)
  calls[0].send('data: {"n":1}\n\n')
  await flush(3)
  assert.deepEqual(events, [{ n: 1 }])
  stream.abort()
})

test('only the reopen after a silence has to be answered sooner', async t => {
  const pass = mockClock(t)
  const calls = []
  const request = (path, { signal }) => new Promise((resolve, reject) => {
    signal.addEventListener('abort', () => reject(signal.reason), { once: true })
    calls.push({
      fail: () => reject(new TypeError('Failed to fetch')),
      answer: () => resolve(new Response(new ReadableStream({}), { headers: { 'Content-Type': 'text/event-stream' } })),
    })
  })
  const stream = openEventStream(request, '/cert/stream', () => {}, { reconnect: true })
  await pass(30)
  assert.equal(calls.length, 1, 'the first answer may take its time')
  calls[0].answer()
  // Silent for 40 s, then opened again after a second.
  await pass(50)
  assert.equal(calls.length, 2)
  // That reopen fails for a reason of its own: the next one has the full time.
  calls[1].fail()
  await pass(5)
  assert.equal(calls.length, 3)
  await pass(30)
  assert.equal(calls.length, 3)
  stream.abort()
})
