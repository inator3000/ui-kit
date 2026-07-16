import assert from 'node:assert/strict'
import test from 'node:test'

import { ApiError, createApiClient, withQuery } from '../dist/api.js'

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
