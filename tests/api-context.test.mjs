import assert from 'node:assert/strict'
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
        return new Response(JSON.stringify({ id: '7', username: 'misaka', is_admin: true }), {
          status: 200,
          headers: { 'content-type': 'application/json' },
        })
      }
      throw new Error(`Unexpected request: ${input}`)
    },
  })

  assert.equal(await context.transport.restoreSession(), true)
  const user = await context.transport.get('/auth/me')

  assert.equal(user.username, 'misaka')
  assert.deepEqual(requests.map(request => request.input), [
    '/api/auth/refresh',
    '/api/auth/me',
  ])
})
