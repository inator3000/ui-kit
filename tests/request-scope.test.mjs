import assert from './support/assert.mjs'
import test from 'node:test'

import {
  createApiClient,
  createRequestScope,
  requestEndpointPath,
  requestPathMatches,
  requestScope,
} from '../dist/api.js'

function storage(initial = {}) {
  const values = new Map(Object.entries(initial))
  return {
    getItem: (key) => values.get(key) ?? null,
    setItem: (key, value) => values.set(key, value),
    removeItem: (key) => values.delete(key),
  }
}

function json(body) {
  return new Response(JSON.stringify(body), {
    headers: { 'Content-Type': 'application/json' },
  })
}

test('request paths normalize queries, hashes, trailing slashes, and absolute URLs', () => {
  assert.equal(requestEndpointPath('/auth/me?fresh=1#profile'), '/auth/me')
  assert.equal(requestEndpointPath('workspaces/current/'), '/workspaces/current')
  assert.equal(
    requestEndpointPath('https://api.example.test/invites/ABC?view=full'),
    '/invites/ABC',
  )
  assert.equal(requestEndpointPath(''), '/')
})

test('request path matchers distinguish exact routes from sibling prefixes', () => {
  assert.equal(requestPathMatches('/auth/login?next=%2F', '/auth/login'), true)
  assert.equal(requestPathMatches('/auth/login/history', '/auth/login'), false)
  assert.equal(requestPathMatches('/workspaces', '/workspaces/*'), true)
  assert.equal(requestPathMatches('/workspaces/current', '/workspaces/*'), true)
  assert.equal(requestPathMatches('/workspaceship', '/workspaces/*'), false)
  assert.equal(requestPathMatches('/records/one', /^\/records(?:\/|$)/), true)
  assert.equal(requestPathMatches('/reports', path => path === '/reports'), true)

  const globalMatcher = /^\/records/g
  assert.equal(requestPathMatches('/records/one', globalMatcher), true)
  assert.equal(globalMatcher.lastIndex, 0)
  assert.equal(requestPathMatches('/records/two', globalMatcher), true)
})

test('canonical request scope keeps public auth and instance traffic isolated', () => {
  for (const path of [
    '/auth/login',
    '/auth/register?invite=one',
    '/auth/refresh#retry',
    '/auth/logout',
  ]) {
    assert.deepEqual(requestScope(path), { auth: false, workspace: false })
  }

  for (const path of [
    '/auth/me',
    '/auth/revoke-all',
    '/workspaces',
    '/workspaces/current',
    '/invites',
    '/invites/ABC',
  ]) {
    assert.deepEqual(requestScope(path), { auth: true, workspace: false })
  }

  for (const path of [
    '/auth/login-history',
    '/workspaceship',
    '/tokens',
    '/reports/dashboard',
  ]) {
    assert.deepEqual(requestScope(path), { auth: true, workspace: true })
  }
})

test('request scope supports application paths without weakening canonical defaults', () => {
  const resolveScope = createRequestScope({
    publicPaths: ['/version', /^\/health(?:\/|$)/],
    workspaceFreePaths: ['/admin/*', path => path === '/instance'],
  })

  assert.deepEqual(resolveScope('/version?full=1'), { auth: false, workspace: false })
  assert.deepEqual(resolveScope('/health/ready'), { auth: false, workspace: false })
  assert.deepEqual(resolveScope('/admin/users'), { auth: true, workspace: false })
  assert.deepEqual(resolveScope('/instance'), { auth: true, workspace: false })
  assert.deepEqual(resolveScope('/auth/me'), { auth: true, workspace: false })

  const replacement = createRequestScope({
    includeDefaults: false,
    publicPaths: ['/session/login'],
    workspaceFreePaths: ['/session/me'],
  })
  assert.deepEqual(replacement('/session/login'), { auth: false, workspace: false })
  assert.deepEqual(replacement('/session/me'), { auth: true, workspace: false })
  assert.deepEqual(replacement('/auth/login'), { auth: true, workspace: true })
})

test('api client applies request scope while explicit request flags remain authoritative', async () => {
  const calls = []
  const client = createApiClient({
    storageNamespace: 'scope',
    storage: storage({
      scope_access_token: 'access',
      scope_refresh_token: 'refresh',
    }),
    requestScope: createRequestScope({ publicPaths: ['/version'] }),
    workspace: { getActiveWorkspaceId: () => 'workspace-1' },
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

  await client.get('/auth/login')
  await client.get('/auth/me')
  await client.get('/records')
  await client.get('/version')
  await client.get('/records/public', { auth: false })
  await client.get('/auth/me?force=workspace', { workspace: true })
  await client.get('/version?force=auth', { auth: true, workspace: true })

  assert.deepEqual(calls, [
    { url: '/api/auth/login', authorization: null, workspace: null },
    { url: '/api/auth/me', authorization: 'Bearer access', workspace: null },
    { url: '/api/records', authorization: 'Bearer access', workspace: 'workspace-1' },
    { url: '/api/version', authorization: null, workspace: null },
    { url: '/api/records/public', authorization: null, workspace: null },
    { url: '/api/auth/me?force=workspace', authorization: 'Bearer access', workspace: 'workspace-1' },
    { url: '/api/version?force=auth', authorization: 'Bearer access', workspace: 'workspace-1' },
  ])
})

test('omitting request scope preserves the original authenticated defaults', async () => {
  let call
  const client = createApiClient({
    storageNamespace: 'legacy_scope',
    storage: storage({
      legacy_scope_access_token: 'access',
      legacy_scope_refresh_token: 'refresh',
    }),
    workspace: { getActiveWorkspaceId: () => 'workspace-1' },
    fetch: async (url, init = {}) => {
      const headers = new Headers(init.headers)
      call = {
        url,
        authorization: headers.get('authorization'),
        workspace: headers.get('x-workspace-id'),
      }
      return json({ ok: true })
    },
  })

  await client.get('/auth/login')
  assert.deepEqual(call, {
    url: '/api/auth/login',
    authorization: 'Bearer access',
    workspace: 'workspace-1',
  })
})
