// Workspace management (backend-kit 2.16.0 `workspace_management`): the
// routes an application calls, the New / Delete / Invite dialogs, Settings →
// Member invites, the join link's dialog, and switching in place.
import assert from './support/assert.mjs'
import test, { after, afterEach } from 'node:test'
import { button, closeDom, loadModule, mount, settle, type } from './support/dom.mjs'

// The routes from the built package, as an application imports them.
const { createApiClient, createKitRoutes } = await loadModule('/dist/api.js')
// The components and the toast queue from source, sharing one module graph.
const { default: NewWorkspaceDialog } = await loadModule('/src/v2/workspaces/NewWorkspaceDialog.vue')
const { default: DeleteWorkspaceDialog } = await loadModule('/src/v2/workspaces/DeleteWorkspaceDialog.vue')
const { default: WorkspaceInviteDialog } = await loadModule('/src/v2/workspaces/WorkspaceInviteDialog.vue')
const { default: SettingsMemberInvitesPage } = await loadModule('/src/v2/workspaces/SettingsMemberInvitesPage.vue')
const { default: JoinWorkspaceRoute } = await loadModule('/src/v2/workspaces/JoinWorkspaceRoute.vue')
const { switchWorkspace, workspaceMemberRoutes } = await loadModule('/src/v2/workspaces/workspaces.ts')
const { ApiError } = await loadModule('/src/v2/api/error.ts')
const { toasts, dismissToast } = await loadModule('/src/v2/toast.ts')
const { createMemoryHistory, createRouter } = await import('vue-router')
const { h, ref } = await import('vue')
after(closeDom)

let mounted
afterEach(async () => {
  mounted?.unmount()
  mounted = undefined
  for (const toast of [...toasts]) dismissToast(toast.id)
  await settle()
  document.body.innerHTML = ''
})

const toastTexts = () => toasts.map(toast => toast.text)
const dialog = () => document.querySelector('dialog.ik-modal[open]') ?? undefined
const input = label => document.querySelector(`input[aria-label="${label}"]`)
/** A refusal as the kit's client throws it. */
const refusal = (status, message) => {
  const body = { detail: { code: 'refused', message } }
  return new ApiError(new Response(JSON.stringify(body), { status }), message, body, 'POST')
}

/** Mounts `component` with a v-model:show held by the test. */
function shown(component, props) {
  const show = ref(true)
  mounted = mount({
    render: () => h(component, { show: show.value, 'onUpdate:show': value => { show.value = value }, ...props }),
  })
  return show
}

// ── Routes ─────────────────────────────────────────────────────────────────

function application(answers) {
  const requests = []
  const api = createApiClient({
    baseUrl: '/api',
    storageNamespace: 'workspaces',
    storage: { getItem: () => null, setItem: () => {}, removeItem: () => {} },
    workspace: { getActiveWorkspaceId: () => 'active-ws' },
    fetch: async (url, init) => {
      const headers = new Headers(init.headers)
      const call = `${init.method} ${String(url)}`
      requests.push({ call, workspace: headers.get('X-Workspace-ID'), ...(init.body ? { body: JSON.parse(init.body) } : {}) })
      assert.ok(answers[call] !== undefined, `unexpected request ${call}`)
      return new Response(JSON.stringify(answers[call]), { status: 200, headers: { 'Content-Type': 'application/json' } })
    },
  })
  api.setTokens('access-1', 'refresh-1')
  return { kit: createKitRoutes(api), requests }
}

test("the workspace routes name their workspace in the path, escaped, and send no active workspace", async () => {
  const id = 'w/1'
  const base = `/api/workspaces/${encodeURIComponent(id)}`
  const { kit, requests } = application({
    'POST /api/workspaces': { id: 'w2', name: 'Lab', kind: 'shared', role: 'owner' },
    [`GET ${base}`]: { id, members: [], invites: [] },
    [`PATCH ${base}`]: { id, name: 'Renamed' },
    [`DELETE ${base}`]: { ok: true },
    [`PATCH ${base}/members/u%201`]: { user_id: 'u 1', role: 'viewer' },
    [`DELETE ${base}/members/u%201`]: { ok: true },
    [`POST ${base}/invites`]: { id: 'i1', code: 'WI-1' },
    [`DELETE ${base}/invites/i%2F1`]: { ok: true },
    'GET /api/workspace-invites/WI-1%2F2': { workspace_name: 'Lab' },
    'POST /api/workspace-invites/WI-1%2F2/accept': { id: 'w2', name: 'Lab' },
  })

  await kit.workspaces.create('Lab')
  await kit.workspaces.detail(id)
  await kit.workspaces.rename(id, 'Renamed')
  await kit.workspaces.remove(id, 'Lab')
  await kit.workspaces.setRole(id, 'u 1', 'viewer')
  await kit.workspaces.removeMember(id, 'u 1')
  await kit.workspaces.createInvite(id, { role: 'viewer', expires_in_days: 1, note: null })
  await kit.workspaces.revokeInvite(id, 'i/1')
  await kit.workspaces.invite('WI-1/2')
  await kit.workspaces.acceptInvite('WI-1/2')

  assert.deepEqual(requests, [
    { call: 'POST /api/workspaces', workspace: null, body: { name: 'Lab' } },
    { call: `GET ${base}`, workspace: null },
    { call: `PATCH ${base}`, workspace: null, body: { name: 'Renamed' } },
    // The delete carries the name as typed: the server compares it.
    { call: `DELETE ${base}`, workspace: null, body: { confirm_name: 'Lab' } },
    { call: `PATCH ${base}/members/u%201`, workspace: null, body: { role: 'viewer' } },
    { call: `DELETE ${base}/members/u%201`, workspace: null },
    { call: `POST ${base}/invites`, workspace: null, body: { role: 'viewer', expires_in_days: 1, note: null } },
    { call: `DELETE ${base}/invites/i%2F1`, workspace: null },
    { call: 'GET /api/workspace-invites/WI-1%2F2', workspace: null },
    { call: 'POST /api/workspace-invites/WI-1%2F2/accept', workspace: null },
  ])
})

test("the members page's routes map the server's members, flags and reasons", async () => {
  const member = {
    user_id: 'u1', username: 'rei', role: 'editor', joined_at: '2026-11-01T00:00:00Z', last_seen: null,
    avatar: null, you: false, personal_owner: false, can_remove: false, can_change_role: true,
    reasons: { remove: 'Only owners remove members', change_role: null },
  }
  const calls = []
  const routes = workspaceMemberRoutes({
    detail: async id => (calls.push(['detail', id]), { members: [member] }),
    setRole: async (id, userId, role) => (calls.push(['setRole', id, userId, role]), { ...member, role }),
    removeMember: async (id, userId) => calls.push(['remove', id, userId]),
  }, 'w1')

  const [one] = await routes.members()
  assert.deepEqual(one, {
    id: 'u1', username: 'rei', role: 'editor', joined: '2026-11-01T00:00:00Z', last_seen: null, avatar: null,
    you: false, can_remove: false, can_change_role: true, reasons: { remove: 'Only owners remove members' },
  })
  assert.equal((await routes.setRole(one, 'viewer')).role, 'viewer')
  await routes.remove(one)
  assert.deepEqual(calls, [['detail', 'w1'], ['setRole', 'w1', 'u1', 'viewer'], ['remove', 'w1', 'u1']])
})

// ── Switching ──────────────────────────────────────────────────────────────

function router(guard) {
  const made = createRouter({
    history: createMemoryHistory(),
    routes: [{ path: '/', component: { render: () => null } }, { path: '/:any(.*)', component: { render: () => null } }],
  })
  if (guard) made.beforeEach(guard)
  return made
}

test('switching routes to the start first, then sets the workspace, then goes on to the page asked for', async () => {
  const r = router()
  await r.push('/people/7')
  const order = []
  r.afterEach(to => order.push(`route ${to.fullPath}`))

  assert.equal(await switchWorkspace(r, id => order.push(`active ${id}`), 7, '/settings/general'), true)
  assert.deepEqual(order, ['route /', 'active 7', 'route /settings/general'])
})

test('a page that keeps the user (its leave question said no) switches nothing', async () => {
  const r = router(to => to.path !== '/')
  await r.push('/people/7').catch(() => undefined)
  const set = []

  assert.equal(await switchWorkspace(r, id => set.push(id), 'w2'), false)
  assert.deepEqual(set, [])
})

// ── New workspace ──────────────────────────────────────────────────────────

test('New workspace: made from the trimmed name, then opened, and said once it is open', async () => {
  const made = []
  const opened = []
  const show = shown(NewWorkspaceDialog, {
    create: async name => (made.push(name), { id: 'w9', name }),
    open: async workspace => { opened.push(workspace.id) },
  })
  await settle()
  assert.equal(button('Create and switch').disabled, true, 'nothing to make without a name')
  assert.equal(input('Name').maxLength, 128, "the server's longest name (WORKSPACE_NAME_MAX)")

  type(input('Name'), '  Kovalenko archive ')
  await settle()
  button('Create and switch').click()
  await settle()

  assert.deepEqual(made, ['Kovalenko archive'])
  assert.deepEqual(opened, ['w9'])
  assert.equal(show.value, false)
  assert.deepEqual(toastTexts(), ['Kovalenko archive created'])
})

test('New workspace: a refusal stays in the dialog under the name and nothing is opened', async () => {
  const opened = []
  const show = shown(NewWorkspaceDialog, {
    create: async () => { throw refusal(422, 'The name is too long') },
    open: async workspace => { opened.push(workspace) },
  })
  await settle()
  type(input('Name'), 'Lab')
  await settle()
  button('Create and switch').click()
  await settle()

  assert.equal(show.value, true)
  assert.match(dialog().textContent, /The name is too long/)
  assert.deepEqual(opened, [])
  assert.deepEqual(toastTexts(), [])
})

// ── Delete ─────────────────────────────────────────────────────────────────

test('Delete: only the name typed exactly turns Delete on, and the typed name is what is sent', async () => {
  const sent = []
  const deleted = []
  const show = shown(DeleteWorkspaceDialog, {
    name: 'Doomed',
    summary: '3 people · 1 place',
    remove: async typed => { sent.push(typed) },
    onDeleted: name => deleted.push(name),
  })
  await settle()
  assert.match(dialog().textContent, /Deletes 3 people · 1 place for every member/)
  const field = input('Type Doomed to confirm')
  type(field, 'doomed')
  await settle()
  assert.equal(button('Delete workspace').disabled, true, 'another case is another name')

  type(field, ' Doomed ')
  await settle()
  button('Delete workspace').click()
  await settle()

  assert.deepEqual(sent, ['Doomed'])
  assert.deepEqual(deleted, ['Doomed'])
  assert.equal(show.value, false)
  assert.deepEqual(toastTexts(), ['Doomed deleted'])
})

test('Delete: a refusal (an import is running) stays in the dialog and nothing says deleted', async () => {
  const deleted = []
  const show = shown(DeleteWorkspaceDialog, {
    name: 'Doomed',
    remove: async () => { throw refusal(409, 'Import in progress — editing resumes when it finishes') },
    onDeleted: name => deleted.push(name),
  })
  await settle()
  type(input('Type Doomed to confirm'), 'Doomed')
  await settle()
  button('Delete workspace').click()
  await settle()

  assert.equal(show.value, true)
  assert.match(dialog().textContent, /Import in progress/)
  assert.deepEqual(deleted, [])
  assert.deepEqual(toastTexts(), [])
})

// ── Invite links ───────────────────────────────────────────────────────────

test('Invite: the link is made with the role, lifetime and note asked for, and shown once as /join/<code>', async () => {
  const asked = []
  const created = []
  shown(WorkspaceInviteDialog, {
    workspaceName: 'Lab',
    create: async payload => (asked.push(payload), { code: 'WI-AB/CD' }),
    onCreated: () => created.push(true),
  })
  await settle()
  type(input('Note'), ' for granny ')
  await settle()
  button('Create link').click()
  await settle()

  assert.deepEqual(asked, [{ role: 'editor', expires_in_days: 7, note: 'for granny' }])
  assert.equal(created.length, 1)
  assert.equal(input('Invite link').value, `${window.location.origin}/join/WI-AB%2FCD`)
  assert.ok(button('Copy link'))
})

const INVITE = {
  id: 'i1', role: 'viewer', note: 'for granny', created_at: '2026-11-27T10:00:00Z',
  expires_at: '2026-12-04T10:00:00Z', created_by: 'u1',
}

test('Member invites: the pending links are listed and one is revoked after the question', async () => {
  const calls = []
  let pending = [INVITE]
  const real = window.confirm
  const asked = []
  window.confirm = message => (asked.push(message), true)
  try {
    mounted = mount(SettingsMemberInvitesPage, {
      workspaceId: 'w1',
      workspaceName: 'Lab',
      routes: {
        detail: async id => (calls.push(['detail', id]), { invites: pending }),
        createInvite: async () => ({ code: 'x' }),
        revokeInvite: async (id, inviteId) => { calls.push(['revoke', id, inviteId]); pending = [] },
      },
    })
    await settle()
    assert.match(document.body.textContent, /for granny/)
    assert.match(document.body.textContent, /viewer · made/)

    button('Revoke').click()
    await settle()

    assert.match(asked[0], /Revoke this invite\?/)
    assert.deepEqual(calls, [['detail', 'w1'], ['revoke', 'w1', 'i1'], ['detail', 'w1']])
    assert.match(document.body.textContent, /No pending invites/)
    assert.deepEqual(toastTexts(), ['Invite revoked'])
  } finally {
    window.confirm = real
  }
})

// ── The join link ──────────────────────────────────────────────────────────

function joining({ preview, accept, workspaces = [], refresh, switchTo }) {
  const calls = []
  const known = ref(workspaces)
  const closed = []
  mounted = mount({
    render: () => h(JoinWorkspaceRoute, {
      code: 'WI-1',
      routes: {
        invite: async code => (calls.push(['invite', code]), preview()),
        acceptInvite: async code => (calls.push(['accept', code]), accept()),
      },
      workspaces: known.value,
      refresh: async () => { calls.push(['refresh']); await refresh?.(known) },
      switchTo: async id => (calls.push(['switch', id]), switchTo ? switchTo(id) : true),
      onClose: () => closed.push(true),
    }),
  })
  return { calls, closed }
}

const PREVIEW = { workspace_name: 'Lab', role: 'editor', invited_by: 'misaka', expires_at: '2026-12-04T10:00:00Z', already_member: false }

test('Join: Accept joins, reads the workspaces again and switches to the new one', async () => {
  const { calls, closed } = joining({
    preview: () => PREVIEW,
    accept: () => ({ id: 'w5', name: 'Lab', kind: 'shared', role: 'editor' }),
    refresh: known => { known.value = [{ id: 'w5', name: 'Lab' }] },
  })
  await settle()
  assert.match(dialog().textContent, /misaka invited you to Lab/)

  button('Accept').click()
  await settle()

  assert.deepEqual(calls, [['invite', 'WI-1'], ['accept', 'WI-1'], ['refresh'], ['switch', 'w5']])
  assert.deepEqual(toastTexts(), ['You joined Lab'])
  assert.deepEqual(closed, [])
})

test('Join: a used, revoked or unknown code says it cannot be used, and offers no Accept', async () => {
  joining({ preview: () => { throw refusal(404, 'Invite not found or no longer valid') }, accept: () => ({}) })
  await settle()

  assert.match(dialog().textContent, /can’t be used|expired, was revoked or has been used/)
  assert.equal(button('Accept'), undefined)
})

test('Join: a member already opens the workspace of that name instead of joining', async () => {
  const { calls } = joining({
    preview: () => ({ ...PREVIEW, already_member: true }),
    accept: () => assert.fail('nothing to join'),
    workspaces: [{ id: 'w1', name: 'Home' }, { id: 'w5', name: 'Lab' }],
  })
  await settle()

  button('Open Lab').click()
  await settle()

  assert.deepEqual(calls, [['invite', 'WI-1'], ['switch', 'w5']])
})

test('Join: a member already, with two workspaces of that name, is told where to open it, after reading the list again', async () => {
  const { calls, closed } = joining({
    preview: () => ({ ...PREVIEW, already_member: true }),
    accept: () => assert.fail('nothing to join'),
    workspaces: [{ id: 'w1', name: 'Lab' }, { id: 'w5', name: 'Lab' }],
  })
  await settle()

  button('Open Lab').click()
  await settle()

  assert.deepEqual(calls, [['invite', 'WI-1'], ['refresh']])
  assert.match(dialog().textContent, /Open Lab from the workspace switcher/)
  assert.deepEqual(closed, [])
})

test('Join: a member already, missing from a stale list, is found after reading it again', async () => {
  const { calls } = joining({
    preview: () => ({ ...PREVIEW, already_member: true }),
    accept: () => assert.fail('nothing to join'),
    workspaces: [{ id: 'w1', name: 'Home' }],
    refresh: known => { known.value = [{ id: 'w1', name: 'Home' }, { id: 'w5', name: 'Lab' }] },
  })
  await settle()

  button('Open Lab').click()
  await settle()

  assert.deepEqual(calls, [['invite', 'WI-1'], ['refresh'], ['switch', 'w5']])
})

test('Join: joined, but the workspaces could not be read again: no switch, it says so and offers to open it', async () => {
  const { calls } = joining({
    preview: () => PREVIEW,
    accept: () => ({ id: 'w5', name: 'Lab', kind: 'shared', role: 'editor' }),
    refresh: () => { throw new Error('offline') },
  })
  await settle()

  button('Accept').click()
  await settle()

  assert.deepEqual(calls, [['invite', 'WI-1'], ['accept', 'WI-1'], ['refresh']])
  assert.match(dialog().textContent, /You joined Lab, but your workspaces could not be loaded/)
  assert.ok(button('Open Lab'))
  assert.deepEqual(toastTexts(), [])
})

test('Join: joined, but a page kept the user: the dialog stays, offering to open it', async () => {
  const { calls, closed } = joining({
    preview: () => PREVIEW,
    accept: () => ({ id: 'w5', name: 'Lab', kind: 'shared', role: 'editor' }),
    refresh: known => { known.value = [{ id: 'w5', name: 'Lab' }] },
    switchTo: () => false,
  })
  await settle()

  button('Accept').click()
  await settle()

  assert.deepEqual(calls.at(-1), ['switch', 'w5'])
  assert.ok(button('Open Lab'), 'the member state')
  assert.equal(button('Accept'), undefined)
  assert.deepEqual(closed, [])
})
