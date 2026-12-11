import assert from './support/assert.mjs'
import test from 'node:test'

import { createInatorApiContext } from '../dist/api.js'

function storage() {
  const values = new Map()
  return {
    getItem: key => values.get(key) ?? null,
    setItem: (key, value) => values.set(key, value),
    removeItem: key => values.delete(key),
  }
}

test('canonical API context wires browser sessions, scope, and workspace cleanup', async () => {
  const requests = []
  let extraClears = 0
  const context = createInatorApiContext({
    storageNamespace: 'testinator',
    storage: storage(),
    workspaceStorage: storage(),
    authExpiry: false,
    onClearCredentials: () => { extraClears += 1 },
    fetch: async (input, init) => {
      requests.push({ input, init })
      return new Response('{}', {
        status: input.endsWith('/private') ? 401 : 200,
        headers: { 'content-type': 'application/json' },
      })
    },
  })

  context.workspaceStore.sync({
    workspaces: [{ id: '7', name: 'Main', kind: 'personal', role: 'owner' }],
    default_workspace_id: '7',
  })
  await context.transport.request('/auth/login', {
    method: 'POST',
    json: {},
  })
  assert.equal(requests[0].init.credentials, 'include')
  assert.equal(requests[0].init.headers.has('Authorization'), false)
  assert.equal(requests[0].init.headers.has('X-Workspace-ID'), false)

  context.clearTokens()
  assert.equal(context.workspaceStore.activeWorkspaceId, null)
  assert.equal(extraClears, 1)
})

test('canonical API context accepts app-specific scope additions', async () => {
  const requests = []
  const context = createInatorApiContext({
    storageNamespace: 'testinator-scope',
    storage: storage(),
    workspaceStorage: storage(),
    requestScope: {
      publicPaths: ['/version'],
      workspaceFreePaths: ['/version'],
    },
    fetch: async (input, init) => {
      requests.push({ input, init })
      return new Response('{}', {
        status: 200,
        headers: { 'content-type': 'application/json' },
      })
    },
  })

  await context.transport.get('/version')
  assert.equal(requests[0].init.headers.has('Authorization'), false)
  assert.equal(requests[0].init.headers.has('X-Workspace-ID'), false)
})

test('a successful browser refresh continues to the authenticated user probe', async () => {
  const requests = []
  const context = createInatorApiContext({
    storageNamespace: 'testinator-session-restore',
    storage: storage(),
    workspaceStorage: storage(),
    fetch: async (input, init) => {
      requests.push({ input, init })
      if (input.endsWith('/auth/refresh')) {
        return new Response(JSON.stringify({ access_token: 'restored-access' }), {
          status: 200,
          headers: { 'content-type': 'application/json' },
        })
      }
      if (input.endsWith('/auth/me')) {
        return new Response(JSON.stringify({ id: '7', username: 'jordan', is_admin: true }), {
          status: 200,
          headers: { 'content-type': 'application/json' },
        })
      }
      throw new Error(`Unexpected request: ${input}`)
    },
  })

  assert.equal(await context.transport.restoreSession(), true)
  const user = await context.transport.get('/auth/me')

  assert.equal(user.username, 'jordan')
  assert.deepEqual(requests.map(request => request.input), [
    '/api/auth/refresh',
    '/api/auth/me',
  ])
})

// Kits audit 2026-10-12, X10: every application re-exported these one by one
// from `transport`; the context hands them out under the names
// createAuthStoreController takes.
test('the context hands out the session calls an auth store needs', async () => {
  const requests = []
  const { request, hasCredentials, restoreSession, logoutSession, revokeAllSessions, setTokensFromResponse } =
    createInatorApiContext({
      storageNamespace: 'testinator-session-calls',
      storage: storage(),
      workspaceStorage: storage(),
      authExpiry: false,
      fetch: async (input, init) => {
        const path = new URL(input, 'https://inator.test').pathname
        requests.push(`${init.method ?? 'GET'} ${path}`)
        const body = path.endsWith('/auth/refresh') ? '{"access_token":"access","token_type":"bearer"}' : '{}'
        return new Response(body, { status: 200, headers: { 'content-type': 'application/json' } })
      },
    })
  assert.equal(typeof setTokensFromResponse, 'function')
  assert.equal(hasCredentials(), true, 'a browser session may exist until a refresh says otherwise')
  await request('/things')
  assert.equal(await restoreSession(), true)
  await logoutSession()
  await revokeAllSessions()
  assert.deepEqual(requests, [
    'GET /api/things', 'POST /api/auth/refresh', 'POST /api/auth/logout', 'POST /api/auth/revoke-all',
  ])
})
