import assert from './support/assert.mjs'
import test, { after } from 'node:test'
import { fileURLToPath } from 'node:url'
import { createServer } from 'vite'

const vite = await createServer({
  root: fileURLToPath(new URL('..', import.meta.url)),
  server: { middlewareMode: true },
  appType: 'custom',
  logLevel: 'silent',
})
const { effectScope, nextTick, ref } = await import('vue')
const { useRequestGate } = await vite.ssrLoadModule('/src/v2/composables/useRequestGate.ts')
const { useScopedLoader } = await vite.ssrLoadModule('/src/v2/composables/useScopedLoader.ts')
after(() => vite.close())

function deferred() {
  let resolve
  let reject
  const promise = new Promise((resolvePromise, rejectPromise) => {
    resolve = resolvePromise
    reject = rejectPromise
  })
  return { promise, resolve, reject }
}

/** A list view's state and a fake API whose responses the test releases. */
function listView({ workspace = 'w1', ...options } = {}) {
  const workspaceId = ref(workspace)
  const rows = ref([])
  const calls = []
  const resets = []
  const scope = effectScope()
  const loader = scope.run(() => useScopedLoader({
    scope: () => workspaceId.value,
    load: (id, request) => {
      const call = { id, signal: request.signal, ...deferred() }
      calls.push(call)
      return call.promise
    },
    apply: value => { rows.value = value },
    reset: () => {
      resets.push(workspaceId.value)
      rows.value = []
    },
    errorMessage: error => `Rows could not be loaded: ${error.message}`,
    ...options,
  }))
  return { workspaceId, rows, calls, resets, scope, loader }
}

const settle = async () => {
  for (let i = 0; i < 3; i += 1) await nextTick()
}

test('useScopedLoader loads the current scope and applies the result', async () => {
  const view = listView()
  await settle()

  assert.deepEqual(view.calls.map(call => call.id), ['w1'])
  assert.equal(view.loader.loading.value, true)
  view.calls[0].resolve(['a'])
  await settle()

  assert.deepEqual(view.rows.value, ['a'])
  assert.equal(view.loader.loading.value, false)
  assert.equal(view.loader.error.value, null)
  view.scope.stop()
})

test('a response for a workspace the user has left never reaches the new workspace', async () => {
  const view = listView()
  await settle()
  view.calls[0].resolve(['kept'])
  await settle()
  view.loader.load()
  await settle()

  view.workspaceId.value = 'w2'
  assert.equal(view.calls[1].signal.aborted, true, 'the old workspace request is cancelled at once')
  await settle()
  assert.deepEqual(view.rows.value, [], 'the old workspace rows are cleared')
  view.calls[1].resolve(['from w1'])
  await settle()
  assert.deepEqual(view.rows.value, [])
  assert.equal(view.loader.loading.value, true, 'w2 is still loading')

  view.calls[2].resolve(['from w2'])
  await settle()
  assert.deepEqual(view.calls.map(call => call.id), ['w1', 'w1', 'w2'])
  assert.deepEqual(view.rows.value, ['from w2'])
  assert.equal(view.loader.loading.value, false)
  view.scope.stop()
})

test('only the latest load in a scope applies', async () => {
  const view = listView()
  await settle()
  const second = view.loader.load()
  assert.equal(view.calls[0].signal.aborted, true)

  view.calls[1].resolve(['second'])
  view.calls[0].resolve(['first'])
  assert.equal(await second, true)
  await settle()
  assert.deepEqual(view.rows.value, ['second'])
  view.scope.stop()
})

test('a reload in the same scope keeps the rows on screen by default', async () => {
  const view = listView()
  await settle()
  view.calls[0].resolve(['a'])
  await settle()
  const resetsBefore = view.resets.length

  const reload = view.loader.load()
  assert.deepEqual(view.rows.value, ['a'])
  view.calls[1].resolve(['a', 'b'])
  assert.equal(await reload, true)
  assert.deepEqual(view.rows.value, ['a', 'b'])
  assert.equal(view.resets.length, resetsBefore)
  view.scope.stop()
})

test("resetOn: 'load' clears the state before every load", async () => {
  const view = listView({ resetOn: 'load' })
  await settle()
  view.calls[0].resolve(['a'])
  await settle()

  void view.loader.load()
  assert.deepEqual(view.rows.value, [])
  view.scope.stop()
})

test('a failed load sets error and resolves false; the next load clears it', async () => {
  const view = listView()
  await settle()
  const first = view.loader.load()
  view.calls[1].reject(new Error('502'))

  assert.equal(await first, false)
  assert.equal(view.loader.error.value, 'Rows could not be loaded: 502')
  assert.equal(view.loader.loading.value, false)

  const retry = view.loader.load()
  assert.equal(view.loader.error.value, null)
  view.calls[2].resolve(['ok'])
  assert.equal(await retry, true)
  view.scope.stop()
})

test('a superseded failure is ignored and resolves true', async () => {
  const view = listView({ immediate: false })
  const stale = view.loader.load()
  view.workspaceId.value = 'w2'
  view.calls[0].reject(new Error('gone'))

  assert.equal(await stale, true)
  assert.equal(view.loader.error.value, null)
  view.scope.stop()
})

test('an error thrown by apply is reported like a failed load', async () => {
  const view = listView({ apply: () => { throw new Error('bad page') } })
  await settle()
  const load = view.loader.load()
  view.calls[1].resolve([])

  assert.equal(await load, false)
  assert.equal(view.loader.error.value, 'Rows could not be loaded: bad page')
  view.scope.stop()
})

test('without a scope the loader resets, stays idle and calls nothing', async () => {
  const view = listView({ workspace: null })
  await settle()

  assert.deepEqual(view.calls, [])
  assert.equal(view.loader.loading.value, false)
  assert.equal(await view.loader.load(), true)
  assert.ok(view.resets.length >= 1)

  view.workspaceId.value = 'w1'
  view.calls.length = 0
  await settle()
  view.calls[0]?.resolve(['a'])
  view.workspaceId.value = null
  await settle()
  assert.deepEqual(view.rows.value, [])
  assert.equal(view.loader.loading.value, false)
  view.scope.stop()
})

test('a response that arrives after unmount is dropped and its request aborted', async () => {
  const view = listView()
  await settle()
  const call = view.calls[0]
  view.scope.stop()

  assert.equal(call.signal.aborted, true)
  call.resolve(['late'])
  await settle()
  assert.deepEqual(view.rows.value, [])
})

test('immediate: false loads only when asked, and still follows the scope', async () => {
  const view = listView({ immediate: false })
  await settle()
  assert.deepEqual(view.calls, [])

  const first = view.loader.load()
  view.calls[0].resolve(['w1 row'])
  assert.equal(await first, true)
  assert.deepEqual(view.rows.value, ['w1 row'])

  const inFlight = view.loader.load()
  assert.equal(view.loader.loading.value, true)
  view.workspaceId.value = 'w2'
  assert.deepEqual(view.rows.value, [], 'the w1 rows are gone at once')
  assert.deepEqual(view.resets, ['w2'])
  assert.equal(view.loader.loading.value, false, 'the dropped request does not keep the view loading')
  view.calls[1].resolve(['late w1 row'])
  assert.equal(await inFlight, true)
  await settle()
  assert.deepEqual(view.rows.value, [])
  assert.equal(view.calls.length, 2, 'no automatic reload')

  const failed = view.loader.load()
  view.calls[2].reject(new Error('502'))
  assert.equal(await failed, false)
  assert.equal(view.loader.error.value, 'Rows could not be loaded: 502')
  view.workspaceId.value = 'w3'
  assert.equal(view.loader.error.value, null, 'the w2 error does not follow into w3')
  view.scope.stop()
})

test('a switch and a revert in one tick reload the original scope', async () => {
  const view = listView()
  await settle()
  view.calls[0].resolve(['w1 rows'])
  await settle()
  void view.loader.load()

  view.workspaceId.value = 'w2'
  view.workspaceId.value = 'w1'
  await settle()

  assert.deepEqual(view.calls.map(call => call.id), ['w1', 'w1', 'w1'])
  assert.equal(view.calls[1].signal.aborted, true)
  view.calls[2].resolve(['w1 again'])
  await settle()
  assert.deepEqual(view.rows.value, ['w1 again'])
  assert.equal(view.loader.loading.value, false)
  view.scope.stop()
})

test('a tuple scope reloads when any part changes and keeps rows when none does', async () => {
  const workspaceId = ref('w1')
  const routeId = ref('7')
  const calls = []
  const scope = effectScope()
  scope.run(() => useScopedLoader({
    scope: () => (workspaceId.value ? [workspaceId.value, routeId.value] : null),
    load: key => {
      calls.push(key.join('/'))
      return Promise.resolve(key)
    },
    apply: () => {},
    errorMessage: () => 'failed',
  }))
  await settle()
  routeId.value = '8'
  await settle()
  workspaceId.value = 'w2'
  await settle()

  assert.deepEqual(calls, ['w1/7', 'w1/8', 'w2/8'])
  scope.stop()
})

test('a tuple scope that re-evaluates to the same parts keeps its request', async () => {
  // Like vue-router's route.params: a new object on every navigation, here a
  // query change that keeps the id.
  const params = ref({ id: '7' })
  const rows = ref(null)
  const pending = deferred()
  let calls = 0
  const scope = effectScope()
  const loader = scope.run(() => useScopedLoader({
    scope: () => ['w1', params.value.id],
    load: () => {
      calls += 1
      return pending.promise
    },
    apply: value => { rows.value = value },
    errorMessage: () => 'failed',
  }))
  await settle()
  params.value = { id: '7' }
  await settle()
  pending.resolve('detail 7')
  await settle()

  assert.equal(calls, 1)
  assert.equal(rows.value, 'detail 7')
  assert.equal(loader.loading.value, false)
  scope.stop()
})

test('useRequestGate invalidates on a source change and on scope disposal', async () => {
  const dialogOpen = ref(true)
  const scope = effectScope()
  const gate = scope.run(() => useRequestGate({ abortable: true, invalidateOn: dialogOpen }))

  const first = gate.start()
  dialogOpen.value = false
  assert.equal(first.isCurrent(), false, 'closing the dialog drops its request')
  assert.equal(first.signal.aborted, true)

  const second = gate.start()
  assert.equal(second.isCurrent(), true)
  assert.equal(gate.isScopeActive(), true)
  scope.stop()
  assert.equal(second.isCurrent(), false, 'unmount drops the request')
  assert.equal(gate.isScopeActive(), false)
})

test('useRequestGate without abortable is a latest-request gate with sources in an array', () => {
  const routeId = ref('1')
  const workspaceId = ref('w1')
  const scope = effectScope()
  const gate = scope.run(() => useRequestGate({ invalidateOn: [routeId, workspaceId] }))

  const first = gate.start()
  assert.equal('signal' in first, false)
  workspaceId.value = 'w2'
  assert.equal(first.isCurrent(), false)
  const second = gate.start()
  routeId.value = '2'
  assert.equal(second.isCurrent(), false)
  scope.stop()
})
