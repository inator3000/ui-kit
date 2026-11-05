import assert from './support/assert.mjs'
import test from 'node:test'

import { createApiClient } from '../dist/api.js'

// A response the client rejects without reading is still released (read or
// cancelled). Chromium keeps an unread `no-store` 401 open until the request's
// timeout, so an anonymous page load held a connection for 15 s (#40).

function storage(initial = {}) {
  const values = new Map(Object.entries(initial))
  return {
    getItem: (key) => values.get(key) ?? null,
    setItem: (key, value) => { values.set(key, value) },
    removeItem: (key) => { values.delete(key) },
  }
}

function json(body, init = {}) {
  return new Response(JSON.stringify(body), {
    ...init,
    headers: { 'Content-Type': 'application/json', 'Cache-Control': 'no-store', ...init.headers },
  })
}

test('an anonymous browser-session start releases the refresh 401', async () => {
  const responses = []
  const client = createApiClient({
    storageNamespace: 'anonymous_release',
    storage: storage(),
    browserSession: true,
    fetch: async () => {
      const response = json({ detail: 'Missing refresh cookie' }, { status: 401 })
      responses.push(response)
      return response
    },
  })

  assert.equal(await client.restoreSession(), false)
  assert.equal(responses.length, 1)
  assert.equal(responses[0].bodyUsed, true)
})

test('a rejected token refresh releases its 401', async () => {
  const responses = []
  const client = createApiClient({
    storageNamespace: 'token_release',
    storage: storage({ token_release_access_token: 'old', token_release_refresh_token: 'old-refresh' }),
    fetch: async () => {
      const response = json({ detail: 'Expired' }, { status: 401 })
      responses.push(response)
      return response
    },
  })

  await assert.rejects(client.get('/resource'))
  assert.deepEqual(responses.map(response => response.bodyUsed), [true, true])
})

test('the 401 that triggered a successful refresh is released before the retry', async () => {
  const expired = []
  const client = createApiClient({
    storageNamespace: 'retry_release',
    storage: storage({ retry_release_access_token: 'old', retry_release_refresh_token: 'old-refresh' }),
    fetch: async (url, init = {}) => {
      if (url === '/api/auth/refresh') return json({ access_token: 'new', refresh_token: 'new-refresh' })
      if (new Headers(init.headers).get('authorization') === 'Bearer new') return json({ ok: true })
      const response = json({ detail: 'Expired' }, { status: 401 })
      expired.push(response)
      return response
    },
  })

  assert.deepEqual(await client.get('/resource'), { ok: true })
  assert.equal(expired.length, 1)
  assert.equal(expired[0].bodyUsed, true)
})

test('a response that arrives after sign-out is released, not delivered', async () => {
  let response
  const client = createApiClient({
    storageNamespace: 'signout_release',
    storage: storage({ signout_release_access_token: 'old', signout_release_refresh_token: 'old-refresh' }),
    fetch: async () => {
      // The user signs out while a poll is in flight.
      client.clearTokens()
      response = json({ ok: true })
      return response
    },
  })

  await assert.rejects(client.get('/resource'))
  assert.equal(response.bodyUsed, true)
})
