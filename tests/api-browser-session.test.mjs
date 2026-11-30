import assert from './support/assert.mjs'
import test from 'node:test'

import { ApiError, createApiClient } from '../dist/api.js'

function storage(initial = {}) {
  const values = new Map(Object.entries(initial))
  const writes = []
  return {
    getItem: (key) => values.get(key) ?? null,
    setItem: (key, value) => {
      writes.push(['set', key, value])
      values.set(key, value)
    },
    removeItem: (key) => {
      writes.push(['remove', key])
      values.delete(key)
    },
    values,
    writes,
  }
}

function assertNoBrowserSessionWrites(tokenStorage) {
  assert.equal(
    tokenStorage.writes.some(([operation, key]) => (
      operation === 'set' && key.endsWith('_browser_session_state')
    )),
    false,
  )
}

function json(body, init = {}) {
  return new Response(JSON.stringify(body), {
    ...init,
    headers: { 'Content-Type': 'application/json', ...init.headers },
  })
}

function deferred() {
  let resolve
  let reject
  const promise = new Promise((resolvePromise, rejectPromise) => {
    resolve = resolvePromise
    reject = rejectPromise
  })
  return { promise, resolve, reject }
}

const nextTurn = () => new Promise(resolve => setTimeout(resolve, 0))

test('cookie session keeps access in memory and deletes persisted legacy tokens', async () => {
  const tokenStorage = storage({
    secure_access_token: 'legacy-access',
    secure_refresh_token: 'legacy-refresh',
  })
  const calls = []
  const client = createApiClient({
    storageNamespace: 'secure',
    storage: tokenStorage,
    browserSession: true,
    fetch: async (url, init = {}) => {
      calls.push({
        url,
        credentials: init.credentials,
        authorization: new Headers(init.headers).get('authorization'),
      })
      return json({ ok: true })
    },
  })

  assert.deepEqual(Object.fromEntries(tokenStorage.values), {})
  assert.deepEqual(tokenStorage.writes, [
    ['remove', 'secure_access_token'],
    ['remove', 'secure_refresh_token'],
    ['remove', 'secure_browser_session_state'],
  ])
  assert.equal(client.getAccessToken(), null)
  assert.equal(client.getRefreshToken(), null)
  assert.equal(client.getCredentialState(), 'unknown')
  assert.equal(client.hasCredentials(), true)

  client.setTokensFromResponse({ access_token: 'memory-access' })
  assert.equal(client.getAccessToken(), 'memory-access')
  assert.equal(client.getRefreshToken(), null)
  assert.equal(tokenStorage.values.has('secure_browser_session_state'), false)
  assert.equal(client.getCredentialState(), 'present')

  await client.get('/records', { credentials: 'omit' })
  assert.deepEqual(calls, [{
    url: '/api/records',
    credentials: 'include',
    authorization: 'Bearer memory-access',
  }])

  client.clearTokens()
  assert.equal(client.getAccessToken(), null)
  assert.equal(tokenStorage.values.has('secure_browser_session_state'), false)
  assertNoBrowserSessionWrites(tokenStorage)
  assert.equal(tokenStorage.values.has('secure_access_token'), false)
  assert.equal(tokenStorage.values.has('secure_refresh_token'), false)
  assert.equal(client.getCredentialState(), 'absent')
  assert.equal(client.hasCredentials(), false)
})

test('cookie session restores from the HttpOnly refresh cookie before the user probe', async () => {
  const calls = []
  let resourceCalls = 0
  const client = createApiClient({
    storageNamespace: 'bootstrap',
    storage: storage(),
    browserSession: true,
    fetch: async (url, init = {}) => {
      const headers = new Headers(init.headers)
      calls.push({
        url,
        body: init.body,
        contentType: headers.get('content-type'),
        credentials: init.credentials,
        authorization: headers.get('authorization'),
      })
      if (url === '/api/auth/refresh') {
        return json({ access_token: 'bootstrapped-access' })
      }
      resourceCalls += 1
      return headers.get('authorization') === 'Bearer bootstrapped-access'
        ? json({ id: 7 })
        : json({ detail: 'Missing bearer' }, { status: 401 })
    },
  })

  assert.equal(client.getCredentialState(), 'unknown')
  assert.equal(client.hasCredentials(), true)
  assert.equal(await client.restoreSession(), true)
  assert.deepEqual(await client.get('/auth/me'), { id: 7 })
  assert.equal(client.getCredentialState(), 'present')
  assert.equal(resourceCalls, 1)
  assert.deepEqual(calls, [
    {
      url: '/api/auth/refresh',
      body: undefined,
      contentType: null,
      credentials: 'include',
      authorization: null,
    },
    {
      url: '/api/auth/me',
      body: undefined,
      contentType: null,
      credentials: 'include',
      authorization: 'Bearer bootstrapped-access',
    },
  ])
})

test('cookie session restore stops before the user probe when no cookie exists', async () => {
  const calls = []
  const client = createApiClient({
    storageNamespace: 'anonymous_bootstrap',
    storage: storage(),
    browserSession: true,
    fetch: async (url) => {
      calls.push(url)
      return json({ detail: 'Missing refresh cookie' }, { status: 401 })
    },
  })

  assert.equal(await client.restoreSession(), false)
  assert.deepEqual(calls, ['/api/auth/refresh'])
  assert.equal(client.getCredentialState(), 'absent')
  assert.equal(client.hasCredentials(), false)
})

test('cookie session restore adopts a concurrent cross-tab login instead of clearing it', async () => {
  const sharedStorage = storage()
  const staleRefresh = deferred()
  let firstRefreshCalls = 0
  const firstTab = createApiClient({
    storageNamespace: 'restore_login_race',
    storage: sharedStorage,
    browserSession: { crossTab: false },
    fetch: async (url) => {
      assert.equal(url, '/api/auth/refresh')
      firstRefreshCalls += 1
      if (firstRefreshCalls === 1) return staleRefresh.promise
      return json({ access_token: 'replacement-access' })
    },
  })
  const secondTab = createApiClient({
    storageNamespace: 'restore_login_race',
    storage: sharedStorage,
    browserSession: { crossTab: false },
    fetch: async (url) => {
      assert.equal(url, '/api/auth/login')
      return json({ access_token: 'login-access' })
    },
  })

  const restore = firstTab.restoreSession()
  await nextTurn()
  const login = await secondTab.post('/auth/login', { username: 'new-user' }, {
    auth: false,
    workspace: false,
  })
  secondTab.setTokensFromResponse(login)
  staleRefresh.resolve(json({ access_token: 'stale-access' }))

  assert.equal(await restore, true)
  assert.equal(firstRefreshCalls, 2)
  assert.equal(firstTab.getAccessToken(), 'replacement-access')
  assert.equal(firstTab.getCredentialState(), 'present')
  assert.equal(sharedStorage.values.has('restore_login_race_browser_session_state'), false)
  assertNoBrowserSessionWrites(sharedStorage)
})

test('cookie mode never sends a legacy localStorage refresh token to the server', async () => {
  // Backend kit 0.3.0 refuses a body refresh token in browser-session mode.
  // The removed migrateLegacyRefresh option must not bring the exchange back.
  for (const browserSession of [true, { migrateLegacyRefresh: true }]) {
    const tokenStorage = storage({
      clean_access_token: 'legacy-access',
      clean_refresh_token: 'legacy-refresh',
    })
    const calls = []

    const client = createApiClient({
      storageNamespace: 'clean',
      storage: tokenStorage,
      browserSession,
      fetch: async (url, init = {}) => {
        const headers = new Headers(init.headers)
        calls.push({
          url,
          body: init.body,
          contentType: headers.get('content-type'),
          authorization: headers.get('authorization'),
        })
        return json({ access_token: 'cookie-access' })
      },
    })

    assert.equal(client.getAccessToken(), null)
    assert.equal(client.getRefreshToken(), null)
    assert.equal(tokenStorage.values.has('clean_access_token'), false)
    assert.equal(tokenStorage.values.has('clean_refresh_token'), false)

    assert.equal(await client.restoreSession(), true)
    assert.deepEqual(calls, [{
      url: '/api/auth/refresh',
      body: undefined,
      contentType: null,
      authorization: null,
    }])
    assert.equal(client.getAccessToken(), 'cookie-access')
  }
})

test('cookie logout clears memory and expires the server cookie', async () => {
  const calls = []
  const client = createApiClient({
    storageNamespace: 'logout_cookie',
    storage: storage(),
    browserSession: { logoutPath: '/session/logout' },
    fetch: async (url, init = {}) => {
      calls.push({
        url,
        method: init.method,
        credentials: init.credentials,
        authorization: new Headers(init.headers).get('authorization'),
      })
      return json({ ok: true })
    },
  })
  client.setTokensFromResponse({ access_token: 'access' })

  await client.logout()

  assert.equal(client.getAccessToken(), null)
  assert.deepEqual(calls, [{
    url: '/api/session/logout',
    method: 'POST',
    credentials: 'include',
    authorization: null,
  }])
})

test('cookie logout keeps local state cleared when the network fails', async () => {
  const client = createApiClient({
    storageNamespace: 'logout_failure',
    storage: storage(),
    browserSession: true,
    fetch: async () => {
      throw new TypeError('offline')
    },
  })
  client.setTokensFromResponse({ access_token: 'access' })

  await assert.rejects(client.logout(), /offline/)
  assert.equal(client.getAccessToken(), null)
})

// Movie #88: after a sign-out the server could not confirm, a request's 401
// ran the auth-expiry redirect; the full reload then refreshed on the cookie
// the failed sign-out left valid and signed the user back in.
test('a 401 after sign-out does not run the auth-expiry redirect', async () => {
  let expiryCalls = 0
  const client = createApiClient({
    storageNamespace: 'logout_then_401',
    storage: storage(),
    browserSession: true,
    onAuthExpired: () => { expiryCalls += 1 },
    fetch: async (url) => {
      if (url === '/api/auth/logout') throw new TypeError('offline')
      return json({ detail: 'Not authenticated' }, { status: 401 })
    },
  })
  client.setTokensFromResponse({ access_token: 'access' })
  await assert.rejects(client.logout(), /offline/)

  await assert.rejects(client.request('/items'), error => error instanceof ApiError && error.status === 401)
  assert.equal(expiryCalls, 0)
})

test('revoke-all is bearer protected, clears locally first, and cannot be undone by an older refresh', async () => {
  const pendingRefresh = deferred()
  const calls = []
  const client = createApiClient({
    storageNamespace: 'revoke_all',
    storage: storage(),
    browserSession: true,
    fetch: async (url, init = {}) => {
      const headers = new Headers(init.headers)
      calls.push({
        url,
        credentials: init.credentials,
        authorization: headers.get('authorization'),
      })
      if (url === '/api/auth/refresh') return pendingRefresh.promise
      return json({ ok: true })
    },
  })
  client.setTokensFromResponse({ access_token: 'current-access' })

  const refresh = client.refreshTokens()
  await nextTurn()
  const revoked = client.revokeAll()

  assert.equal(client.getAccessToken(), null)
  assert.equal(client.getCredentialState(), 'absent')
  pendingRefresh.resolve(json({ access_token: 'stale-rotated-access' }))

  assert.equal(await refresh, false)
  await revoked
  assert.equal(client.getAccessToken(), null)
  assert.equal(client.hasCredentials(), false)
  assert.deepEqual(calls, [
    {
      url: '/api/auth/refresh',
      credentials: 'include',
      authorization: null,
    },
    {
      url: '/api/auth/revoke-all',
      credentials: 'include',
      authorization: 'Bearer current-access',
    },
  ])
})

test('revoke-all renews a lapsed bearer through the refresh cookie without reinstalling it', async () => {
  const calls = []
  const client = createApiClient({
    storageNamespace: 'revoke_all_lapsed',
    storage: storage(),
    browserSession: true,
    fetch: async (url, init = {}) => {
      const authorization = new Headers(init.headers).get('authorization')
      calls.push({ url, credentials: init.credentials, authorization })
      if (url === '/api/auth/refresh') return json({ access_token: 'renewed-access' })
      if (url === '/api/auth/revoke-all') {
        return authorization === 'Bearer renewed-access'
          ? json({ ok: true })
          : json({ detail: 'Browser session expired or revoked' }, { status: 401 })
      }
      return json({ ok: true })
    },
  })
  client.setTokensFromResponse({ access_token: 'lapsed-access' })

  const revoked = client.revokeAll()
  // Still signed out on this tab at once, before any answer.
  assert.equal(client.getAccessToken(), null)
  await revoked

  assert.equal(client.getAccessToken(), null)
  assert.equal(client.hasCredentials(), false)
  assert.deepEqual(calls, [
    { url: '/api/auth/revoke-all', credentials: 'include', authorization: 'Bearer lapsed-access' },
    { url: '/api/auth/refresh', credentials: 'include', authorization: null },
    { url: '/api/auth/revoke-all', credentials: 'include', authorization: 'Bearer renewed-access' },
  ])
})

test('revoke-all reports the first rejection when the bearer cannot be renewed', async () => {
  const calls = []
  const client = createApiClient({
    storageNamespace: 'revoke_all_unrenewable',
    storage: storage(),
    browserSession: true,
    fetch: async url => {
      calls.push(url)
      if (url === '/api/auth/refresh') {
        return json({ detail: 'Missing refresh cookie' }, { status: 401 })
      }
      return json({ detail: 'Browser session expired or revoked' }, { status: 401 })
    },
  })
  client.setTokensFromResponse({ access_token: 'lapsed-access' })

  await assert.rejects(
    client.revokeAll(),
    error => error instanceof ApiError
      && error.status === 401
      && error.detail === 'Browser session expired or revoked',
  )
  assert.equal(client.getAccessToken(), null)
  assert.deepEqual(calls, ['/api/auth/revoke-all', '/api/auth/refresh'])
})

test('revoke-all never renews for a session another tab has replaced', async () => {
  const sharedStorage = storage()
  const firstTabCalls = []
  const firstTab = createApiClient({
    storageNamespace: 'revoke_all_replaced',
    storage: sharedStorage,
    browserSession: { crossTab: false },
    fetch: async (url, init = {}) => {
      firstTabCalls.push({ url, authorization: new Headers(init.headers).get('authorization') })
      if (url === '/api/auth/refresh') return json({ access_token: 'second-account-access' })
      return json({ detail: 'Not authenticated' }, { status: 401 })
    },
  })
  const secondTab = createApiClient({
    storageNamespace: 'revoke_all_replaced',
    storage: sharedStorage,
    browserSession: { crossTab: false },
    fetch: async () => json({ access_token: 'second-account-login' }),
  })
  firstTab.setTokensFromResponse({ access_token: 'first-account-access' })
  const login = await secondTab.post('/auth/login', { username: 'second-account' }, {
    auth: false,
    workspace: false,
  })
  secondTab.setTokensFromResponse(login)

  // The cookie now belongs to the second account: renewing would sign that
  // account out everywhere.
  await assert.rejects(
    firstTab.revokeAll(),
    error => error instanceof ApiError && error.status === 401,
  )
  // One call, with no bearer: the second account's token is never minted.
  assert.deepEqual(firstTabCalls, [
    { url: '/api/auth/revoke-all', authorization: null },
  ])
})

test('revoke-all does not renew once another tab signs in while it is answered', async () => {
  const sharedStorage = storage()
  const firstRevoke = deferred()
  const firstTabCalls = []
  const firstTab = createApiClient({
    storageNamespace: 'revoke_all_login_race',
    storage: sharedStorage,
    browserSession: { crossTab: false },
    fetch: async url => {
      firstTabCalls.push(url)
      if (url === '/api/auth/revoke-all') return firstRevoke.promise
      return json({ access_token: 'second-account-access' })
    },
  })
  const secondTab = createApiClient({
    storageNamespace: 'revoke_all_login_race',
    storage: sharedStorage,
    browserSession: { crossTab: false },
    fetch: async () => json({ access_token: 'second-account-login' }),
  })
  firstTab.setTokensFromResponse({ access_token: 'lapsed-access' })

  const revoked = firstTab.revokeAll()
  await nextTurn()
  const login = await secondTab.post('/auth/login', { username: 'second-account' }, {
    auth: false,
    workspace: false,
  })
  secondTab.setTokensFromResponse(login)
  firstRevoke.resolve(json({ detail: 'Browser session expired or revoked' }, { status: 401 }))

  await assert.rejects(
    revoked,
    error => error instanceof ApiError && error.status === 401,
  )
  assert.deepEqual(firstTabCalls, ['/api/auth/revoke-all'])
  assert.equal(secondTab.getAccessToken(), 'second-account-login')
})

test('revoke-all drops a renewal minted after another tab signed in', async () => {
  const sharedStorage = storage()
  const pendingRefresh = deferred()
  const firstTabCalls = []
  const firstTab = createApiClient({
    storageNamespace: 'revoke_all_refresh_race',
    storage: sharedStorage,
    browserSession: { crossTab: false },
    fetch: async url => {
      firstTabCalls.push(url)
      if (url === '/api/auth/refresh') return pendingRefresh.promise
      return json({ detail: 'Browser session expired or revoked' }, { status: 401 })
    },
  })
  const secondTab = createApiClient({
    storageNamespace: 'revoke_all_refresh_race',
    storage: sharedStorage,
    browserSession: { crossTab: false },
    fetch: async () => json({ access_token: 'second-account-login' }),
  })
  firstTab.setTokensFromResponse({ access_token: 'lapsed-access' })

  const revoked = firstTab.revokeAll()
  for (let turn = 0; turn < 50 && !firstTabCalls.includes('/api/auth/refresh'); turn += 1) {
    await nextTurn()
  }
  assert.ok(firstTabCalls.includes('/api/auth/refresh'), 'the renewal never started')
  const login = await secondTab.post('/auth/login', { username: 'second-account' }, {
    auth: false,
    workspace: false,
  })
  secondTab.setTokensFromResponse(login)
  // The cookie answered for the account that signed in meanwhile.
  pendingRefresh.resolve(json({ access_token: 'second-account-access' }))

  await assert.rejects(
    revoked,
    error => error instanceof ApiError && error.status === 401,
  )
  assert.deepEqual(firstTabCalls, ['/api/auth/revoke-all', '/api/auth/refresh'])
})

test('revoke-all renews only a rejected bearer, not a failed request', async () => {
  const calls = []
  const client = createApiClient({
    storageNamespace: 'revoke_all_unavailable',
    storage: storage(),
    browserSession: true,
    fetch: async url => {
      calls.push(url)
      return json({ detail: 'Service unavailable' }, { status: 503 })
    },
  })
  client.setTokensFromResponse({ access_token: 'current-access' })

  await assert.rejects(
    client.revokeAll(),
    error => error instanceof ApiError && error.status === 503,
  )
  assert.deepEqual(calls, ['/api/auth/revoke-all'])
})

test('revoke-all is not falsely emulated by legacy token storage', async () => {
  const client = createApiClient({
    storageNamespace: 'legacy_revoke_all',
    storage: storage(),
    fetch: async () => json({ ok: true }),
  })

  await assert.rejects(
    client.revokeAll(),
    /requires browserSession mode/,
  )
})

test('cookie mode deletes an obsolete persisted marker and restores from the cookie', async () => {
  const tokenStorage = storage({
    cached_refresh_token: 'legacy-refresh',
    cached_browser_session_state: 'absent:older-client-logout',
  })
  const bodies = []
  const client = createApiClient({
    storageNamespace: 'cached',
    storage: tokenStorage,
    browserSession: true,
    fetch: async (_url, init = {}) => {
      bodies.push(init.body)
      return json({ access_token: 'cookie-access' })
    },
  })

  assert.equal(client.getCredentialState(), 'unknown')
  assert.equal(client.hasCredentials(), true)
  assert.equal(tokenStorage.values.has('cached_browser_session_state'), false)
  assert.equal(tokenStorage.values.has('cached_refresh_token'), false)
  assert.equal(await client.refreshTokens(), true)
  assert.deepEqual(bodies, [undefined])
  assert.equal(client.getAccessToken(), 'cookie-access')
  assertNoBrowserSessionWrites(tokenStorage)
})

test('an in-memory logout tombstone blocks other clients in the same realm', async () => {
  for (const logoutSucceeds of [true, false]) {
    const sharedStorage = storage()
    const calls = []
    const firstClient = createApiClient({
      storageNamespace: `reload_logout_${logoutSucceeds}`,
      storage: sharedStorage,
      browserSession: true,
      fetch: async (url) => {
        calls.push(url)
        if (!logoutSucceeds) throw new TypeError('network unavailable')
        return json({ ok: true })
      },
    })
    firstClient.setTokensFromResponse({ access_token: 'memory-access' })

    if (logoutSucceeds) {
      await firstClient.logout()
    } else {
      await assert.rejects(firstClient.logout(), /network unavailable/)
    }

    const reloadedClient = createApiClient({
      storageNamespace: `reload_logout_${logoutSucceeds}`,
      storage: sharedStorage,
      browserSession: true,
      fetch: async (url) => {
        calls.push(url)
        return json({ access_token: 'should-not-bootstrap' })
      },
    })

    assert.equal(reloadedClient.getCredentialState(), 'absent')
    assert.equal(reloadedClient.hasCredentials(), false)
    assert.equal(await reloadedClient.refreshTokens(), false)
    assert.equal(reloadedClient.getAccessToken(), null)
    assert.deepEqual(calls, ['/api/auth/logout'])
    assertNoBrowserSessionWrites(sharedStorage)
  }
})

test('an in-memory logout tombstone is shared even when Web Locks are disabled', async () => {
  const sharedStorage = storage()
  const firstClient = createApiClient({
    storageNamespace: 'no_locks',
    storage: sharedStorage,
    browserSession: { crossTab: false },
    fetch: async () => {
      throw new TypeError('offline')
    },
  })
  firstClient.setTokensFromResponse({ access_token: 'access' })
  await assert.rejects(firstClient.logout(), /offline/)

  const reloadedClient = createApiClient({
    storageNamespace: 'no_locks',
    storage: sharedStorage,
    browserSession: { crossTab: false },
    fetch: async () => json({ access_token: 'must-not-return' }),
  })

  assert.equal(reloadedClient.getCredentialState(), 'absent')
  assert.equal(reloadedClient.hasCredentials(), false)
  assert.equal(await reloadedClient.refreshTokens(), false)
  assertNoBrowserSessionWrites(sharedStorage)
})

test('BroadcastChannel invalidates an open tab without persisting auth state', () => {
  const previousWindow = Object.getOwnPropertyDescriptor(globalThis, 'window')
  const previousBroadcastChannel = Object.getOwnPropertyDescriptor(
    globalThis,
    'BroadcastChannel',
  )
  const channels = []

  class FakeBroadcastChannel {
    listeners = []
    messages = []

    constructor(name) {
      this.name = name
      channels.push(this)
    }

    addEventListener(type, listener) {
      if (type === 'message') this.listeners.push(listener)
    }

    postMessage(message) {
      this.messages.push(message)
    }
  }

  Object.defineProperty(globalThis, 'window', {
    configurable: true,
    value: {},
  })
  Object.defineProperty(globalThis, 'BroadcastChannel', {
    configurable: true,
    value: FakeBroadcastChannel,
  })

  try {
    const tokenStorage = storage()
    const client = createApiClient({
      storageNamespace: 'broadcast_logout',
      storage: tokenStorage,
      browserSession: true,
      fetch: async () => json({ access_token: 'unused' }),
    })

    client.setTokensFromResponse({ access_token: 'memory-access' })
    assert.equal(channels.length, 1)
    assert.match(channels[0].messages.at(-1), /^present:/)

    for (const listener of channels[0].listeners) {
      listener({ data: 'absent:remote-logout' })
    }

    assert.equal(client.getAccessToken(), null)
    assert.equal(client.getCredentialState(), 'absent')
    assert.equal(tokenStorage.values.size, 0)
    assertNoBrowserSessionWrites(tokenStorage)
  } finally {
    if (previousWindow) {
      Object.defineProperty(globalThis, 'window', previousWindow)
    } else {
      delete globalThis.window
    }
    if (previousBroadcastChannel) {
      Object.defineProperty(
        globalThis,
        'BroadcastChannel',
        previousBroadcastChannel,
      )
    } else {
      delete globalThis.BroadcastChannel
    }
  }
})

test('refresh 403 propagates without clearing credentials while 401 marks them absent', async () => {
  const forbiddenBodies = []
  const forbidden = createApiClient({
    storageNamespace: 'forbidden',
    storage: storage(),
    browserSession: true,
    fetch: async (_url, init = {}) => {
      forbiddenBodies.push(init.body)
      return json({ detail: 'Origin not allowed' }, { status: 403 })
    },
  })

  await assert.rejects(
    forbidden.refreshTokens(),
    error => error instanceof ApiError && error.status === 403,
  )
  assert.equal(forbidden.getCredentialState(), 'unknown')
  assert.equal(forbidden.hasCredentials(), true)
  await assert.rejects(
    forbidden.refreshTokens(),
    error => error instanceof ApiError && error.status === 403,
  )
  assert.deepEqual(forbiddenBodies, [undefined, undefined])

  const offline = createApiClient({
    storageNamespace: 'offline',
    storage: storage(),
    browserSession: true,
    fetch: async () => {
      throw new TypeError('network unavailable')
    },
  })

  await assert.rejects(offline.refreshTokens(), /network unavailable/)
  assert.equal(offline.getCredentialState(), 'unknown')
  assert.equal(offline.hasCredentials(), true)

  const rejected = createApiClient({
    storageNamespace: 'rejected',
    storage: storage(),
    browserSession: true,
    fetch: async () => json({ detail: 'Expired' }, { status: 401 }),
  })

  assert.equal(await rejected.refreshTokens(), false)
  assert.equal(rejected.getCredentialState(), 'absent')
  assert.equal(rejected.hasCredentials(), false)
})

test('concurrent browser logins are serialized and only the latest request can install access', async () => {
  const pending = []
  const calls = []
  const client = createApiClient({
    storageNamespace: 'login_order',
    storage: storage(),
    browserSession: true,
    fetch: async (url, init = {}) => {
      const response = deferred()
      calls.push({ url, body: JSON.parse(init.body) })
      pending.push(response)
      return response.promise
    },
  })

  const first = client.post('/auth/login', { username: 'first' }, {
    auth: false,
    workspace: false,
  })
  await nextTurn()
  const second = client.post('/auth/login', { username: 'second' }, {
    auth: false,
    workspace: false,
  })
  await nextTurn()
  assert.deepEqual(calls, [{
    url: '/api/auth/login',
    body: { username: 'first' },
  }])

  pending[0].resolve(json({ access_token: 'first-access' }))
  await assert.rejects(first, error => error?.name === 'AbortError')
  await nextTurn()
  assert.deepEqual(calls.map(call => call.body.username), ['first', 'second'])

  pending[1].resolve(json({ access_token: 'second-access' }))
  const latestPayload = await second
  client.setTokensFromResponse(latestPayload)
  assert.equal(client.getAccessToken(), 'second-access')
  assert.equal(client.getCredentialState(), 'present')
})

test('registration uses the same serialized cookie-mutation queue as login', async () => {
  const registrationResponse = deferred()
  const calls = []
  const client = createApiClient({
    storageNamespace: 'register_order',
    storage: storage(),
    browserSession: true,
    fetch: async (url) => {
      calls.push(url)
      return url === '/api/auth/register'
        ? registrationResponse.promise
        : json({ access_token: 'login-access' })
    },
  })

  const registration = client.post('/auth/register', { username: 'first' }, {
    auth: false,
    workspace: false,
  })
  await nextTurn()
  const login = client.post('/auth/login', { username: 'latest' }, {
    auth: false,
    workspace: false,
  })
  await nextTurn()
  assert.deepEqual(calls, ['/api/auth/register'])

  registrationResponse.resolve(json({ access_token: 'registration-access' }))
  await assert.rejects(registration, error => error?.name === 'AbortError')
  const payload = await login
  client.setTokensFromResponse(payload)

  assert.deepEqual(calls, ['/api/auth/register', '/api/auth/login'])
  assert.equal(client.getAccessToken(), 'login-access')
})

test('an older completed login payload cannot replace a newer account', async () => {
  let login = 0
  const client = createApiClient({
    storageNamespace: 'completed_login_order',
    storage: storage(),
    browserSession: true,
    fetch: async () => {
      login += 1
      return json({ access_token: `account-${login}` })
    },
  })

  const olderPayload = await client.post('/auth/login', { username: 'older' }, {
    auth: false,
    workspace: false,
  })
  const newerPayload = await client.post('/auth/login', { username: 'newer' }, {
    auth: false,
    workspace: false,
  })
  client.setTokensFromResponse(newerPayload)

  assert.throws(
    () => client.setTokensFromResponse(olderPayload),
    error => error?.name === 'AbortError',
  )
  assert.equal(client.getAccessToken(), 'account-2')
})

test('logout runs after queued cookie mutations and blocks stale refresh resurrection', async () => {
  const refreshResponse = deferred()
  const calls = []
  const client = createApiClient({
    storageNamespace: 'logout_race',
    storage: storage(),
    browserSession: true,
    fetch: async (url) => {
      calls.push(url)
      if (url === '/api/auth/refresh') return refreshResponse.promise
      return json({ ok: true })
    },
  })
  client.setTokensFromResponse({ access_token: 'current-access' })

  const refresh = client.refreshTokens()
  await nextTurn()
  const logout = client.logout()
  assert.equal(client.getCredentialState(), 'absent')
  assert.equal(client.getAccessToken(), null)
  assert.deepEqual(calls, ['/api/auth/refresh'])
  assert.equal(await client.refreshTokens(), false)

  refreshResponse.resolve(json({ access_token: 'stale-refreshed-access' }))
  assert.equal(await refresh, false)
  await logout
  assert.deepEqual(calls, ['/api/auth/refresh', '/api/auth/logout'])
  assert.equal(client.getAccessToken(), null)
  assert.equal(client.getCredentialState(), 'absent')
})

test('a login requested during refresh wins and the stale refresh cannot restore the old account', async () => {
  const refreshResponse = deferred()
  const calls = []
  const client = createApiClient({
    storageNamespace: 'refresh_login_race',
    storage: storage(),
    browserSession: true,
    fetch: async (url) => {
      calls.push(url)
      if (url === '/api/auth/refresh') return refreshResponse.promise
      return json({ access_token: 'new-account-access' })
    },
  })
  client.setTokensFromResponse({ access_token: 'old-account-access' })

  const refresh = client.refreshTokens()
  await nextTurn()
  const login = client.post('/auth/login', { username: 'new-account' }, {
    auth: false,
    workspace: false,
  })

  assert.deepEqual(calls, ['/api/auth/refresh'])
  assert.equal(client.getAccessToken(), null)
  refreshResponse.resolve(json({ access_token: 'stale-old-account-access' }))
  assert.equal(await refresh, false)

  const payload = await login
  client.setTokensFromResponse(payload)

  assert.deepEqual(calls, ['/api/auth/refresh', '/api/auth/login'])
  assert.equal(client.getAccessToken(), 'new-account-access')
  assert.equal(client.getCredentialState(), 'present')
})

test('a later cross-tab logout cancels an authentication request queued behind refresh', async () => {
  const navigatorObject = globalThis.navigator ?? {}
  const previousNavigator = Object.getOwnPropertyDescriptor(globalThis, 'navigator')
  const previousLocks = Object.getOwnPropertyDescriptor(navigatorObject, 'locks')
  const lockTails = new Map()
  Object.defineProperty(navigatorObject, 'locks', {
    configurable: true,
    value: {
      request(name, callback) {
        const previous = lockTails.get(name) ?? Promise.resolve()
        const result = previous.then(callback, callback)
        lockTails.set(name, result.then(() => undefined, () => undefined))
        return result
      },
    },
  })
  if (!globalThis.navigator) {
    Object.defineProperty(globalThis, 'navigator', {
      configurable: true,
      value: navigatorObject,
    })
  }

  const refreshResponse = deferred()
  const sharedStorage = storage()
  const calls = []
  const fetch = async (url) => {
    calls.push(url)
    if (url === '/api/auth/refresh') return refreshResponse.promise
    if (url === '/api/auth/login') {
      return json({ access_token: 'resurrected-access' })
    }
    return json({ ok: true })
  }

  try {
    const firstTab = createApiClient({
      storageNamespace: 'queued_login_logout',
      storage: sharedStorage,
      browserSession: true,
      fetch,
    })
    firstTab.setTokensFromResponse({ access_token: 'old-access' })
    const secondTab = createApiClient({
      storageNamespace: 'queued_login_logout',
      storage: sharedStorage,
      browserSession: true,
      fetch,
    })

    const refresh = firstTab.refreshTokens()
    await nextTurn()
    const login = firstTab.post('/auth/login', { username: 'new-account' }, {
      auth: false,
      workspace: false,
    })
    const logout = secondTab.logout()

    refreshResponse.resolve(json({ access_token: 'stale-refreshed-access' }))
    assert.equal(await refresh, false)
    await logout
    await assert.rejects(login, error => error?.name === 'AbortError')

    assert.deepEqual(calls, ['/api/auth/refresh', '/api/auth/logout'])
    assert.equal(firstTab.getAccessToken(), null)
    assert.equal(firstTab.getCredentialState(), 'absent')
    assert.equal(sharedStorage.values.has('queued_login_logout_browser_session_state'), false)
    assertNoBrowserSessionWrites(sharedStorage)
  } finally {
    if (previousLocks) {
      Object.defineProperty(navigatorObject, 'locks', previousLocks)
    } else {
      delete navigatorObject.locks
    }
    if (!previousNavigator) {
      delete globalThis.navigator
    } else if (globalThis.navigator !== navigatorObject) {
      Object.defineProperty(globalThis, 'navigator', previousNavigator)
    }
  }
})

test('Web Locks serialize refresh rotation across independent browser tabs', async () => {
  const navigatorObject = globalThis.navigator ?? {}
  const previousNavigator = Object.getOwnPropertyDescriptor(globalThis, 'navigator')
  const previousLocks = Object.getOwnPropertyDescriptor(navigatorObject, 'locks')
  const lockTails = new Map()
  Object.defineProperty(navigatorObject, 'locks', {
    configurable: true,
    value: {
      request(name, callback) {
        const previous = lockTails.get(name) ?? Promise.resolve()
        const result = previous.then(callback, callback)
        lockTails.set(name, result.then(() => undefined, () => undefined))
        return result
      },
    },
  })
  if (!globalThis.navigator) {
    Object.defineProperty(globalThis, 'navigator', {
      configurable: true,
      value: navigatorObject,
    })
  }

  let activeRefreshes = 0
  let maxActiveRefreshes = 0
  let rotation = 0
  const fetch = async (url, init = {}) => {
    assert.equal(url, 'https://health.example/api/auth/refresh')
    assert.equal(init.credentials, 'include')
    activeRefreshes += 1
    maxActiveRefreshes = Math.max(maxActiveRefreshes, activeRefreshes)
    await new Promise(resolve => setTimeout(resolve, 10))
    activeRefreshes -= 1
    rotation += 1
    return json({ access_token: `access-${rotation}` })
  }

  try {
    const sharedStorage = storage()
    const firstTab = createApiClient({
      baseUrl: 'https://health.example/api',
      storageNamespace: 'cross_tab',
      storage: sharedStorage,
      browserSession: true,
      fetch,
    })
    const secondTab = createApiClient({
      baseUrl: 'https://health.example/api',
      storageNamespace: 'cross_tab',
      storage: sharedStorage,
      browserSession: true,
      fetch,
    })

    const refreshResults = await Promise.all([
      firstTab.refreshTokens(),
      secondTab.refreshTokens(),
    ])
    assert.deepEqual(refreshResults, [true, true])
    assert.equal(maxActiveRefreshes, 1)
    assert.equal(rotation, 2)
    assert.equal(firstTab.getCredentialState(), 'present')
    assert.equal(secondTab.getCredentialState(), 'present')
  } finally {
    if (previousLocks) {
      Object.defineProperty(navigatorObject, 'locks', previousLocks)
    } else {
      delete navigatorObject.locks
    }
    if (!previousNavigator) {
      delete globalThis.navigator
    } else if (globalThis.navigator !== navigatorObject) {
      Object.defineProperty(globalThis, 'navigator', previousNavigator)
    }
  }
})

test('cross-tab logout invalidates an existing bearer and every deferred auth payload', async () => {
  const navigatorObject = globalThis.navigator ?? {}
  const previousNavigator = Object.getOwnPropertyDescriptor(globalThis, 'navigator')
  const previousLocks = Object.getOwnPropertyDescriptor(navigatorObject, 'locks')
  const lockTails = new Map()
  Object.defineProperty(navigatorObject, 'locks', {
    configurable: true,
    value: {
      request(name, callback) {
        const previous = lockTails.get(name) ?? Promise.resolve()
        const result = previous.then(callback, callback)
        lockTails.set(name, result.then(() => undefined, () => undefined))
        return result
      },
    },
  })
  if (!globalThis.navigator) {
    Object.defineProperty(globalThis, 'navigator', {
      configurable: true,
      value: navigatorObject,
    })
  }

  const sharedStorage = storage()
  const calls = []
  let login = 0
  const fetch = async (url, init = {}) => {
    calls.push({
      url,
      authorization: new Headers(init.headers).get('authorization'),
    })
    if (url === '/api/auth/login') {
      login += 1
      return json({ access_token: `account-${login}` })
    }
    if (url === '/api/auth/refresh') {
      return json({ access_token: 'remote-account-refreshed' })
    }
    return json({ ok: true })
  }

  try {
    const firstTab = createApiClient({
      storageNamespace: 'cross_tab_logout',
      storage: sharedStorage,
      browserSession: true,
      fetch,
    })
    const secondTab = createApiClient({
      storageNamespace: 'cross_tab_logout',
      storage: sharedStorage,
      browserSession: true,
      fetch,
    })
    const thirdTab = createApiClient({
      storageNamespace: 'cross_tab_logout',
      storage: sharedStorage,
      browserSession: true,
      fetch,
    })

    const loginPayload = await firstTab.post('/auth/login', {
      username: 'account',
    }, {
      auth: false,
      workspace: false,
    })
    firstTab.setTokensFromResponse(loginPayload)
    assert.equal(firstTab.getAccessToken(), 'account-1')

    await secondTab.logout()

    assert.equal(firstTab.getAccessToken(), null)
    assert.equal(firstTab.getCredentialState(), 'absent')
    assert.throws(
      () => firstTab.setTokensFromResponse(loginPayload),
      error => error?.name === 'AbortError',
    )

    const remoteLoginPayload = await thirdTab.post('/auth/login', {
      username: 'remote-account',
    }, {
      auth: false,
      workspace: false,
    })
    thirdTab.setTokensFromResponse(remoteLoginPayload)

    // The common `await client.logout(); session.clear()` integration must not
    // tombstone the newer cross-tab login a second time.
    secondTab.clearTokens()
    assert.equal(sharedStorage.values.has('cross_tab_logout_browser_session_state'), false)
    assertNoBrowserSessionWrites(sharedStorage)
    assert.equal(await firstTab.refreshTokens(), true)
    assert.equal(firstTab.getAccessToken(), 'remote-account-refreshed')
    assert.equal(firstTab.getCredentialState(), 'present')

    await firstTab.get('/records', { refresh: false })
    assert.equal(
      calls.at(-1).authorization,
      'Bearer remote-account-refreshed',
    )
    assert.deepEqual(calls.map(call => call.url), [
      '/api/auth/login',
      '/api/auth/logout',
      '/api/auth/login',
      '/api/auth/refresh',
      '/api/records',
    ])
  } finally {
    if (previousLocks) {
      Object.defineProperty(navigatorObject, 'locks', previousLocks)
    } else {
      delete navigatorObject.locks
    }
    if (!previousNavigator) {
      delete globalThis.navigator
    } else if (globalThis.navigator !== navigatorObject) {
      Object.defineProperty(globalThis, 'navigator', previousNavigator)
    }
  }
})

test('a deferred authentication payload cannot reinstall access after logout', async () => {
  const calls = []
  const client = createApiClient({
    storageNamespace: 'deferred_login',
    storage: storage(),
    browserSession: true,
    fetch: async (url) => {
      calls.push(url)
      return url === '/api/auth/login'
        ? json({ access_token: 'late-access' })
        : json({ ok: true })
    },
  })

  const payload = await client.post('/auth/login', { username: 'user' }, {
    auth: false,
    workspace: false,
  })
  await client.logout()

  assert.throws(
    () => client.setTokensFromResponse(payload),
    error => error?.name === 'AbortError',
  )
  assert.equal(client.getAccessToken(), null)
  assert.deepEqual(calls, ['/api/auth/login', '/api/auth/logout'])
})

test('an explicit login after logout reopens the terminal browser session safely', async () => {
  const calls = []
  const client = createApiClient({
    storageNamespace: 'reauthenticate',
    storage: storage(),
    browserSession: true,
    fetch: async (url) => {
      calls.push(url)
      return url === '/api/auth/logout'
        ? json({ ok: true })
        : json({ access_token: 'new-access' })
    },
  })

  await client.logout()
  const payload = await client.post('/auth/login', { username: 'new' }, {
    auth: false,
    workspace: false,
  })
  client.setTokensFromResponse(payload)

  assert.deepEqual(calls, ['/api/auth/logout', '/api/auth/login'])
  assert.equal(client.getAccessToken(), 'new-access')
  assert.equal(client.getCredentialState(), 'present')
})

test('legacy mode still requires and persists a complete token pair', async () => {
  const tokenStorage = storage()
  const calls = []
  const client = createApiClient({
    storageNamespace: 'legacy',
    storage: tokenStorage,
    fetch: async (url, init = {}) => {
      calls.push({ url, credentials: init.credentials })
      return json({ ok: true })
    },
  })

  assert.equal(client.hasCredentials(), false)
  assert.throws(
    () => client.setTokensFromResponse({ access_token: 'access' }),
    /access_token and refresh_token/,
  )
  assert.throws(() => client.setTokens('access'), /refreshToken is required/)

  client.setTokensFromResponse({
    access_token: 'access',
    refresh_token: 'refresh',
  })
  assert.equal(client.hasCredentials(), true)
  assert.equal(tokenStorage.values.get('legacy_access_token'), 'access')
  assert.equal(tokenStorage.values.get('legacy_refresh_token'), 'refresh')

  await client.get('/records')
  assert.deepEqual(calls, [{ url: '/api/records', credentials: undefined }])

  await client.logout()
  assert.equal(calls.length, 1)
  assert.equal(client.hasCredentials(), false)
})

test('cookie mode rejects disabled refresh support', () => {
  assert.throws(
    () => createApiClient({
      storageNamespace: 'invalid_cookie',
      storage: storage(),
      browserSession: true,
      refresh: false,
      fetch: async () => json({ ok: true }),
    }),
    /requires refresh support/,
  )
})

test('cookie mode rejects browser-session endpoints outside the configured API origin', () => {
  const cases = [
    {
      browserSession: true,
      refresh: { path: 'https://attacker.example/auth/refresh' },
    },
    {
      browserSession: { logoutPath: 'https://attacker.example/auth/logout' },
    },
    {
      browserSession: { revokeAllPath: 'https://attacker.example/auth/revoke-all' },
    },
  ]

  for (const [index, configuredPaths] of cases.entries()) {
    const tokenStorage = storage({
      [`off_origin_${index}_refresh_token`]: 'legacy-refresh-secret',
    })
    let fetchCalls = 0
    assert.throws(
      () => createApiClient({
        baseUrl: 'https://api.example.test/api',
        storageNamespace: `off_origin_${index}`,
        storage: tokenStorage,
        ...configuredPaths,
        fetch: async () => {
          fetchCalls += 1
          return json({ access_token: 'must-not-run' })
        },
      }),
      /must target the configured API origin/,
    )
    assert.equal(fetchCalls, 0)
    assert.equal(
      tokenStorage.values.get(`off_origin_${index}_refresh_token`),
      'legacy-refresh-secret',
    )
  }
})

test('cookie mutations cannot send credentials outside the configured API origin', async () => {
  const cases = [
    {
      browserSession: true,
      path: 'https://attacker.example/auth/login',
    },
    {
      browserSession: true,
      path: 'https://attacker.example/auth/refresh',
    },
    {
      browserSession: true,
      path: 'https://attacker.example/auth/logout',
    },
    {
      browserSession: {
        authenticationPaths: [/^\/session\/sign-in$/],
      },
      path: 'https://attacker.example/session/sign-in',
    },
  ]

  for (const [index, { browserSession, path }] of cases.entries()) {
    let fetchCalls = 0
    const client = createApiClient({
      baseUrl: 'https://api.example.test/api',
      storageNamespace: `off_origin_mutation_${index}`,
      storage: storage(),
      browserSession,
      fetch: async () => {
        fetchCalls += 1
        return json({ access_token: 'must-not-run' })
      },
    })
    client.setTokensFromResponse({ access_token: 'existing-access' })

    await assert.rejects(
      client.post(path, { password: 'must-not-leave' }, {
        auth: false,
        workspace: false,
      }),
      /Browser-session mutation must target the configured API origin/,
    )
    assert.equal(fetchCalls, 0)
    assert.equal(client.getAccessToken(), 'existing-access')
    assert.equal(client.getCredentialState(), 'present')
  }
})

test('cookie mode supports an explicitly configured trusted cross-origin API', async () => {
  const descriptor = Object.getOwnPropertyDescriptor(globalThis, 'location')
  Object.defineProperty(globalThis, 'location', {
    configurable: true,
    value: { href: 'https://money.example.test/app' },
  })
  const calls = []
  try {
    const client = createApiClient({
      baseUrl: 'https://api.example.test/api',
      storageNamespace: 'cross_origin_cookie',
      storage: storage(),
      browserSession: {
        logoutPath: 'https://api.example.test/api/auth/logout',
        revokeAllPath: 'https://api.example.test/api/auth/revoke-all',
      },
      refresh: {
        path: 'https://api.example.test/api/auth/refresh',
      },
      fetch: async (url, init = {}) => {
        calls.push({ url, credentials: init.credentials })
        return json({ access_token: 'cross-origin-access' })
      },
    })

    assert.equal(await client.refreshTokens(), true)
    assert.equal(client.getAccessToken(), 'cross-origin-access')
    assert.deepEqual(calls, [{
      url: 'https://api.example.test/api/auth/refresh',
      credentials: 'include',
    }])
  } finally {
    if (descriptor) {
      Object.defineProperty(globalThis, 'location', descriptor)
    } else {
      delete globalThis.location
    }
  }
})

test('logout answers the single sign-on provider\'s sign-out page when the server names one', async () => {
  const page = 'https://idp.test/application/o/app/end-session/?client_id=app&post_logout_redirect_uri=https%3A%2F%2Fapp.test%2Flogin'
  const answers = [
    [{ ok: true, provider_logout_url: page }, page],
    [{ ok: true }, null],
    // Only an absolute http(s) URL is a page to leave for.
    [{ ok: true, provider_logout_url: 'javascript:alert(1)' }, null],
    [{ ok: true, provider_logout_url: '/end-session' }, null],
    [{ ok: true, provider_logout_url: 7 }, null],
  ]
  for (const [index, [body, expected]] of answers.entries()) {
    const client = createApiClient({
      storageNamespace: `provider_logout_${index}`,
      storage: storage(),
      browserSession: true,
      fetch: async () => json(body),
    })
    client.setTokensFromResponse({ access_token: 'memory-access' })
    assert.deepEqual(await client.logout(), { providerLogoutUrl: expected })
  }
  const tokenClient = createApiClient({ storageNamespace: 'provider_logout_tokens', storage: storage(), fetch: async () => json({}) })
  assert.deepEqual(await tokenClient.logout(), { providerLogoutUrl: null })
})
