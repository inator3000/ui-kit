import assert from './support/assert.mjs'
import { readFile } from 'node:fs/promises'
import test, { after } from 'node:test'
import { closeDom } from './support/dom.mjs'

// `@inator3000/ui-kit/testing/web-locks`, an application's setup file for
// component tests: happy-dom has no Web Locks, so a sign-in there waits its
// turn through localStorage first.
after(closeDom)
const root = new URL('../', import.meta.url)
const pkg = JSON.parse(await readFile(new URL('package.json', root), 'utf8'))
const file = new URL(pkg.exports['./testing/web-locks'].import, root)
const load = copy => import(`${file.href}?${copy}`)

function withoutLocks() {
  Object.defineProperty(navigator, 'locks', { configurable: true, writable: true, value: null })
}

test('one holder of a name at a time, in the order asked, also after one that failed; other names do not wait', async () => {
  withoutLocks()
  await load('order')
  const steps = []
  let finish
  const first = navigator.locks.request('session', async (lock) => {
    steps.push(`first ${lock.name}`)
    await new Promise((resolve) => { finish = resolve })
    throw new Error('refused')
  })
  const second = navigator.locks.request('session', { mode: 'exclusive' }, () => { steps.push('second'); return 2 })
  const third = navigator.locks.request('session', () => { steps.push('third'); return 3 })
  assert.equal(await navigator.locks.request('other', () => 'at once'), 'at once')
  assert.deepEqual(steps, ['first session'])
  finish()
  await assert.rejects(first, /refused/)
  assert.deepEqual(await Promise.all([second, third]), [2, 3])
  assert.deepEqual(steps, ['first session', 'second', 'third'])
})

test('the API client signs in without waiting for other tabs', async () => {
  withoutLocks()
  // Node keeps running while a channel is open, and the client keeps its own.
  globalThis.BroadcastChannel = undefined
  await load('client')
  const { createApiClient } = await import(new URL(pkg.exports['./api'].import, root))
  let sent = 0
  const client = createApiClient({
    storageNamespace: 'locks-test',
    browserSession: true,
    fetch: async () => {
      sent += 1
      return new Response(JSON.stringify({ access_token: 'a', token_type: 'bearer' }), {
        headers: { 'content-type': 'application/json' },
      })
    },
  })
  const signIn = client.post('/auth/login', { username: 'a', password: 'b' })
  // Turns through localStorage take 100 ms; a few microtasks are enough here.
  for (let i = 0; i < 20 && !sent; i += 1) await Promise.resolve()
  assert.equal(sent, 1)
  await signIn
})

test('real Web Locks are left alone', async () => {
  const real = { request() {} }
  Object.defineProperty(navigator, 'locks', { configurable: true, writable: true, value: real })
  await load('real')
  assert.equal(navigator.locks, real)
})
