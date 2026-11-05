import assert from './support/assert.mjs'
import test from 'node:test'

import { ApiError, createApiClient, createWorkspaceStore, withQuery } from '../dist/api.js'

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

test('withQuery preserves existing values and hashes while encoding arrays', () => {
  const result = withQuery('/items?keep=yes#results', {
    tag: ['one', 'two'],
    count: 0,
    active: false,
    empty: '',
    missing: null,
    at: new Date('2026-07-16T12:30:00Z'),
  })
  assert.equal(
    result,
    '/items?keep=yes&tag=one&tag=two&count=0&active=false&at=2026-07-16T12%3A30%3A00.000Z#results',
  )
})

const personalWorkspace = {
  id: '01900000-0000-7000-8000-000000000001',
  name: 'Personal',
  kind: 'personal',
  role: 'owner',
}

const sharedWorkspace = {
  id: '01900000-0000-7000-8000-000000000002',
  name: 'Shared',
  kind: 'shared',
  role: 'editor',
}

test('workspace store keeps a valid tab-local selection ahead of the default', () => {
  const tabStorage = storage()
  const first = createWorkspaceStore({ storageNamespace: 'healthinator', storage: tabStorage })
  const bootstrap = {
    workspaces: [personalWorkspace, sharedWorkspace],
    default_workspace_id: personalWorkspace.id,
  }

  assert.equal(first.sync(bootstrap), personalWorkspace.id)
  assert.equal(first.setActiveWorkspace(sharedWorkspace.id), sharedWorkspace.id)
  assert.equal(tabStorage.values.get('healthinator_active_workspace_id'), sharedWorkspace.id)

  const reloaded = createWorkspaceStore({ storageNamespace: 'healthinator', storage: tabStorage })
  assert.equal(reloaded.sync(bootstrap), sharedWorkspace.id)
  assert.deepEqual(reloaded.workspaces, bootstrap.workspaces)

  const otherTab = createWorkspaceStore({ storageNamespace: 'healthinator', storage: storage() })
  assert.equal(otherTab.sync(bootstrap), personalWorkspace.id)
})

test('workspace store removes stale selections and uses the sole membership fallback', () => {
  const tabStorage = storage({ app_active_workspace_id: 'removed-workspace' })
  const store = createWorkspaceStore({ storageNamespace: 'app', storage: tabStorage })

  assert.equal(store.sync({ workspaces: [personalWorkspace], default_workspace_id: null }), personalWorkspace.id)
  assert.equal(tabStorage.values.get('app_active_workspace_id'), personalWorkspace.id)
  assert.throws(() => store.setActiveWorkspace(sharedWorkspace.id), /current workspace list/)

  assert.equal(store.sync({ workspaces: [personalWorkspace, sharedWorkspace], default_workspace_id: 'invalid' }), personalWorkspace.id)
  store.setActiveWorkspace(null)
  assert.equal(store.activeWorkspaceId, null)
  assert.equal(tabStorage.values.has('app_active_workspace_id'), false)

  store.clear()
  assert.deepEqual(store.workspaces, [])
  assert.equal(store.defaultWorkspaceId, null)

  const ambiguousStorage = storage({ app_active_workspace_id: 'removed-workspace' })
  const ambiguous = createWorkspaceStore({ storageNamespace: 'app', storage: ambiguousStorage })
  assert.equal(ambiguous.sync({
    workspaces: [personalWorkspace, sharedWorkspace],
    default_workspace_id: 'invalid',
  }), null)
  assert.equal(ambiguousStorage.values.has('app_active_workspace_id'), false)
})

test('request handles JSON, FormData, text, blob, and empty responses', async () => {
  const calls = []
  const client = createApiClient({
    baseUrl: '/api',
    storageNamespace: 'test',
    storage: storage(),
    defaultHeaders: { 'Content-Type': 'application/json', 'X-App': 'tests' },
    fetch: async (url, init = {}) => {
      calls.push({ url, init })
      if (url === '/api/json') return json({ ok: true })
      if (url === '/api/form') return json({ uploaded: true })
      if (url === '/api/text') return new Response('ready', { headers: { 'Content-Type': 'text/plain' } })
      if (url === '/api/blob') return new Response(new Blob(['binary']), { headers: { 'Content-Type': 'application/octet-stream' } })
      if (url === '/api/empty') return new Response(null, { status: 204 })
      throw new Error(`Unexpected URL ${url}`)
    },
  })

  assert.deepEqual(await client.post('/json', { value: 3 }, { auth: false }), { ok: true })
  const jsonCall = calls.at(-1)
  assert.equal(new Headers(jsonCall.init.headers).get('content-type'), 'application/json')
  assert.equal(jsonCall.init.body, JSON.stringify({ value: 3 }))

  const form = new FormData()
  form.set('file', new Blob(['report']), 'report.txt')
  assert.deepEqual(await client.request('/form', { method: 'POST', body: form, auth: false }), { uploaded: true })
  const formCall = calls.at(-1)
  assert.equal(new Headers(formCall.init.headers).has('content-type'), false)
  assert.equal(formCall.init.body, form)

  assert.equal(await client.get('/text', { auth: false }), 'ready')
  const blob = await client.get('/blob', { auth: false, responseType: 'blob' })
  assert.ok(blob instanceof Blob)
  assert.equal(await blob.text(), 'binary')
  assert.equal(await client.delete('/empty', { auth: false }), undefined)
})

test('absolute cross-origin requests cannot inherit auth or workspace context', async () => {
  const tokenStorage = storage({
    origin_access_token: 'access',
    origin_refresh_token: 'refresh',
  })
  const calls = []
  const client = createApiClient({
    baseUrl: 'https://api.example/v1',
    storageNamespace: 'origin',
    storage: tokenStorage,
    workspace: { getActiveWorkspaceId: () => 'workspace-1' },
    fetch: async (url, init = {}) => {
      calls.push({
        url,
        authorization: new Headers(init.headers).get('authorization'),
        workspace: new Headers(init.headers).get('x-workspace-id'),
      })
      return json({ ok: true })
    },
  })

  await assert.rejects(
    client.get('https://external.example/collect'),
    /Cross-origin requests require auth: false and workspace: false/,
  )
  assert.equal(calls.length, 0)

  assert.deepEqual(
    await client.get('https://external.example/public', {
      auth: false,
      workspace: false,
    }),
    { ok: true },
  )
  assert.deepEqual(calls[0], {
    url: 'https://external.example/public',
    authorization: null,
    workspace: null,
  })

  assert.deepEqual(
    await client.get('https://api.example/v1/private'),
    { ok: true },
  )
  assert.deepEqual(calls[1], {
    url: 'https://api.example/v1/private',
    authorization: 'Bearer access',
    workspace: 'workspace-1',
  })
})

test('ApiError extracts FastAPI validation details', async () => {
  const client = createApiClient({
    storageNamespace: 'validation',
    storage: storage(),
    fetch: async () => json({ detail: [{ msg: 'Field required' }, { msg: 'Invalid value' }] }, { status: 422 }),
  })

  await assert.rejects(
    client.post('/records', {}),
    (error) => {
      assert.ok(error instanceof ApiError)
      assert.equal(error.status, 422)
      assert.equal(error.detail, 'Field required · Invalid value')
      assert.equal(error.method, 'POST')
      return true
    },
  )
})

test('concurrent 401 responses share one refresh and rotate both tokens', async () => {
  const tokenStorage = storage({
    app_access_token: 'old-access',
    app_refresh_token: 'old-refresh',
  })
  let resourceCalls = 0
  let refreshCalls = 0
  const client = createApiClient({
    storageNamespace: 'app',
    storage: tokenStorage,
    fetch: async (url, init = {}) => {
      if (url === '/api/auth/refresh') {
        refreshCalls += 1
        assert.deepEqual(JSON.parse(init.body), { refresh_token: 'old-refresh' })
        await new Promise((resolve) => setTimeout(resolve, 10))
        return json({ access_token: 'new-access', refresh_token: 'new-refresh' })
      }
      if (url === '/api/resource') {
        resourceCalls += 1
        const authorization = new Headers(init.headers).get('authorization')
        return authorization === 'Bearer new-access'
          ? json({ authorization })
          : json({ detail: 'Expired' }, { status: 401 })
      }
      throw new Error(`Unexpected URL ${url}`)
    },
  })

  const [first, second] = await Promise.all([client.get('/resource'), client.get('/resource')])
  assert.deepEqual(first, { authorization: 'Bearer new-access' })
  assert.deepEqual(second, first)
  assert.equal(refreshCalls, 1)
  assert.equal(resourceCalls, 4)
  assert.equal(client.getAccessToken(), 'new-access')
  assert.equal(client.getRefreshToken(), 'new-refresh')
})

test('clearing tokens invalidates a pending refresh without resurrecting the session', async () => {
  const tokenStorage = storage({
    logout_access_token: 'old-access',
    logout_refresh_token: 'old-refresh',
  })
  let resolveRefresh
  const refreshResponse = new Promise(resolve => { resolveRefresh = resolve })
  const client = createApiClient({
    storageNamespace: 'logout',
    storage: tokenStorage,
    fetch: async (url) => {
      assert.equal(url, '/api/auth/refresh')
      return refreshResponse
    },
  })

  const pendingRefresh = client.refreshTokens()
  client.clearTokens()
  resolveRefresh(json({ access_token: 'stale-access', refresh_token: 'stale-refresh' }))

  assert.equal(await pendingRefresh, false)
  assert.equal(client.getAccessToken(), null)
  assert.equal(client.getRefreshToken(), null)
})

test('setting a new session detaches a stale refresh and preserves the replacement tokens', async () => {
  const tokenStorage = storage({
    switch_access_token: 'old-access',
    switch_refresh_token: 'old-refresh',
  })
  const pendingResponses = []
  const client = createApiClient({
    storageNamespace: 'switch',
    storage: tokenStorage,
    fetch: async (url, init = {}) => {
      assert.equal(url, '/api/auth/refresh')
      const refreshToken = JSON.parse(init.body).refresh_token
      return await new Promise(resolve => pendingResponses.push({ refreshToken, resolve }))
    },
  })

  const staleRefresh = client.refreshTokens()
  assert.equal(pendingResponses[0].refreshToken, 'old-refresh')

  client.setTokens('replacement-access', 'replacement-refresh')
  const replacementRefresh = client.refreshTokens()
  assert.equal(pendingResponses[1].refreshToken, 'replacement-refresh')

  pendingResponses[1].resolve(json({
    access_token: 'rotated-replacement-access',
    refresh_token: 'rotated-replacement-refresh',
  }))
  assert.equal(await replacementRefresh, true)

  pendingResponses[0].resolve(json({
    access_token: 'stale-access',
    refresh_token: 'stale-refresh',
  }))
  assert.equal(await staleRefresh, false)
  assert.equal(client.getAccessToken(), 'rotated-replacement-access')
  assert.equal(client.getRefreshToken(), 'rotated-replacement-refresh')
})

test('an account switch during automatic refresh cancels the stale request', async () => {
  const tokenStorage = storage({
    account_switch_access_token: 'old-access',
    account_switch_refresh_token: 'old-refresh',
  })
  let resolveRefresh
  let expiryCalls = 0
  let resourceCalls = 0
  const client = createApiClient({
    storageNamespace: 'account_switch',
    storage: tokenStorage,
    onAuthExpired: () => { expiryCalls += 1 },
    fetch: async (url, init = {}) => {
      if (url === '/api/auth/refresh') {
        return await new Promise(resolve => { resolveRefresh = resolve })
      }
      resourceCalls += 1
      const authorization = new Headers(init.headers).get('authorization')
      return authorization === 'Bearer replacement-access'
        ? json({ authorization })
        : json({ detail: 'Expired' }, { status: 401 })
    },
  })

  const request = client.get('/resource')
  await new Promise(resolve => setTimeout(resolve, 0))
  client.setTokens('replacement-access', 'replacement-refresh')
  resolveRefresh(json({ access_token: 'stale-access', refresh_token: 'stale-refresh' }))

  await assert.rejects(request, error => error?.name === 'AbortError')
  assert.equal(expiryCalls, 0)
  assert.equal(resourceCalls, 1)
  assert.equal(client.getAccessToken(), 'replacement-access')
  assert.equal(client.getRefreshToken(), 'replacement-refresh')
})

test('an account switch cancels a successful in-flight mutation from the previous user', async () => {
  const tokenStorage = storage({
    mutation_switch_access_token: 'old-access',
    mutation_switch_refresh_token: 'old-refresh',
  })
  let resolveMutation
  let expiryCalls = 0
  const calls = []
  const client = createApiClient({
    storageNamespace: 'mutation_switch',
    storage: tokenStorage,
    onAuthExpired: () => { expiryCalls += 1 },
    fetch: async (url, init = {}) => {
      calls.push({
        url,
        authorization: new Headers(init.headers).get('authorization'),
        body: init.body,
      })
      return await new Promise(resolve => { resolveMutation = resolve })
    },
  })

  const request = client.post('/records', { owner: 'old-user' })
  await new Promise(resolve => setTimeout(resolve, 0))
  client.setTokens('replacement-access', 'replacement-refresh')
  resolveMutation(json({ saved: true }))

  await assert.rejects(request, error => error?.name === 'AbortError')
  assert.deepEqual(calls, [{
    url: '/api/records',
    authorization: 'Bearer old-access',
    body: JSON.stringify({ owner: 'old-user' }),
  }])
  assert.equal(expiryCalls, 0)
  assert.equal(client.getAccessToken(), 'replacement-access')
  assert.equal(client.getRefreshToken(), 'replacement-refresh')
})

test('a delayed expiry callback cannot clear a newly logged-in session', async () => {
  const tokenStorage = storage({
    delayed_expiry_access_token: 'old-access',
    delayed_expiry_refresh_token: 'old-refresh',
  })
  let announceExpiry
  const expiryStarted = new Promise(resolve => { announceExpiry = resolve })
  let releaseExpiry
  const expiryRelease = new Promise(resolve => { releaseExpiry = resolve })
  let expiryCalls = 0
  const client = createApiClient({
    storageNamespace: 'delayed_expiry',
    storage: tokenStorage,
    onAuthExpired: async ({ clearTokens }) => {
      expiryCalls += 1
      announceExpiry()
      await expiryRelease
      clearTokens()
    },
    fetch: async (url) => (
      url === '/api/auth/refresh'
        ? json({ detail: 'Refresh rejected' }, { status: 401 })
        : json({ detail: 'Expired' }, { status: 401 })
    ),
  })

  const request = client.get('/private')
  await expiryStarted
  client.setTokens('replacement-access', 'replacement-refresh')
  releaseExpiry()

  await assert.rejects(
    request,
    error => error instanceof ApiError && error.status === 401,
  )
  assert.equal(expiryCalls, 1)
  assert.equal(client.getAccessToken(), 'replacement-access')
  assert.equal(client.getRefreshToken(), 'replacement-refresh')
})

test('an authenticated request retries exactly once after refresh', async () => {
  const tokenStorage = storage({
    retry_access_token: 'old-access',
    retry_refresh_token: 'old-refresh',
  })
  let resourceCalls = 0
  let refreshCalls = 0
  let expiryCalls = 0
  const client = createApiClient({
    storageNamespace: 'retry',
    storage: tokenStorage,
    onAuthExpired: () => { expiryCalls += 1 },
    fetch: async (url) => {
      if (url === '/api/auth/refresh') {
        refreshCalls += 1
        return json({ access_token: 'new-access', refresh_token: 'new-refresh' })
      }
      resourceCalls += 1
      return json({ detail: 'Still unauthorized' }, { status: 401 })
    },
  })

  await assert.rejects(client.get('/private'), (error) => error instanceof ApiError && error.status === 401)
  assert.equal(resourceCalls, 2)
  assert.equal(refreshCalls, 1)
  assert.equal(expiryCalls, 1)
  assert.equal(client.getAccessToken(), null)
  assert.equal(client.getRefreshToken(), null)
})

test('public and no-refresh requests expose 401 without refreshing', async () => {
  const tokenStorage = storage({
    opt_access_token: 'access',
    opt_refresh_token: 'refresh',
  })
  const calls = []
  const client = createApiClient({
    storageNamespace: 'opt',
    storage: tokenStorage,
    fetch: async (url, init = {}) => {
      calls.push({ url, authorization: new Headers(init.headers).get('authorization') })
      return json({ detail: 'Unauthorized' }, { status: 401 })
    },
  })

  await assert.rejects(client.get('/public', { auth: false }), ApiError)
  await assert.rejects(client.get('/managed-elsewhere', { refresh: false }), ApiError)
  assert.deepEqual(calls, [
    { url: '/api/public', authorization: null },
    { url: '/api/managed-elsewhere', authorization: 'Bearer access' },
  ])
  assert.equal(client.getAccessToken(), 'access')
})

test('a 403 authorization failure never refreshes or clears the session', async () => {
  const tokenStorage = storage({
    forbidden_access_token: 'access',
    forbidden_refresh_token: 'refresh',
  })
  let expiryCalls = 0
  let refreshCalls = 0
  const client = createApiClient({
    storageNamespace: 'forbidden',
    storage: tokenStorage,
    onAuthExpired: () => { expiryCalls += 1 },
    fetch: async (url) => {
      if (url === '/api/auth/refresh') refreshCalls += 1
      return json({ detail: 'Insufficient role' }, { status: 403 })
    },
  })

  await assert.rejects(
    client.get('/admin'),
    error => error instanceof ApiError && error.status === 403,
  )
  assert.equal(refreshCalls, 0)
  assert.equal(expiryCalls, 0)
  assert.equal(client.getAccessToken(), 'access')
  assert.equal(client.getRefreshToken(), 'refresh')
})

test('only a 401 refresh response expires credentials; refresh 403 propagates', async () => {
  const rejectedStorage = storage({
    refresh_rejected_access_token: 'access',
    refresh_rejected_refresh_token: 'refresh',
  })
  const rejected = createApiClient({
    storageNamespace: 'refresh_rejected',
    storage: rejectedStorage,
    fetch: async () => json({ detail: 'Refresh rejected' }, { status: 401 }),
  })

  assert.equal(await rejected.refreshTokens(), false)
  assert.equal(rejected.getAccessToken(), null)
  assert.equal(rejected.getRefreshToken(), null)

  const forbiddenStorage = storage({
    refresh_forbidden_access_token: 'access',
    refresh_forbidden_refresh_token: 'refresh',
  })
  const forbidden = createApiClient({
    storageNamespace: 'refresh_forbidden',
    storage: forbiddenStorage,
    fetch: async () => json({ detail: 'Origin forbidden' }, { status: 403 }),
  })

  await assert.rejects(
    forbidden.refreshTokens(),
    error => error instanceof ApiError && error.status === 403,
  )
  assert.equal(forbidden.getAccessToken(), 'access')
  assert.equal(forbidden.getRefreshToken(), 'refresh')
})

test('authenticated domain requests receive workspace context with explicit opt-outs', async () => {
  const tokenStorage = storage({
    workspace_access_token: 'access',
    workspace_refresh_token: 'refresh',
  })
  let activeWorkspaceId = personalWorkspace.id
  const calls = []
  const client = createApiClient({
    storageNamespace: 'workspace',
    storage: tokenStorage,
    workspace: { getActiveWorkspaceId: () => activeWorkspaceId },
    fetch: async (url, init = {}) => {
      const headers = new Headers(init.headers)
      calls.push({
        url,
        authorization: headers.get('authorization'),
        workspace: headers.get('x-workspace-id'),
      })
      return json({ ok: true })
    },
  })

  await client.get('/records')
  await client.get('/auth/me', { workspace: false })
  await client.get('/version', { auth: false })
  activeWorkspaceId = null
  await client.get('/fallback')
  await client.get('/explicit', { headers: { 'X-Workspace-ID': sharedWorkspace.id } })

  assert.deepEqual(calls, [
    { url: '/api/records', authorization: 'Bearer access', workspace: personalWorkspace.id },
    { url: '/api/auth/me', authorization: 'Bearer access', workspace: null },
    { url: '/api/version', authorization: null, workspace: null },
    { url: '/api/fallback', authorization: 'Bearer access', workspace: null },
    { url: '/api/explicit', authorization: 'Bearer access', workspace: sharedWorkspace.id },
  ])
})

test('refresh omits workspace context and retry reads the current active workspace again', async () => {
  const tokenStorage = storage({
    retry_workspace_access_token: 'old-access',
    retry_workspace_refresh_token: 'refresh',
  })
  let activeWorkspaceId = personalWorkspace.id
  const resourceWorkspaces = []
  const client = createApiClient({
    storageNamespace: 'retry_workspace',
    storage: tokenStorage,
    workspace: { getActiveWorkspaceId: () => activeWorkspaceId },
    fetch: async (url, init = {}) => {
      const headers = new Headers(init.headers)
      if (url === '/api/auth/refresh') {
        assert.equal(headers.get('x-workspace-id'), null)
        activeWorkspaceId = sharedWorkspace.id
        return json({ access_token: 'new-access', refresh_token: 'new-refresh' })
      }
      resourceWorkspaces.push(headers.get('x-workspace-id'))
      return headers.get('authorization') === 'Bearer new-access'
        ? json({ ok: true })
        : json({ detail: 'Expired' }, { status: 401 })
    },
  })

  assert.deepEqual(await client.get('/records'), { ok: true })
  assert.deepEqual(resourceWorkspaces, [personalWorkspace.id, sharedWorkspace.id])
})
