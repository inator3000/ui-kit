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
const { useAsyncAction } = await vite.ssrLoadModule('/src/v2/composables/useAsyncAction.ts')
after(() => vite.close())

const deferred = () => {
  let resolve
  let reject
  const promise = new Promise((resolvePromise, rejectPromise) => {
    resolve = resolvePromise
    reject = rejectPromise
  })
  return { promise, reject, resolve }
}

test('useAsyncAction shares one in-flight execution and preserves its result', async () => {
  const result = deferred()
  let calls = 0
  const action = useAsyncAction(async (value) => {
    calls += 1
    await result.promise
    return value * 2
  })

  const first = action.run(21)
  const second = action.run(999)

  assert.equal(action.pending.value, true)
  assert.equal(first, second)
  assert.equal(calls, 0)

  result.resolve()
  assert.equal(await first, 42)
  assert.equal(await second, 42)
  assert.equal(calls, 1)
  assert.equal(action.pending.value, false)
})

test('useAsyncAction preserves rejection identity, resets, and allows a retry', async () => {
  const failure = new Error('save failed')
  let calls = 0
  const action = useAsyncAction(async () => {
    calls += 1
    if (calls === 1) throw failure
    return 'saved'
  })

  await assert.rejects(action.run(), error => error === failure)
  assert.equal(action.pending.value, false)
  assert.equal(await action.run(), 'saved')
  assert.equal(calls, 2)
})

test('useAsyncAction turns synchronous throws into the returned rejection', async () => {
  const failure = new Error('invalid')
  const action = useAsyncAction(() => {
    throw failure
  })

  const execution = action.run()
  assert.equal(action.pending.value, true)
  await assert.rejects(execution, error => error === failure)
  assert.equal(action.pending.value, false)
})
