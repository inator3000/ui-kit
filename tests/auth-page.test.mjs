import assert from './support/assert.mjs'
import test from 'node:test'

import { ref } from 'vue'

import { useAuthPageController } from '../dist/api.js'

function deferred() {
  let resolve
  let reject
  const promise = new Promise((resolvePromise, rejectPromise) => {
    resolve = resolvePromise
    reject = rejectPromise
  })
  return { promise, resolve, reject }
}

test('auth page normalizes invite query values and exposes saved-session retry state', () => {
  const invite = ref(['INVITE-1', 'INVITE-2'])
  const sessionError = ref(null)
  const hasCredentials = ref(true)
  const page = useAuthPageController({
    inviteQuery: () => invite.value,
    sessionError: () => sessionError.value,
    hasCredentials: () => hasCredentials.value,
  })

  assert.equal(page.initialInvite.value, 'INVITE-1')
  assert.equal(page.savedSessionRetryAvailable.value, false)

  invite.value = 'INVITE-3'
  sessionError.value = 'session unavailable'
  assert.equal(page.initialInvite.value, 'INVITE-3')
  assert.equal(page.savedSessionRetryAvailable.value, true)

  hasCredentials.value = false
  assert.equal(page.savedSessionRetryAvailable.value, false)
})

test('auth page applies authenticated and rejected login branches', async () => {
  const sessionError = ref('saved session rejected')
  const events = []
  const page = useAuthPageController({
    initialError: 'old error',
    sessionError: () => sessionError.value,
  })

  assert.equal(page.error.value, 'old error')
  assert.deepEqual(
    await page.authenticate(async () => true, {
      onAuthenticated: () => events.push('authenticated'),
    }),
    { status: 'authenticated' },
  )
  assert.equal(page.error.value, null)
  assert.deepEqual(events, ['authenticated'])

  assert.deepEqual(
    await page.retrySavedSession(async () => false, {
      onRejected: message => events.push(`rejected:${message}`),
    }),
    { status: 'rejected', message: 'saved session rejected' },
  )
  assert.equal(page.error.value, 'saved session rejected')
  assert.deepEqual(events, ['authenticated', 'rejected:saved session rejected'])
})

test('auth page distinguishes an unverified account from a registration failure', async () => {
  const sessionError = ref('new session could not be verified')
  const events = []
  const page = useAuthPageController({ sessionError: () => sessionError.value })

  assert.deepEqual(
    await page.register(async () => false, {
      onCreatedUnverified: message => events.push(`unverified:${message}`),
    }),
    {
      status: 'created-unverified',
      message: 'new session could not be verified',
    },
  )
  assert.equal(page.error.value, null)

  const failure = new Error('offline')
  const result = await page.register(async () => {
    throw failure
  }, {
    mapError: error => error === failure ? 'Registration failed' : null,
    onError: (error, message) => events.push(`failed:${error === failure}:${message}`),
  })
  assert.equal(result.status, 'failed')
  assert.equal(result.error, failure)
  assert.equal(result.message, 'Registration failed')
  assert.equal(page.error.value, 'Registration failed')
  assert.deepEqual(events, [
    'unverified:new session could not be verified',
    'failed:true:Registration failed',
  ])
})

test('auth page propagates navigation callbacks without reclassifying them as request failures', async () => {
  for (const [name, invoke] of [
    [
      'authenticated',
      (page, callbackError, requestCallbacks) => page.authenticate(async () => true, {
        ...requestCallbacks,
        onAuthenticated: () => { throw callbackError },
      }),
    ],
    [
      'created-unverified',
      (page, callbackError, requestCallbacks) => page.register(async () => false, {
        ...requestCallbacks,
        onCreatedUnverified: () => { throw callbackError },
      }),
    ],
  ]) {
    const callbackError = new Error(`${name} navigation failed`)
    const requestEvents = []
    const page = useAuthPageController()
    const result = invoke(page, callbackError, {
      mapError: () => {
        requestEvents.push('mapped')
        return 'mapped as auth error'
      },
      onError: () => requestEvents.push('reported'),
    })

    await assert.rejects(result, error => error === callbackError)
    assert.equal(page.loading.value, false)
    assert.equal(page.error.value, null)
    assert.deepEqual(requestEvents, [])
  }
})

test('auth page propagates a failing error callback after preserving the request error state', async () => {
  const requestError = new Error('service unavailable')
  const callbackError = new Error('toast failed')
  const page = useAuthPageController()

  const result = page.authenticate(async () => {
    throw requestError
  }, {
    mapError: error => error === requestError ? 'Sign-in failed' : null,
    onError: () => { throw callbackError },
  })

  await assert.rejects(result, error => error === callbackError)
  assert.equal(page.loading.value, false)
  assert.equal(page.error.value, 'Sign-in failed')
})

test('auth page suppresses stale callbacks and keeps the newest request loading', async () => {
  const first = deferred()
  const second = deferred()
  const events = []
  const page = useAuthPageController()

  const firstResult = page.authenticate(() => first.promise, {
    onAuthenticated: () => events.push('first'),
  })
  const secondResult = page.authenticate(() => second.promise, {
    onAuthenticated: () => events.push('second'),
  })

  first.resolve(true)
  assert.deepEqual(await firstResult, { status: 'stale' })
  assert.equal(page.loading.value, true)
  assert.deepEqual(events, [])

  second.resolve(true)
  assert.deepEqual(await secondResult, { status: 'authenticated' })
  assert.equal(page.loading.value, false)
  assert.deepEqual(events, ['second'])
})

test('invalidating an auth page suppresses pending side effects', async () => {
  const pending = deferred()
  const events = []
  const page = useAuthPageController()
  const result = page.authenticate(() => pending.promise, {
    onAuthenticated: () => events.push('authenticated'),
  })

  page.invalidate()
  pending.resolve(true)

  assert.deepEqual(await result, { status: 'stale' })
  assert.equal(page.loading.value, false)
  assert.deepEqual(events, [])
})
