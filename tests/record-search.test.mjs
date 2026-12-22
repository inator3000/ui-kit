import assert from './support/assert.mjs'
import test, { after, beforeEach, mock } from 'node:test'
import { fileURLToPath } from 'node:url'
import { createServer } from 'vite'

const vite = await createServer({
  root: fileURLToPath(new URL('..', import.meta.url)),
  server: { middlewareMode: true },
  appType: 'custom',
  logLevel: 'silent',
})
const { effectScope, nextTick, ref } = await import('vue')
const { useRecordSearch } = await vite.ssrLoadModule('/src/v2/composables/useRecordSearch.ts')
after(() => vite.close())

// A people picker said "Nobody by that name yet" from the first letter on,
// before any answer, and went on saying it when the server failed; a cleared
// box still got its late answer. `status` tells these apart.
beforeEach(() => mock.timers.reset())

function box(options = {}) {
  mock.timers.enable({ apis: ['setTimeout'] })
  const calls = []
  const ask = kind => (...args) => new Promise((resolve, reject) => {
    const [text, request] = kind === 'search' ? args : ['', args[0]]
    calls.push({ kind, text, signal: request.signal, resolve, reject })
  })
  const scope = effectScope()
  const { suggest, ...rest } = options
  const search = scope.run(() => useRecordSearch({ search: ask('search'), ...(suggest ? { suggest: ask('suggest') } : {}), ...rest }))
  const now = () => ({ status: search.status.value, items: [...search.items.value], error: search.error.value, loading: search.loading.value })
  return { search, calls, scope, now }
}
const flush = async () => { for (let i = 0; i < 6; i += 1) await nextTick() }
const at = (status, items = [], extra = {}) => ({ status, items, error: null, loading: status === 'searching', ...extra })

test('typing is searching from the first letter, one request after the pause, then found or none', async () => {
  const { search, calls, now } = box()
  assert.deepEqual(now(), at('idle'))
  search.query.value = 'O'
  assert.deepEqual(now(), at('searching'))
  mock.timers.tick(150)
  search.query.value = ' Ost '
  mock.timers.tick(199)
  assert.equal(calls.length, 0)
  mock.timers.tick(1)
  assert.deepEqual(calls.map(call => call.text), ['Ost'])
  assert.deepEqual(now(), at('searching'), 'asked, not answered')
  calls[0].resolve({ items: ['Ostap'], total: 1 })
  await flush()
  assert.deepEqual(now(), at('found', ['Ostap']))

  search.query.value = 'Ost'
  assert.deepEqual(now(), at('found', ['Ostap']), 'a space is no new search')
  search.query.value = 'Ostz'
  assert.deepEqual(now(), at('searching', ['Ostap']), 'the last answer stays until the next')
  mock.timers.tick(200)
  calls[1].resolve([])
  await flush()
  assert.deepEqual(now(), at('none'))
})

test('a failure says why and is no "nobody"; retry asks for the same text at once', async () => {
  const { search, calls, now } = box({ errorMessage: error => `Because ${error.message}` })
  search.query.value = 'Ost'
  mock.timers.tick(200)
  calls[0].reject(new Error('down'))
  await flush()
  assert.deepEqual(now(), at('failed', [], { error: 'Because down' }))
  search.retry()
  assert.deepEqual(now(), at('searching'))
  mock.timers.tick(0)
  assert.deepEqual(calls.map(call => call.text), ['Ost', 'Ost'])
  calls[1].resolve(['Ostap'])
  await flush()
  assert.deepEqual(now(), at('found', ['Ostap']))
})

test('late answers and late failures are dropped, and their requests aborted', async () => {
  const { search, calls, now } = box()
  search.query.value = 'a'
  mock.timers.tick(200)
  search.query.value = 'ab'
  assert.equal(calls[0].signal.aborted, true)
  mock.timers.tick(200)
  calls[1].resolve(['ab'])
  await flush()
  calls[0].resolve(['a'])
  await flush()
  assert.deepEqual(now(), at('found', ['ab']))

  // Emptied: idle at once, and nothing comes under an empty box.
  search.query.value = 'abc'
  mock.timers.tick(200)
  search.clear()
  assert.deepEqual(now(), at('idle'))
  assert.equal(calls[2].signal.aborted, true)
  calls[2].reject(new Error('late'))
  await flush()
  assert.deepEqual(now(), at('idle'))
  search.query.value = 'x'
  search.query.value = ''
  mock.timers.tick(1000)
  assert.equal(calls.length, 3, 'emptied before the pause was over: never asked')
})

test('suggestions fill an empty box, and their failure can be retried', async () => {
  const { search, calls, now } = box({ suggest: true })
  assert.deepEqual(now(), at('idle', [], { loading: true }))
  calls[0].reject(new Error('Failed'))
  await flush()
  assert.equal(now().status, 'failed')
  search.retry()
  calls[1].resolve(['cited lately'])
  await flush()
  assert.deepEqual(now(), at('idle', ['cited lately']))
  search.query.value = 'q'
  mock.timers.tick(200)
  calls[2].resolve([])
  await flush()
  search.query.value = ''
  assert.deepEqual(now(), at('idle', [], { loading: true }))
  assert.deepEqual(calls.map(call => call.kind), ['suggest', 'suggest', 'search', 'suggest'])
})

test('a dialog: closing cancels and empties, opening starts with the suggestions; another kind searches again', async () => {
  const show = ref(false)
  const kind = ref('person')
  const query = ref('')
  const { calls, now } = box({ suggest: true, active: show, restartOn: kind, query })
  assert.equal(calls.length, 0, 'closed: nothing is asked')
  show.value = true
  assert.deepEqual(calls.map(call => call.kind), ['suggest'])
  query.value = 'Ost'
  mock.timers.tick(200)
  calls[1].resolve(['Ostap'])
  await flush()
  kind.value = 'source'
  assert.deepEqual(now(), at('searching'), 'the people are gone')
  mock.timers.tick(0)
  assert.equal(calls[2].text, 'Ost')
  show.value = false
  assert.equal(query.value, '')
  assert.equal(calls[2].signal.aborted, true)
  assert.deepEqual(now(), at('idle'))
})

test('a page that goes asks nothing more', async () => {
  const { search, calls, scope } = box()
  search.query.value = 'Ost'
  scope.stop()
  mock.timers.tick(1000)
  assert.equal(calls.length, 0)
})
