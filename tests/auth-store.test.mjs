import assert from 'node:assert/strict'
import test from 'node:test'

import { createAuthStoreController, createInatorApiContext } from '../dist/api.js'

const messages = {
  restoreUnavailable: 'restore unavailable',
  retryRejected: 'retry rejected',
  authenticateUnavailable: 'authenticate unavailable',
  authenticateRejected: 'authenticate rejected',
  logoutUnavailable: 'logout unavailable',
  revokeUnavailable: 'revoke unavailable',
}

function controller(overrides = {}) {
  let credentials = true
  let currentUser = { id: 'user-1', workspace: 'workspace-1' }
  const events = []
  const instance = createAuthStoreController({
    loadUser: async () => currentUser,
    hasCredentials: () => credentials,
    clearCredentials: () => {
      credentials = false
      events.push('credentials-cleared')
    },
    logoutSession: async () => events.push('logout'),
    revokeAllSessions: async () => events.push('revoke'),
    workspace: {
      sync: (user) => {
        events.push(`workspace:${user.workspace}`)
        return user.workspace
      },
      clear: () => events.push('workspace-cleared'),
      setActiveWorkspace: (id) => id,
    },
    messages,
    ...overrides,
  })
  return {
    instance,
    events,
    setUser: (user) => {
      currentUser = user
    },
  }
}

test('auth store bootstrap applies the user and synchronizes its workspace', async () => {
  const { instance, events } = controller()

  await instance.bootstrap()

  assert.deepEqual(instance.user.value, { id: 'user-1', workspace: 'workspace-1' })
  assert.equal(instance.activeWorkspaceId.value, 'workspace-1')
  assert.equal(instance.ready.value, true)
  assert.equal(instance.sessionError.value, null)
  assert.deepEqual(events, ['workspace:workspace-1'])
})

test('auth store lifecycle hooks receive the workspace transition and run before logout', async () => {
  const applied = []
  const { instance, events } = controller({
    onUserApplied: (user, context) => applied.push({ user, context }),
    beforeLogout: async () => events.push('before-logout'),
  })

  await instance.bootstrap()
  await instance.logout()

  assert.deepEqual(events, [
    'workspace:workspace-1',
    'before-logout',
    'logout',
    'credentials-cleared',
    'workspace-cleared',
  ])
  assert.deepEqual(applied, [
    {
      user: { id: 'user-1', workspace: 'workspace-1' },
      context: {
        previousUser: null,
        previousWorkspaceId: null,
        activeWorkspaceId: 'workspace-1',
      },
    },
    {
      user: null,
      context: {
        previousUser: { id: 'user-1', workspace: 'workspace-1' },
        previousWorkspaceId: 'workspace-1',
        activeWorkspaceId: null,
      },
    },
  ])
})

test('auth store exposes retry after an unavailable session without clearing credentials', async () => {
  let unavailable = true
  const { instance, events } = controller({
    loadUser: async () => {
      if (unavailable) throw new Error('offline')
      return { id: 'user-1', workspace: 'workspace-1' }
    },
  })

  await instance.bootstrap()
  assert.equal(instance.sessionError.value, messages.restoreUnavailable)
  assert.equal(instance.ready.value, true)
  assert.deepEqual(events, [])

  unavailable = false
  assert.equal(await instance.retrySession(), true)
  assert.equal(instance.sessionError.value, null)
  assert.deepEqual(events, ['workspace:workspace-1'])
})

test('auth store supplies stable default messages and accepts partial overrides', async () => {
  const defaulted = controller({
    loadUser: async () => { throw new Error('offline') },
    messages: undefined,
  }).instance
  await defaulted.bootstrap()
  assert.equal(
    defaulted.sessionError.value,
    'Could not restore your session because the service is unavailable.',
  )

  const partiallyOverridden = controller({
    loadUser: async () => { throw new Error('offline') },
    messages: { restoreUnavailable: 'Custom restore failure' },
  }).instance
  await partiallyOverridden.bootstrap()
  assert.equal(partiallyOverridden.sessionError.value, 'Custom restore failure')
})

test('authenticate accepts one operation-specific override and inherits the other default', async () => {
  const { instance } = controller({
    loadUser: async () => { throw new Error('offline') },
    messages: undefined,
  })

  await instance.authenticate(
    async () => 'credentials',
    () => {},
    { authenticateUnavailable: 'Account created, but loading failed.' },
  )

  assert.equal(instance.sessionError.value, 'Account created, but loading failed.')
})

test('failed logout clears the accepted user and reports unconfirmed remote revocation', async () => {
  const { instance, events } = controller({
    logoutSession: async () => {
      throw new Error('offline')
    },
  })
  await instance.bootstrap()

  await assert.rejects(instance.logout(), /offline/)

  assert.equal(instance.user.value, null)
  assert.equal(instance.isAuthenticated.value, false)
  assert.equal(instance.activeWorkspaceId.value, null)
  assert.equal(instance.ready.value, true)
  assert.equal(instance.sessionError.value, messages.logoutUnavailable)
  assert.ok(events.includes('credentials-cleared'))
  assert.ok(events.includes('workspace-cleared'))
})

test('real cookie transport and auth store agree while offline logout is pending and after retry', async () => {
  let rejectLogout
  let connected = false
  const context = createInatorApiContext({
    storageNamespace: 'store-offline-logout',
    storage: { getItem: () => null, setItem() {}, removeItem() {} },
    authExpiry: false,
    fetch: async (url) => {
      if (url.endsWith('/auth/logout')) {
        if (connected) return new Response(null, { status: 204 })
        return new Promise((_, reject) => { rejectLogout = reject })
      }
      return Response.json({ id: 'alice', workspaces: [], default_workspace_id: null })
    },
  })
  context.transport.setTokens('fixture-access')
  const instance = createAuthStoreController({
    loadUser: () => context.transport.get('/auth/me'),
    hasCredentials: context.transport.hasCredentials,
    restoreSession: context.transport.restoreSession,
    clearCredentials: context.clearTokens,
    logoutSession: context.transport.logout,
    workspace: context.workspaceStore,
  })
  await instance.bootstrap()
  const pending = instance.logout()
  await new Promise(resolve => setTimeout(resolve, 0))
  assert.equal(instance.isAuthenticated.value, false)
  assert.equal(context.transport.hasCredentials(), false)
  assert.equal(await context.transport.restoreSession(), false)
  const rejection = assert.rejects(pending, /offline/)
  rejectLogout(new TypeError('offline'))
  await rejection
  assert.match(instance.sessionError.value, /Local session cleared.*could not be confirmed/)
  assert.match(instance.sessionError.value, /Reloading may restore the session/)
  connected = true
  await instance.logout()
  assert.equal(instance.sessionError.value, null)
  assert.equal(instance.user.value, null)
})

test('completion of an old logout does not clear a newer signed-in account', async () => {
  let finishLogout
  const { instance } = controller({
    logoutSession: () => new Promise(resolve => { finishLogout = resolve }),
  })
  await instance.bootstrap()
  const pending = instance.logout()
  await Promise.resolve()
  instance.applyUser({ id: 'new-user', workspace: 'new-workspace' })
  finishLogout()
  await pending
  assert.equal(instance.user.value.id, 'new-user')
  assert.equal(instance.activeWorkspaceId.value, 'new-workspace')
})

test('auth store messages may map the concrete request failure or opt out', async () => {
  const { instance } = controller({
    loadUser: async () => {
      throw new Error('offline')
    },
    logoutSession: async () => {
      throw new Error('logout offline')
    },
    messages: {
      ...messages,
      restoreUnavailable: (error) => `restore: ${error.message}`,
      logoutUnavailable: null,
    },
  })

  await instance.bootstrap()
  assert.equal(instance.sessionError.value, 'restore: offline')
  await assert.rejects(instance.logout(), /logout offline/)
  assert.equal(instance.sessionError.value, null)
})

test('successful global logout clears credentials, user, and workspace', async () => {
  const { instance, events } = controller()
  await instance.bootstrap()

  assert.equal(instance.canLogoutEverywhere, true)

  await instance.logoutEverywhere()

  assert.equal(instance.user.value, null)
  assert.equal(instance.activeWorkspaceId.value, null)
  assert.equal(instance.ready.value, true)
  assert.deepEqual(events, [
    'workspace:workspace-1',
    'revoke',
    'credentials-cleared',
    'workspace-cleared',
  ])
})

test('auth stores without a revoke-all endpoint expose no global logout action', async () => {
  const { instance, events } = controller({ revokeAllSessions: undefined })
  await instance.bootstrap()

  assert.equal(instance.canLogoutEverywhere, false)
  assert.equal(instance.logoutEverywhere, undefined)

  await instance.logout()

  assert.equal(instance.user.value, null)
  assert.deepEqual(events, [
    'workspace:workspace-1',
    'logout',
    'credentials-cleared',
    'workspace-cleared',
  ])
})
