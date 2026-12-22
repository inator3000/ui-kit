import assert from './support/assert.mjs'
import test, { after } from 'node:test'
import { closeDom, loadModule } from './support/dom.mjs'

// The built package, as an application imports it.
const { createApiClient, createKitRoutes } = await loadModule('/dist/api.js')
const { useInviteManager, useTokenManager } = await loadModule('/dist/v2.js')
after(closeDom)

const WORKSPACE = '0199a000-0000-7000-8000-000000000001'

const TOKEN = {
  // Not a real id's shape: one that has to be escaped in a path.
  id: 'token/7 #1',
  name: 'deploy',
  prefix: 'ink_',
  last4: 'f00d',
  created: '2026-10-06T12:00:00Z',
  last_used: null,
  expires: '2027-01-04T12:00:00Z',
  status: 'active',
}

const TOKEN_PATH = `/api/tokens/${encodeURIComponent(TOKEN.id)}`

const INVITE = {
  code: 'welcome/2026 #1',
  note: 'for sam',
  status: 'unused',
  created: '2026-10-06T12:00:00Z',
  expires: '2026-10-13T12:00:00Z',
  redeemed_at: null,
  redeemed_as: null,
}

/**
 * The kit's API client of a workspace application, signed in, answering each
 * request with `answers[METHOD path]` and recording what it was sent.
 */
function application(answers) {
  const requests = []
  const values = new Map()
  const api = createApiClient({
    baseUrl: '/api',
    storageNamespace: 'routes',
    storage: {
      getItem: key => values.get(key) ?? null,
      setItem: (key, value) => values.set(key, value),
      removeItem: key => values.delete(key),
    },
    workspace: { getActiveWorkspaceId: () => WORKSPACE },
    fetch: async (url, init) => {
      const headers = new Headers(init.headers)
      const request = {
        call: `${init.method} ${String(url)}`,
        workspace: headers.get('X-Workspace-ID'),
        authorization: headers.get('Authorization'),
        ...(init.body ? { body: JSON.parse(init.body) } : {}),
        signal: init.signal,
      }
      requests.push(request)
      const answer = answers[request.call]
      assert.ok(answer !== undefined, `unexpected request ${request.call}`)
      return new Response(JSON.stringify(answer), { status: 200, headers: { 'Content-Type': 'application/json' } })
    },
  })
  api.setTokens('access-1', 'refresh-1')
  return { kit: createKitRoutes(api), requests }
}

const sent = requests => requests.map(({ call, workspace, body }) => ({ call, workspace, ...(body ? { body } : {}) }))

test('me asks /auth/me for the signed-in user, outside any workspace', async () => {
  const user = { id: 7, username: 'casey', is_admin: true, avatar_url: '/a.png' }
  const { kit, requests } = application({ 'GET /api/auth/me': user })

  assert.deepEqual(await kit.me(), user)
  assert.deepEqual(sent(requests), [{ call: 'GET /api/auth/me', workspace: null }])
  assert.equal(requests[0].authorization, 'Bearer access-1')
})

test('tokens are listed, created and revoked in the active workspace', async () => {
  const { kit, requests } = application({
    'GET /api/tokens': [TOKEN],
    'POST /api/tokens': { ...TOKEN, plaintext: 'ink_secret_f00d' },
    [`DELETE ${TOKEN_PATH}`]: { ok: true },
  })

  assert.deepEqual(await kit.tokens.list(), [TOKEN])
  const created = await kit.tokens.create({ name: ' deploy ', expiresIn: '90d' })
  await kit.tokens.revoke(TOKEN)

  assert.deepEqual(created, {
    item: TOKEN,
    // The name as the backend stored it (trimmed), not as it was typed.
    reveal: { token: 'ink_secret_f00d', meta: { name: 'deploy', expires: TOKEN.expires } },
  })
  assert.deepEqual(sent(requests), [
    { call: 'GET /api/tokens', workspace: WORKSPACE },
    // The panel's payload is the body: backend-kit reads these names.
    { call: 'POST /api/tokens', workspace: WORKSPACE, body: { name: ' deploy ', expiresIn: '90d' } },
    { call: `DELETE ${TOKEN_PATH}`, workspace: WORKSPACE },
  ])
})

test('the plaintext of a new token is in the reveal and nowhere in the list item', async () => {
  const { kit } = application({ 'POST /api/tokens': { ...TOKEN, plaintext: 'ink_secret_f00d' } })

  const { item } = await kit.tokens.create({ name: 'deploy', expiresIn: '90d' })

  assert.doesNotMatch(JSON.stringify(item), /ink_secret_f00d/)
})

test('invites are listed, created and revoked outside any workspace, with the code escaped in the path', async () => {
  const path = `/api/invites/${encodeURIComponent(INVITE.code)}`
  const { kit, requests } = application({
    'GET /api/invites': [INVITE],
    'POST /api/invites': INVITE,
    [`DELETE ${path}`]: { ok: true },
  })

  assert.deepEqual(await kit.invites.list(), [INVITE])
  const created = await kit.invites.create({ note: ' for sam ' })
  await kit.invites.revoke(INVITE)

  assert.deepEqual(created, {
    item: INVITE,
    // The note as the backend stored it (trimmed), not as it was typed, and
    // when the code stops working as the server set it (INVITE_TTL_DAYS).
    reveal: { code: INVITE.code, meta: { note: 'for sam', expires: '2026-10-13T12:00:00Z' } },
  })
  assert.deepEqual(sent(requests), [
    { call: 'GET /api/invites', workspace: null },
    { call: 'POST /api/invites', workspace: null, body: { note: ' for sam ' } },
    { call: `DELETE ${path}`, workspace: null },
  ])
})

test('every request is given up with the caller’s signal', async () => {
  const { kit, requests } = application({
    'GET /api/auth/me': {},
    'GET /api/tokens': [],
    'POST /api/tokens': { ...TOKEN, plaintext: 'ink_secret_f00d' },
    [`DELETE ${TOKEN_PATH}`]: { ok: true },
    'GET /api/invites': [],
    'POST /api/invites': INVITE,
    [`DELETE /api/invites/${encodeURIComponent(INVITE.code)}`]: { ok: true },
  })
  const controller = new AbortController()
  const context = { signal: controller.signal }

  await kit.me(context)
  await kit.tokens.list(context)
  await kit.tokens.create({ name: 'deploy', expiresIn: '90d' }, context)
  await kit.tokens.revoke(TOKEN, context)
  await kit.invites.list(context)
  await kit.invites.create({ note: 'for sam' }, context)
  await kit.invites.revoke(INVITE, context)
  controller.abort()

  assert.deepEqual(
    requests.map(({ call, signal }) => [call.split(' ')[0], signal.aborted]),
    [['GET', true], ['GET', true], ['POST', true], ['DELETE', true], ['GET', true], ['POST', true], ['DELETE', true]],
  )
})

test('useTokenManager and useInviteManager run on the routes as they are', async () => {
  const { kit } = application({
    'GET /api/tokens': [TOKEN],
    'POST /api/tokens': { ...TOKEN, id: 'new', name: 'ci', plaintext: 'ink_new' },
    [`DELETE ${TOKEN_PATH}`]: { ok: true },
    'GET /api/invites': [INVITE],
    [`DELETE /api/invites/${encodeURIComponent(INVITE.code)}`]: { ok: true },
  })
  const tokens = useTokenManager(kit.tokens)
  const invites = useInviteManager(kit.invites)

  assert.equal((await tokens.load()).status, 'applied')
  assert.deepEqual(tokens.tokens.value.map(token => token.name), ['deploy'])
  const created = await tokens.create({ name: 'ci', expiresIn: '90d' })
  assert.equal(created.status, 'applied')
  assert.equal(created.value.reveal.token, 'ink_new')
  assert.equal(tokens.openRevoke(tokens.tokens.value[0]), true)
  assert.equal((await tokens.revoke()).status, 'applied')

  assert.equal((await invites.load()).status, 'applied')
  assert.deepEqual(invites.invites.value.map(invite => invite.code), [INVITE.code])
  assert.equal(invites.openRevoke(invites.invites.value[0]), true)
  assert.equal((await invites.revoke()).status, 'applied')
})

const HASHED_INVITE = {
  id: '0199a000-0000-7000-8000-0000000000aa',
  code: null,
  hint: 'M2QD',
  note: 'for sam',
  status: 'unused',
  created: '2026-11-13T12:00:00Z',
  expires: '2026-11-20T12:00:00Z',
  redeemed_at: null,
  redeemed_as: null,
}

test('a hashed invite is listed without a code, revealed once and revoked by its id', async () => {
  const { kit, requests } = application({
    'GET /api/invites': [HASHED_INVITE],
    'POST /api/invites': { ...HASHED_INVITE, code: 'THING-7HX9-AS3K-M2QD' },
    [`DELETE /api/invites/by-id/${HASHED_INVITE.id}`]: { ok: true },
  })

  const [listed] = await kit.invites.list()
  const created = await kit.invites.create({ note: 'for sam' })
  await kit.invites.revoke(listed)

  assert.equal(listed.code, '')
  assert.equal(listed.hint, 'M2QD')
  assert.equal(created.reveal.code, 'THING-7HX9-AS3K-M2QD')
  assert.doesNotMatch(JSON.stringify(created.item), /7HX9/)
  assert.deepEqual(sent(requests).map(({ call }) => call), [
    'GET /api/invites',
    'POST /api/invites',
    `DELETE /api/invites/by-id/${HASHED_INVITE.id}`,
  ])
})

test('the admin routes reach /admin outside any workspace with the bodies backend-kit reads', async () => {
  const user = { id: 'u/1', username: 'sam', created: null, last_seen: null, is_admin: false, disabled: false }
  const path = `/api/admin/users/${encodeURIComponent(user.id)}`
  const settings = { registration_mode: 'invite', invite_creators: 'all' }
  const { kit, requests } = application({
    'GET /api/admin/users': [user],
    [`POST ${path}/disable`]: { ...user, disabled: true },
    [`POST ${path}/enable`]: user,
    [`PATCH ${path}`]: { ...user, is_admin: true },
    [`POST ${path}/password-reset`]: { code: 'reset-once', expires: '2026-11-14T12:00:00Z' },
    [`DELETE ${path}`]: null,
    'GET /api/admin/settings': settings,
    'PATCH /api/admin/settings': { ...settings, registration_mode: 'closed' },
    'GET /api/auth/registration': { mode: 'bootstrap', invite_code_prefix: 'THING' },
    'GET /api/invites/settings': { can_create: false },
    'POST /api/auth/password-reset': null,
  })

  await kit.admin.users()
  await kit.admin.disable(user)
  await kit.admin.enable(user)
  assert.equal((await kit.admin.setAdmin(user, true)).is_admin, true)
  assert.equal((await kit.admin.passwordReset(user)).code, 'reset-once')
  await kit.admin.remove(user)
  await kit.admin.settings()
  await kit.admin.updateSettings({ registration_mode: 'closed' })
  assert.equal((await kit.registration()).mode, 'bootstrap')
  assert.equal((await kit.inviteSettings()).can_create, false)
  await kit.resetPassword({ code: 'reset-once', newPassword: 'a new password' })

  assert.ok(requests.every(request => request.workspace === null))
  assert.deepEqual(
    sent(requests).filter(request => request.body).map(({ call, body }) => ({ call, body })),
    [
      { call: `PATCH ${path}`, body: { is_admin: true } },
      { call: 'PATCH /api/admin/settings', body: { registration_mode: 'closed' } },
      { call: 'POST /api/auth/password-reset', body: { code: 'reset-once', new_password: 'a new password' } },
    ],
  )
})

test('sessions are listed and signed out outside any workspace, the id escaped in the path', async () => {
  const session = { id: 'family/7 #1', current: false, created_at: '2026-11-20T10:00:00Z', last_active_at: '2026-11-26T09:00:00Z' }
  const path = `/api/auth/sessions/${encodeURIComponent(session.id)}`
  const { kit, requests } = application({
    'GET /api/auth/sessions': [session],
    [`DELETE ${path}`]: { ok: true },
    'POST /api/auth/sessions/revoke-others': { ok: true, revoked: 2 },
  })

  assert.deepEqual(await kit.sessions.list(), [session])
  await kit.sessions.revoke(session)
  assert.deepEqual(await kit.sessions.revokeOthers(), { ok: true, revoked: 2 })

  assert.deepEqual(sent(requests), [
    { call: 'GET /api/auth/sessions', workspace: null },
    { call: `DELETE ${path}`, workspace: null },
    { call: 'POST /api/auth/sessions/revoke-others', workspace: null },
  ])
})

test('a password reset sends revoke_api_tokens only when asked to', async () => {
  const bodies = []
  const api = createApiClient({
    baseUrl: '/api',
    storageNamespace: 'reset_tokens',
    storage: { getItem: () => null, setItem() {}, removeItem() {} },
    fetch: async (_url, init) => {
      bodies.push(init.body === undefined || init.body === null ? null : JSON.parse(init.body))
      return new Response(JSON.stringify({ code: 'c', expires: '2099-01-01T00:00:00Z' }), { headers: { 'Content-Type': 'application/json' } })
    },
  })
  const kit = createKitRoutes(api)
  await kit.admin.passwordReset({ id: 'u2' })
  await kit.admin.passwordReset({ id: 'u2' }, { revokeApiTokens: true })
  assert.deepEqual(bodies, [null, { revoke_api_tokens: true }])
})
