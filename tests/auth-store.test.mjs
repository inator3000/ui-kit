import assert from './support/assert.mjs'
import test from 'node:test'

import { ApiError, createAuthStoreController, createInatorApiContext } from '../dist/api.js'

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
    /** Sign in through `authenticate`, as the login form does. */
    signIn: () => instance.authenticate(async () => 'token', () => {
      credentials = true
    }),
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

/** A profile request the test finishes by hand, with the edit it was sent. */
function pendingProfileRequest() {
  const request = {}
  request.promise = new Promise((resolve, reject) => {
    request.resolve = resolve
    request.reject = reject
  })
  return request
}

test('updateUser applies the saved profile and synchronizes its workspace', async () => {
  const { instance, events } = controller()
  await instance.bootstrap()
  const saved = { id: 'user-1', workspace: 'workspace-2', email: 'new@example.test' }

  const result = await instance.updateUser(async (current) => ({ ...current, ...saved }))

  assert.deepEqual(result, saved)
  assert.deepEqual(instance.user.value, saved)
  assert.equal(instance.activeWorkspaceId.value, 'workspace-2')
  assert.deepEqual(events.slice(-1), ['workspace:workspace-2'])
})

test('updateUser hands the request the user it was started for', async () => {
  const { instance } = controller()
  await instance.bootstrap()
  const seen = []

  await instance.updateUser(async (current) => {
    seen.push(current.id)
    return current
  })

  assert.deepEqual(seen, ['user-1'])
})

test('updateUser ignores a profile that arrives after logout', async () => {
  const { instance } = controller()
  await instance.bootstrap()
  const request = pendingProfileRequest()

  const pending = instance.updateUser(() => request.promise)
  await instance.logout()
  request.resolve({ id: 'user-1', workspace: 'workspace-1', email: 'late@example.test' })

  assert.equal(await pending, null)
  assert.equal(instance.user.value, null)
  assert.equal(instance.isAuthenticated.value, false)
})

test('updateUser ignores a profile that arrives after another account signed in', async () => {
  const { instance, setUser, signIn } = controller()
  await instance.bootstrap()
  const request = pendingProfileRequest()

  const pending = instance.updateUser(() => request.promise)
  await instance.logout()
  setUser({ id: 'user-2', workspace: 'workspace-9' })
  assert.equal(await signIn(), true)
  request.resolve({ id: 'user-1', workspace: 'workspace-1', email: 'old@example.test' })

  assert.equal(await pending, null)
  assert.equal(instance.user.value.id, 'user-2')
  assert.equal(instance.activeWorkspaceId.value, 'workspace-9')
})

test('updateUser ignores a profile that arrives after the same account signed in again', async () => {
  const { instance, signIn } = controller()
  await instance.bootstrap()
  const request = pendingProfileRequest()

  const pending = instance.updateUser(() => request.promise)
  await instance.logout()
  assert.equal(await signIn(), true)
  const signedInAgain = instance.user.value
  assert.equal(signedInAgain.id, 'user-1')
  request.resolve({ id: 'user-1', workspace: 'workspace-1', email: 'old-session@example.test' })

  assert.equal(await pending, null)
  assert.ok(instance.user.value === signedInAgain, 'the stale profile replaced the new session')
})

test('updateUser does not report a failure that arrives after logout', async () => {
  const { instance } = controller()
  await instance.bootstrap()
  const request = pendingProfileRequest()

  const pending = instance.updateUser(() => request.promise)
  await instance.logout()
  request.reject(new Error('aborted'))

  assert.equal(await pending, null)
})

test('updateUser reports a failure of the current session', async () => {
  const { instance } = controller()
  await instance.bootstrap()

  await assert.rejects(
    instance.updateUser(async () => {
      throw new Error('email taken')
    }),
    /email taken/,
  )
  assert.equal(instance.user.value.id, 'user-1')
})

test('updateUser does not start a request without a signed-in user', async () => {
  const { instance } = controller()
  let started = false

  const result = await instance.updateUser(async (current) => {
    started = true
    return current
  })

  assert.equal(result, null)
  assert.equal(started, false)
  assert.equal(instance.user.value, null)
})

test('overlapping updateUser calls in one session both apply, in the order they finish', async () => {
  const { instance } = controller()
  await instance.bootstrap()
  const first = pendingProfileRequest()
  const second = pendingProfileRequest()

  const firstPending = instance.updateUser(() => first.promise)
  const secondPending = instance.updateUser(() => second.promise)
  first.resolve({ id: 'user-1', workspace: 'workspace-1', locale: 'en-US' })
  assert.equal((await firstPending).locale, 'en-US')
  second.resolve({ id: 'user-1', workspace: 'workspace-1', locale: 'uk-UA' })

  assert.equal((await secondPending).locale, 'uk-UA')
  assert.equal(instance.user.value.locale, 'uk-UA')
})

test('logout resolves to what the session sign-out answered, the provider\'s page included', async () => {
  const answer = { providerLogoutUrl: 'https://idp.test/end-session/' }
  const { instance } = controller({ logoutSession: async () => answer })
  await instance.bootstrap()
  assert.deepEqual(await instance.logout(), answer)
  assert.equal(instance.user.value, null)
})

// backend-kit ≥ 2.31's answer to a browser-session request from an origin it
// does not take sign-ins from.
function originRefused(params = {}) {
  const body = {
    detail: {
      code: 'origin_not_allowed',
      message: 'Origin not allowed',
      params: {
        origin: 'http://127.0.0.1:9100',
        expected_origin: 'http://localhost:9100',
        source: 'configured',
        ...params,
      },
    },
  }
  return new ApiError(new Response(JSON.stringify(body), { status: 403 }), 'Origin not allowed', body, 'POST')
}

/** Run `body` with `location` at `origin`, as in a browser. */
async function atOrigin(origin, body) {
  const had = Object.getOwnPropertyDescriptor(globalThis, 'location')
  Object.defineProperty(globalThis, 'location', {
    value: new URL(`${origin}/login`), configurable: true, writable: true,
  })
  try {
    return await body()
  } finally {
    if (had) Object.defineProperty(globalThis, 'location', had)
    else delete globalThis.location
  }
}

test('a restore refused for the page\'s origin names the app\'s address instead of an unavailable service', async () => {
  await atOrigin('http://127.0.0.1:9100', async () => {
    let refused = true
    const { instance } = controller({
      // The application's own words for an unavailable service stay for that case.
      restoreSession: async () => {
        if (refused) throw originRefused()
        return true
      },
    })

    await instance.bootstrap()
    assert.equal(
      instance.sessionError.value,
      'This page is open at http://127.0.0.1:9100, but the app’s address is http://localhost:9100.',
    )
    assert.deepEqual(instance.originRefusal.value, {
      origin: 'http://127.0.0.1:9100',
      expectedOrigin: 'http://localhost:9100',
      source: 'configured',
    })

    assert.equal(await instance.retrySession(), false)
    assert.match(instance.sessionError.value, /app’s address is http:\/\/localhost:9100/)

    refused = false
    assert.equal(await instance.retrySession(), true)
    assert.equal(instance.sessionError.value, null)
    assert.equal(instance.originRefusal.value, null, 'a session that loads clears it')
  })
})

test('an application\'s originNotAllowed words replace the default; other failures keep theirs', async () => {
  let failure = originRefused({ source: 'request', expected_origin: 'http://backend:8000' })
  const { instance } = controller({
    restoreSession: async () => { throw failure },
    messages: {
      ...messages,
      originNotAllowed: error => `Відкрийте ${error.body.detail.params.expected_origin}`,
    },
  })

  await instance.bootstrap()
  assert.equal(instance.sessionError.value, 'Відкрийте http://backend:8000')
  assert.equal(instance.originRefusal.value?.source, 'request')

  // A 403 without the code, from an older backend, is an unavailable service as before.
  failure = new ApiError(
    new Response(JSON.stringify({ detail: 'Origin not allowed' }), { status: 403 }),
    'Origin not allowed',
    { detail: 'Origin not allowed' },
    'POST',
  )
  assert.equal(await instance.retrySession(), false)
  assert.equal(instance.sessionError.value, messages.restoreUnavailable)
})

test('originRefusalTarget links only to a configured address, keeping the page', async () => {
  const { originRefusalTarget } = await import('../dist/api.js')
  const here = { pathname: '/people/7', search: '?tab=notes', hash: '#n2' }
  assert.equal(
    originRefusalTarget({ origin: null, expectedOrigin: 'https://family.example', source: 'configured' }, here),
    'https://family.example/people/7?tab=notes#n2',
  )
  assert.equal(
    originRefusalTarget({ origin: null, expectedOrigin: 'http://backend:8000', source: 'request' }, here),
    undefined,
  )
})

test('auth store tells the app of a workspace switch, once per switch, before anything is drawn for the new one', async () => {
  const switched = []
  const applied = []
  const { instance } = controller({
    onUserApplied: () => applied.push('user'),
    onWorkspaceSwitched: context => switched.push({ ...context, active: instance.activeWorkspaceId.value }),
  })
  await instance.bootstrap()
  assert.deepEqual(switched, [], 'a session that loads is not a switch')

  assert.equal(instance.setActiveWorkspace('workspace-2'), 'workspace-2')
  assert.deepEqual(switched, [{
    user: { id: 'user-1', workspace: 'workspace-1' },
    previousWorkspaceId: 'workspace-1',
    activeWorkspaceId: 'workspace-2',
    active: 'workspace-2',
  }])

  instance.setActiveWorkspace('workspace-2')
  assert.equal(switched.length, 1, 'the workspace already open is no switch')
  assert.deepEqual(applied, ['user'], 'a switch applies no user')

  await instance.logout()
  assert.equal(switched.length, 1, 'a sign-out is onUserApplied\'s')
})
