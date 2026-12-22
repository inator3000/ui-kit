import assert from './support/assert.mjs'
import test from 'node:test'

import {
  ApiError,
  createAuthSessionController,
  handleAuthExpiry,
  isAuthFailure,
} from '../dist/api.js'
import { holdSessionForm, sessionEnded } from '../dist/v2/session/sessionEnded.js'

const setWindow = (pathname, {
  search = '',
  hash = '',
  replace = () => {},
} = {}) => {
  globalThis.window = {
    location: {
      pathname,
      search,
      hash,
      replace,
    },
  }
}

test.after(() => {
  delete globalThis.window
})

const apiError = status => new ApiError(
  new Response(JSON.stringify({ detail: 'Request failed' }), {
    status,
    headers: { 'Content-Type': 'application/json' },
  }),
  'Request failed',
  { detail: 'Request failed' },
  'GET',
)

test('auth failure classification excludes transport and service failures', () => {
  assert.equal(isAuthFailure(apiError(401)), true)
  assert.equal(isAuthFailure(apiError(403)), false)
  assert.equal(isAuthFailure(apiError(500)), false)
  assert.equal(isAuthFailure(new TypeError('Network error')), false)
})

test('session controller applies a successfully loaded user', async () => {
  const applied = []
  const user = { id: 'user-1' }
  const session = createAuthSessionController({
    loadUser: async () => user,
    hasCredentials: () => true,
    clearCredentials: () => assert.fail('valid credentials must not be cleared'),
    applyUser: value => applied.push(value),
  })

  assert.deepEqual(await session.load(), { status: 'authenticated', user })
  assert.deepEqual(applied, [user])
})

test('session controller restores credentials before loading the user', async () => {
  const calls = []
  const user = { id: 'user-1' }
  const session = createAuthSessionController({
    restoreSession: async () => {
      calls.push('refresh')
      return true
    },
    loadUser: async () => {
      calls.push('me')
      return user
    },
    hasCredentials: () => true,
    clearCredentials: () => assert.fail('valid credentials must not be cleared'),
    applyUser: () => {},
  })

  assert.deepEqual(await session.load(), { status: 'authenticated', user })
  assert.deepEqual(calls, ['refresh', 'me'])
})

test('session controller skips the user probe without clearing a rejected shared session', async () => {
  let loadCalls = 0
  let clearCalls = 0
  const applied = []
  const session = createAuthSessionController({
    restoreSession: async () => false,
    loadUser: async () => {
      loadCalls += 1
      return { id: 'unexpected' }
    },
    hasCredentials: () => true,
    clearCredentials: () => { clearCalls += 1 },
    applyUser: value => applied.push(value),
  })

  assert.deepEqual(await session.load(), { status: 'anonymous', error: null })
  assert.equal(loadCalls, 0)
  assert.equal(clearCalls, 0)
  assert.deepEqual(applied, [null])
})

test('session controller preserves credentials when restoration is unavailable', async () => {
  const error = new TypeError('network unavailable')
  let loadCalls = 0
  let clearCalls = 0
  const applied = []
  const session = createAuthSessionController({
    restoreSession: async () => { throw error },
    loadUser: async () => {
      loadCalls += 1
      return { id: 'unexpected' }
    },
    hasCredentials: () => true,
    clearCredentials: () => { clearCalls += 1 },
    applyUser: value => applied.push(value),
  })

  assert.deepEqual(await session.load(), { status: 'unavailable', error })
  assert.equal(loadCalls, 0)
  assert.equal(clearCalls, 0)
  assert.deepEqual(applied, [])
})

test('session controller clears credentials only after an explicit auth failure', async () => {
  const applied = []
  let clearCalls = 0
  const error = apiError(401)
  const session = createAuthSessionController({
    loadUser: async () => { throw error },
    hasCredentials: () => true,
    clearCredentials: () => { clearCalls += 1 },
    applyUser: value => applied.push(value),
  })

  assert.deepEqual(await session.load(), { status: 'anonymous', error })
  assert.equal(clearCalls, 1)
  assert.deepEqual(applied, [null])
})

test('session controller preserves a newly issued session when user loading is unavailable', async () => {
  let hasCredentials = true
  const applied = []
  const error = apiError(503)
  const session = createAuthSessionController({
    loadUser: async () => { throw error },
    hasCredentials: () => hasCredentials,
    clearCredentials: () => { hasCredentials = false },
    applyUser: value => applied.push(value),
  })

  assert.deepEqual(await session.load(), { status: 'unavailable', error })
  assert.equal(hasCredentials, true)
  assert.deepEqual(applied, [])
})

test('session controller preserves credentials after a 403 authorization failure', async () => {
  let hasCredentials = true
  const applied = []
  const error = apiError(403)
  const session = createAuthSessionController({
    loadUser: async () => { throw error },
    hasCredentials: () => hasCredentials,
    clearCredentials: () => { hasCredentials = false },
    applyUser: value => applied.push(value),
  })

  assert.deepEqual(await session.load(), { status: 'unavailable', error })
  assert.equal(hasCredentials, true)
  assert.deepEqual(applied, [])
})

test('session controller ignores a stale load after a newer session wins', async () => {
  const pending = []
  const applied = []
  const session = createAuthSessionController({
    loadUser: () => new Promise(resolve => pending.push(resolve)),
    hasCredentials: () => true,
    clearCredentials: () => {},
    applyUser: value => applied.push(value),
  })

  const first = session.load()
  const second = session.load()
  pending[1]({ id: 'new-user' })
  assert.deepEqual(await second, {
    status: 'authenticated',
    user: { id: 'new-user' },
  })
  pending[0]({ id: 'old-user' })
  assert.deepEqual(await first, { status: 'stale' })
  assert.deepEqual(applied, [{ id: 'new-user' }])
})

test('clearing a session invalidates an in-flight user load', async () => {
  let resolveLoad
  let clearCalls = 0
  const applied = []
  const session = createAuthSessionController({
    loadUser: () => new Promise(resolve => { resolveLoad = resolve }),
    hasCredentials: () => true,
    clearCredentials: () => { clearCalls += 1 },
    applyUser: value => applied.push(value),
  })

  const pending = session.load()
  session.clear()
  resolveLoad({ id: 'stale-user' })

  assert.deepEqual(await pending, { status: 'stale' })
  assert.equal(clearCalls, 1)
  assert.deepEqual(applied, [null])
})

test('credential exchange is latest-wins before credentials are installed', async () => {
  const pendingCredentials = []
  const installed = []
  const applied = []
  const session = createAuthSessionController({
    loadUser: async () => ({ id: installed.at(-1) }),
    hasCredentials: () => installed.length > 0,
    clearCredentials: () => {},
    applyUser: value => applied.push(value),
  })

  const first = session.authenticate(
    () => new Promise(resolve => pendingCredentials.push(resolve)),
    credentials => installed.push(credentials),
  )
  const second = session.authenticate(
    () => new Promise(resolve => pendingCredentials.push(resolve)),
    credentials => installed.push(credentials),
  )

  pendingCredentials[1]('new-session')
  assert.deepEqual(await second, {
    status: 'authenticated',
    user: { id: 'new-session' },
  })
  pendingCredentials[0]('stale-session')
  assert.deepEqual(await first, { status: 'stale' })
  assert.deepEqual(installed, ['new-session'])
  assert.deepEqual(applied, [{ id: 'new-session' }])
})

test('logout invalidates pending credential success and failure', async () => {
  const pendingCredentials = []
  const installed = []
  let clearCalls = 0
  const session = createAuthSessionController({
    loadUser: async () => ({ id: 'unexpected' }),
    hasCredentials: () => installed.length > 0,
    clearCredentials: () => { clearCalls += 1 },
    applyUser: () => {},
  })

  const staleSuccess = session.authenticate(
    () => new Promise(resolve => pendingCredentials.push({ resolve })),
    credentials => installed.push(credentials),
  )
  session.clear()
  pendingCredentials[0].resolve('stale-session')
  assert.deepEqual(await staleSuccess, { status: 'stale' })

  const staleFailure = session.authenticate(
    () => new Promise((_, reject) => pendingCredentials.push({ reject })),
    credentials => installed.push(credentials),
  )
  session.clear()
  pendingCredentials[1].reject(apiError(401))
  assert.deepEqual(await staleFailure, { status: 'stale' })
  assert.deepEqual(installed, [])
  assert.equal(clearCalls, 2)
})

test('session controller applies anonymous state when no credentials exist', async () => {
  const applied = []
  let loadCalls = 0
  const session = createAuthSessionController({
    loadUser: async () => {
      loadCalls += 1
      return { id: 'unexpected' }
    },
    hasCredentials: () => false,
    clearCredentials: () => {},
    applyUser: value => applied.push(value),
  })

  assert.deepEqual(await session.load(), { status: 'anonymous', error: null })
  assert.equal(loadCalls, 0)
  assert.deepEqual(applied, [null])
})

test('auth expiry resolves without redirecting when already on the login route', async () => {
  let clearCalls = 0
  let replaceCalls = 0
  setWindow('/login', {
    search: '?next=%2Fprivate',
    replace: () => { replaceCalls += 1 },
  })

  await handleAuthExpiry({
    clearTokens: () => { clearCalls += 1 },
  })

  assert.equal(clearCalls, 1)
  assert.equal(replaceCalls, 0)
})

test('auth expiry resolves in non-browser environments', async () => {
  delete globalThis.window
  let clearCalls = 0

  await handleAuthExpiry({
    clearTokens: () => { clearCalls += 1 },
  })

  assert.equal(clearCalls, 1)
})

test('auth expiry waits for a changed form only where it can ask who is back, and keeps preserveLocation', async () => {
  const replacements = []
  setWindow('/settings', { replace: location => replacements.push(location) })
  Object.assign(globalThis.window, { addEventListener() {}, removeEventListener() {} })
  globalThis.document = { visibilityState: 'visible', addEventListener() {}, removeEventListener() {} }
  const release = holdSessionForm()
  let clearCalls = 0
  await handleAuthExpiry({ clearTokens: () => { clearCalls += 1 }, preserveLocation: false, whoIsBack: async () => 'same' })
  assert.equal(sessionEnded.value.signInUrl, '/login')
  assert.deepEqual([clearCalls, replacements], [0, []], 'the page is kept')
  release()
  for (let i = 0; i < 20 && sessionEnded.value; i += 1) await new Promise(resolve => setTimeout(resolve, 5))
  assert.equal(sessionEnded.value, null)
  assert.deepEqual(replacements, [], 'the same account is back')

  // An application that calls it itself: at once, a form or not. Refused by the browser, so it can be tried again.
  const again = holdSessionForm()
  globalThis.window.location.replace = (location) => { replacements.push(location); throw new Error('refused') }
  assert.throws(() => handleAuthExpiry({ clearTokens: () => { clearCalls += 1 }, preserveLocation: false }), /refused/)
  assert.deepEqual([clearCalls, replacements], [1, ['/login']])
  again()
  delete globalThis.document
})

test('auth expiry shares one pending hard redirect away from the login route', async () => {
  let clearCalls = 0
  const replacements = []
  setWindow('/settings', {
    search: '?tab=tokens',
    hash: '#active',
    replace: (location) => {
      replacements.push(location)
      globalThis.window.location.pathname = '/login'
    },
  })

  const first = handleAuthExpiry({
    clearTokens: () => { clearCalls += 1 },
  })
  const second = handleAuthExpiry({
    clearTokens: () => { clearCalls += 1 },
  })

  assert.equal(first, second)
  assert.equal(clearCalls, 2)
  assert.deepEqual(replacements, [
    '/login?next=%2Fsettings%3Ftab%3Dtokens%23active',
  ])

  const state = await Promise.race([
    first.then(() => 'resolved'),
    new Promise((resolve) => setTimeout(() => resolve('pending'), 10)),
  ])
  assert.equal(state, 'pending')
})
