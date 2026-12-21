import assert from './support/assert.mjs'
import test from 'node:test'

import { ApiError, createAuthStoreController, createInatorApiContext, createWorkspaceStore } from '../dist/api.js'

const ACTIVE = 'app_active_workspace_id'
const LAST = 'app_last_workspace_id'

function storage(initial = {}) {
  const values = new Map(Object.entries(initial))
  return {
    getItem: (key) => values.get(key) ?? null,
    setItem: (key, value) => values.set(key, value),
    removeItem: (key) => values.delete(key),
    values,
  }
}

const personal = { id: 'personal', name: 'Personal', kind: 'personal', role: 'owner' }
const shared = { id: 'shared', name: 'Shared', kind: 'shared', role: 'editor' }
const account = (id, workspaces = [personal, shared]) => ({
  id,
  workspaces,
  default_workspace_id: personal.id,
})

/** One browser: every tab has its own session storage, all share one local storage. */
function browser(local = storage()) {
  return {
    local,
    tab(session = storage()) {
      const store = createWorkspaceStore({
        storageNamespace: 'app',
        storage: session,
        lastPickedStorage: local,
      })
      return { session, store }
    },
  }
}

test('a new tab opens on the last workspace the user picked', () => {
  const { local, tab } = browser()
  const first = tab()
  first.store.sync(account('ann'))
  first.store.setActiveWorkspace(shared.id)
  assert.equal(first.session.values.get(ACTIVE), shared.id)
  assert.equal(local.values.get(LAST), shared.id)

  const second = tab()
  assert.equal(second.store.sync(account('ann')), shared.id)
  assert.equal(second.session.values.get(ACTIVE), shared.id)
})

test('a last pick the user is no longer a member of gives the default', () => {
  const { tab } = browser()
  const first = tab()
  first.store.sync(account('ann'))
  first.store.setActiveWorkspace(shared.id)

  assert.equal(tab().store.sync(account('ann', [personal])), personal.id)
})

test('a tab already open keeps its own workspace when another tab picks one', () => {
  const { tab } = browser()
  const first = tab()
  const second = tab()
  first.store.sync(account('ann'))
  second.store.sync(account('ann'))

  second.store.setActiveWorkspace(shared.id)
  assert.equal(first.store.sync(account('ann')), personal.id)
  assert.equal(tab(first.session).store.sync(account('ann')), personal.id, 'after a reload too')
})

test('a workspace that sync chose is not a pick', () => {
  const { local, tab } = browser()
  tab().store.sync(account('ann'))
  tab().store.sync({ ...account('ann', [personal]), default_workspace_id: null })
  assert.equal(local.values.size, 0)
})

test('picking no workspace forgets the last pick', () => {
  const { local, tab } = browser()
  const { store } = tab()
  store.sync(account('ann'))
  store.setActiveWorkspace(shared.id)
  store.setActiveWorkspace(null)
  assert.equal(local.values.size, 0)
})

test('clear forgets the last pick', () => {
  const { local, tab } = browser()
  const { store } = tab()
  store.sync(account('ann'))
  store.setActiveWorkspace(shared.id)
  store.clear()
  assert.equal(local.values.size, 0)
  assert.equal(tab().store.sync(account('ann')), personal.id)
})

test('a last pick kept over an expired session is only for the account that made it', () => {
  const { tab } = browser()
  const { store } = tab()
  store.sync(account('ann'))
  store.setActiveWorkspace(shared.id)
  store.clear({ keepLastPicked: true })
  assert.equal(store.activeWorkspaceId, null)

  assert.equal(tab().store.sync(account('bob')), personal.id)
  assert.equal(tab().store.sync(account('ann')), shared.id)
})

test('a pick is not kept for later tabs when the account is not known', () => {
  const { local, tab } = browser()
  const { store } = tab()
  const { id: _id, ...anonymousPayload } = account('ann')
  store.sync(anonymousPayload)
  assert.equal(store.setActiveWorkspace(shared.id), shared.id)
  assert.equal(local.values.size, 0)
  // The browser was closed and the session ended: no clear() ran.
  assert.equal(tab().store.sync(anonymousPayload), personal.id)

  const known = tab()
  known.store.sync(account('ann'))
  known.store.setActiveWorkspace(shared.id)
  assert.equal(tab().store.sync(anonymousPayload), personal.id)
})

test('a stored pick with no owner is nobody\'s', () => {
  const { id: _id, ...anonymousPayload } = account('ann')
  for (const payload of [anonymousPayload, account('ann')]) {
    assert.equal(browser(storage({ [LAST]: shared.id })).tab().store.sync(payload), personal.id)
  }
})

test('a browser that denies or fills localStorage still switches workspaces', () => {
  const descriptor = Object.getOwnPropertyDescriptor(globalThis, 'localStorage')
  Object.defineProperty(globalThis, 'localStorage', {
    configurable: true,
    get() { throw new Error('denied') },
  })
  try {
    const store = createWorkspaceStore({ storageNamespace: 'app', storage: storage() })
    store.sync(account('ann'))
    assert.equal(store.setActiveWorkspace(shared.id), shared.id)
  } finally {
    if (descriptor) Object.defineProperty(globalThis, 'localStorage', descriptor)
    else delete globalThis.localStorage
  }

  const full = { ...storage(), setItem() { throw new Error('quota') } }
  const { store } = browser(full).tab()
  store.sync(account('ann'))
  assert.equal(store.setActiveWorkspace(shared.id), shared.id)
})

function signedInApp(local, { session = storage(), hasCredentials = () => true, loadUser } = {}) {
  const workspace = createWorkspaceStore({
    storageNamespace: 'app',
    storage: session,
    lastPickedStorage: local,
  })
  const context = createInatorApiContext({
    baseUrl: '/api',
    storageNamespace: 'app',
    workspaceStore: workspace,
    authExpiry: false,
    fetch: async () => new Response(null, { status: 204 }),
  })
  const auth = createAuthStoreController({
    loadUser: loadUser ?? (async () => account('ann')),
    hasCredentials,
    clearCredentials: context.clearTokens,
    logoutSession: async () => {},
    revokeAllSessions: async () => {},
    workspace,
  })
  return auth
}

for (const action of ['logout', 'logoutEverywhere']) {
  test(`${action} forgets the last pick`, async () => {
    const local = storage()
    const auth = signedInApp(local)
    await auth.bootstrap()
    auth.setActiveWorkspace(shared.id)
    assert.equal(local.values.get(LAST), shared.id)

    await auth[action]()
    assert.equal(local.values.size, 0)
  })
}

test('an expired session and the signed-out page after it keep the last pick for the same account', async () => {
  const local = storage()
  let expired = false
  const auth = signedInApp(local, {
    loadUser: async () => {
      if (expired) throw new ApiError(new Response(null, { status: 401 }), 'expired', null, 'GET')
      return account('ann')
    },
  })
  await auth.bootstrap()
  auth.setActiveWorkspace(shared.id)
  expired = true
  await auth.retrySession()
  assert.equal(auth.user.value, null)

  await signedInApp(local, { hasCredentials: () => false }).bootstrap()

  const other = signedInApp(local, { loadUser: async () => account('bob') })
  await other.bootstrap()
  assert.equal(other.activeWorkspaceId.value, personal.id)

  const again = signedInApp(local)
  await again.bootstrap()
  assert.equal(again.activeWorkspaceId.value, shared.id)
})
