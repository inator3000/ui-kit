import assert from './support/assert.mjs'
import test from 'node:test'

import { createApiClient, createEquipmentClient } from '../dist/api.js'

// createEquipmentClient over the application's ApiClient, against backend-kit's
// equipment routes (its docs/equipment.md): the paths, methods and bodies the
// server reads, ids escaped in a path, and the two event streams.

const WORKSPACE = '0199a000-0000-7000-8000-000000000001'
const encoder = new TextEncoder()

function flush(rounds = 30) {
  return (async () => {
    for (let i = 0; i < rounds; i += 1) await new Promise(resolve => setImmediate(resolve))
  })()
}

/**
 * An event-stream answer that sends `blocks`, then stays open until aborted,
 * or ends (`close`) as backend-kit's stream does after `revoked`.
 */
function eventStream(blocks, signal, { close = false } = {}) {
  const body = new ReadableStream({
    start(controller) {
      for (const block of blocks) controller.enqueue(encoder.encode(block))
      if (close) controller.close()
      else signal.addEventListener('abort', () => controller.error(new DOMException('aborted', 'AbortError')))
    },
  })
  return new Response(body, { status: 200, headers: { 'Content-Type': 'text/event-stream' } })
}

function application(answer, options) {
  const requests = []
  const values = new Map()
  const api = createApiClient({
    baseUrl: '/api',
    storageNamespace: 'equipment',
    storage: {
      getItem: key => values.get(key) ?? null,
      setItem: (key, value) => values.set(key, value),
      removeItem: key => values.delete(key),
    },
    workspace: { getActiveWorkspaceId: () => WORKSPACE },
    fetch: async (url, init) => {
      const headers = new Headers(init.headers)
      const request = {
        call: `${init.method} ${String(url)}`,
        workspace: headers.get('X-Workspace-ID'),
        accept: headers.get('Accept'),
        ...(init.body ? { body: JSON.parse(init.body) } : {}),
      }
      requests.push(request)
      return answer(request, init.signal)
    },
  })
  api.setTokens('access-1', 'refresh-1')
  return { equipment: createEquipmentClient(api, options), requests }
}

const json = value => new Response(value === undefined ? null : JSON.stringify(value), {
  status: value === undefined ? 204 : 200,
  headers: { 'Content-Type': 'application/json' },
})

test('every operation reaches its route with the body backend-kit reads', async () => {
  const { equipment, requests } = application(() => json({}))
  const id = 'eq/1 #a'
  const escaped = encodeURIComponent(id)

  await equipment.providers()
  await equipment.list()
  await equipment.create({ provider_id: 'delonghi.ecam', name: 'Eletta', notes: null, config: { host: 'coffee.local', api_key: 'k' } })
  await equipment.update(id, { name: 'Eletta', notes: null, config: { host: 'kitchen.local' }, clear_secrets: [] })
  await equipment.test(id)
  await equipment.testDraft({ provider_id: 'delonghi.ecam', config: { host: 'coffee.local' }, equipment_id: id, clear_secrets: [] })
  await equipment.diagnostics(id)
  await equipment.diagnostics(id, { after: 'ab12-7', limit: 50 })

  assert.deepEqual(requests.map(({ call, body }) => (body ? { call, body } : { call })), [
    { call: 'GET /api/equipment/providers' },
    { call: 'GET /api/equipment' },
    { call: 'POST /api/equipment', body: { provider_id: 'delonghi.ecam', name: 'Eletta', notes: null, config: { host: 'coffee.local', api_key: 'k' } } },
    { call: `PUT /api/equipment/${escaped}`, body: { name: 'Eletta', notes: null, config: { host: 'kitchen.local' }, clear_secrets: [] } },
    { call: `POST /api/equipment/${escaped}/test` },
    { call: 'POST /api/equipment/test', body: { provider_id: 'delonghi.ecam', config: { host: 'coffee.local' }, equipment_id: id, clear_secrets: [] } },
    { call: `GET /api/equipment/${escaped}/diagnostics` },
    { call: `GET /api/equipment/${escaped}/diagnostics?after=ab12-7&limit=50` },
  ])
  assert.ok(requests.every(request => request.workspace === WORKSPACE), 'in the active workspace')
})

test('delete answers nothing and a router mounted elsewhere is followed', async () => {
  const { equipment, requests } = application(() => json(undefined), { basePath: '/devices/' })

  assert.equal(await equipment.remove('eq-1'), undefined)
  assert.deepEqual(requests.map(request => request.call), ['DELETE /api/devices/eq-1'])
})

test('the status stream hands over its frames and ignores other events', async () => {
  const items = [{ id: 'eq-1', state: { status: 'brewing', health: 'ok', detail: null, metrics: {}, facts: {}, updated_at: null, stale: false } }]
  const { equipment, requests } = application((request, signal) => eventStream([
    'event: hello\ndata: {"items": "not a frame"}\n\n',
    `event: status\ndata: ${JSON.stringify({ items })}\n\n`,
    'event: status\ndata: {"no": "items"}\n\n',
  ], signal))
  const frames = []
  const stop = equipment.streamStatus({ onFrame: frame => frames.push(frame) })
  await flush()
  stop()

  assert.deepEqual(frames, [{ items }])
  assert.deepEqual(requests.map(({ call, accept }) => ({ call, accept })), [
    { call: 'GET /api/equipment/status/events', accept: 'text/event-stream' },
  ])
})

test('the diagnostics stream resumes after the newest event the view has', async () => {
  const frame = {
    equipment_id: 'eq-1', name: 'Eletta', provider_id: 'delonghi.ecam', provider_label: null,
    state: { status: 'ready', health: 'ok', detail: null, metrics: {}, facts: {}, updated_at: null, stale: false },
    freshness: { state: 'live', last_update_at: null, age_seconds: null, stale_after_seconds: 60 },
    events: [], latest_event_id: 'ab12-9',
  }
  const { equipment, requests } = application((request, signal) => eventStream([
    `event: diagnostics\ndata: ${JSON.stringify(frame)}\n\n`,
  ], signal))
  const frames = []
  const stop = equipment.streamDiagnostics('eq 1', 'ab12-7', { onFrame: value => frames.push(value) })
  await flush()
  stop()

  assert.deepEqual(frames, [frame])
  assert.deepEqual(requests.map(request => request.call), ['GET /api/equipment/eq%201/diagnostics/events?after=ab12-7'])
})

test('a revoked stream ends for good and says why', async t => {
  // Every reconnect delay passes at once: a stream that would reopen does.
  const realSetTimeout = globalThis.setTimeout
  globalThis.setTimeout = callback => { setImmediate(callback); return 0 }
  t.after(() => { globalThis.setTimeout = realSetTimeout })
  const { equipment, requests } = application((request, signal) => eventStream([
    'event: revoked\ndata: {"reason": "access_revoked"}\n\n',
  ], signal, { close: true }))
  const errors = []
  const stop = equipment.streamStatus({ onFrame: () => assert.fail('no frame'), onError: message => errors.push(message) })
  await flush(60)
  stop()

  assert.deepEqual(errors, ['Live updates stopped: sign in again to resume them'])
  assert.equal(requests.length, 1, 'not reopened')
})
