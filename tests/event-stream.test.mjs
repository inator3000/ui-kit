import assert from './support/assert.mjs'
import { getEventListeners } from 'node:events'
import test from 'node:test'

import { ApiError, openEventStream } from '../dist/api.js'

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
  const { request, calls } = scriptedRequest([503, 503, 503, 503, 503, 503])
  const stream = openEventStream(request, '/accounts/8/events', () => {}, { reconnect: true })
  const { signal } = calls[0].options

  for (let retry = 1; retry <= 5; retry += 1) {
    await flush()
    assert.equal(calls.length, retry)
    assert.equal(getEventListeners(signal, 'abort').length, 1, `retry ${retry}`)
    timers.fire()
  }
  await flush()
  assert.equal(calls.length, 6)
  const [waiting] = timers.pending()

  stream.abort()
  await flush()
  assert.equal(getEventListeners(signal, 'abort').length, 0)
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
