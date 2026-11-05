import assert from './support/assert.mjs'
import test from 'node:test'

import {
  DEFAULT_SESSION_REQUEST_TIMEOUT_MS,
  createApiClient,
  createAuthSessionController,
  isTimeoutFailure,
} from '../dist/api.js'

function storage(initial = {}) {
  const values = new Map(Object.entries(initial))
  return {
    getItem: (key) => values.get(key) ?? null,
    setItem: (key, value) => values.set(key, value),
    removeItem: (key) => values.delete(key),
    values,
  }
}

function json(body, init = {}) {
  return new Response(JSON.stringify(body), {
    ...init,
    headers: { 'Content-Type': 'application/json', ...init.headers },
  })
}

function waitForAbort(signal) {
  assert.ok(signal instanceof AbortSignal)
  return new Promise((_resolve, reject) => {
    const keepAlive = setTimeout(() => {
      reject(new Error('Expected request signal to abort'))
    }, 1_000)
    if (signal.aborted) {
      clearTimeout(keepAlive)
      reject(signal.reason)
      return
    }
    signal.addEventListener('abort', () => {
      clearTimeout(keepAlive)
      reject(signal.reason)
    }, { once: true })
  })
}

test('session requests receive the default 15-second signal without affecting domain traffic', async () => {
  assert.equal(DEFAULT_SESSION_REQUEST_TIMEOUT_MS, 15_000)
  const calls = []
  const client = createApiClient({
    storageNamespace: 'default_session',
    storage: storage(),
    fetch: async (url, init = {}) => {
      calls.push({ url, signal: init.signal })
      return json({ ok: true })
    },
  })

  await client.get('/auth/me?fresh=1', { auth: false })
  await client.get('/auth/metadata', { auth: false })
  await client.get('/records', { auth: false })

  assert.ok(calls[0].signal instanceof AbortSignal)
  assert.equal(calls[1].signal, undefined)
  assert.equal(calls[2].signal, undefined)
})

test('session timeout paths and deadlines are configurable and can be disabled', async () => {
  const configuredCalls = []
  const configured = createApiClient({
    storageNamespace: 'configured_session',
    storage: storage(),
    session: { timeoutMs: 50, paths: ['/session/me', '/bootstrap/*'] },
    fetch: async (url, init = {}) => {
      configuredCalls.push({ url, signal: init.signal })
      return json({ ok: true })
    },
  })

  await configured.get('/auth/me', { auth: false })
  await configured.get('/session/me#retry', { auth: false })
  await configured.get('/bootstrap/current', { auth: false })

  assert.equal(configuredCalls[0].signal, undefined)
  assert.ok(configuredCalls[1].signal instanceof AbortSignal)
  assert.ok(configuredCalls[2].signal instanceof AbortSignal)

  const disabledCalls = []
  const disabled = createApiClient({
    storageNamespace: 'disabled_session',
    storage: storage(),
    session: false,
    fetch: async (url, init = {}) => {
      disabledCalls.push({ url, signal: init.signal })
      return json({ ok: true })
    },
  })
  await disabled.get('/auth/me', { auth: false })
  assert.equal(disabledCalls[0].signal, undefined)

  assert.throws(
    () => createApiClient({
      storageNamespace: 'bad_timeout',
      storage: storage(),
      session: { timeoutMs: 0 },
      fetch: async () => json({ ok: true }),
    }),
    /positive finite number/,
  )
})

test('an explicit caller signal remains authoritative for a session request', async () => {
  const controller = new AbortController()
  let receivedSignal
  const client = createApiClient({
    storageNamespace: 'explicit_signal',
    storage: storage(),
    session: { timeoutMs: 10 },
    fetch: async (_url, init = {}) => {
      receivedSignal = init.signal
      return json({ ok: true })
    },
  })

  await client.get('/auth/me', { auth: false, signal: controller.signal })
  assert.equal(receivedSignal, controller.signal)
  assert.equal(receivedSignal.aborted, false)
})

test('session bootstrap timeouts reject without clearing valid credentials', async () => {
  const tokenStorage = storage({
    timeout_access_token: 'access',
    timeout_refresh_token: 'refresh',
  })
  const client = createApiClient({
    storageNamespace: 'timeout',
    storage: tokenStorage,
    session: { timeoutMs: 20 },
    fetch: async (_url, init = {}) => waitForAbort(init.signal),
  })
  const applied = []
  let clearCalls = 0
  const session = createAuthSessionController({
    loadUser: () => client.get('/auth/me', { refresh: false }),
    hasCredentials: () => Boolean(client.getAccessToken()),
    clearCredentials: () => {
      clearCalls += 1
      client.clearTokens()
    },
    applyUser: value => applied.push(value),
  })

  const result = await session.load()
  assert.equal(result.status, 'unavailable')
  assert.equal(isTimeoutFailure(result.error), true)
  assert.equal(clearCalls, 0)
  assert.deepEqual(applied, [])
  assert.equal(client.getAccessToken(), 'access')
  assert.equal(client.getRefreshToken(), 'refresh')
})

test('the configured refresh endpoint receives a deadline and timeout preserves credentials', async () => {
  const tokenStorage = storage({
    refresh_timeout_access_token: 'access',
    refresh_timeout_refresh_token: 'refresh',
  })
  let refreshUrl
  const client = createApiClient({
    storageNamespace: 'refresh_timeout',
    storage: tokenStorage,
    refresh: { path: '/session/rotate' },
    session: { timeoutMs: 20, paths: [] },
    fetch: async (url, init = {}) => {
      refreshUrl = url
      return waitForAbort(init.signal)
    },
  })

  await assert.rejects(client.refreshTokens(), isTimeoutFailure)
  assert.equal(refreshUrl, '/api/session/rotate')
  assert.equal(client.getAccessToken(), 'access')
  assert.equal(client.getRefreshToken(), 'refresh')
})

test('a session replacement wins over a refresh timeout race', async () => {
  const tokenStorage = storage({
    refresh_race_access_token: 'old-access',
    refresh_race_refresh_token: 'old-refresh',
  })
  let refreshStarted
  const started = new Promise(resolve => { refreshStarted = resolve })
  const client = createApiClient({
    storageNamespace: 'refresh_race',
    storage: tokenStorage,
    session: { timeoutMs: 25 },
    fetch: async (_url, init = {}) => {
      refreshStarted()
      return waitForAbort(init.signal)
    },
  })

  const staleRefresh = client.refreshTokens()
  await started
  client.setTokens('replacement-access', 'replacement-refresh')

  assert.equal(await staleRefresh, false)
  assert.equal(client.getAccessToken(), 'replacement-access')
  assert.equal(client.getRefreshToken(), 'replacement-refresh')
})
