// Single sign-on as a user and an admin meet it: the login page's provider
// button (with the page's next path) and the notice for a callback that came
// back refused, the password form gone while password sign-in is off; the
// account's linked identities with Link / Unlink / Remove password behind the
// current password, the lockout guard's greyed-out actions; and the admin's
// read-only view of the environment's settings, with Test, whose client
// secret is never on the page.
import assert from './support/assert.mjs'
import test, { after, afterEach } from 'node:test'
import { button, closeDom, loadModule, settle, type } from './support/dom.mjs'

const { createApp, h } = await import('vue')
const { createMemoryHistory, createRouter } = await import('vue-router')
const { default: SignInPage } = await loadModule('/src/v2/components/auth/SignInPage.vue')
const { default: SettingsAccountPage } = await loadModule('/src/v2/components/SettingsAccountPage.vue')
const { default: AdminSsoSettings } = await loadModule('/src/v2/components/AdminSsoSettings.vue')
const { default: Toaster } = await loadModule('/src/v2/components/Toaster.vue')
const { clearToasts } = await loadModule('/src/v2/toast.ts')
const { ApiError } = await loadModule('/src/api/transport.ts')
const { createSsoRoutes } = await loadModule('/src/v2/credentials/sso.ts')
after(closeDom)

let mounted
afterEach(async () => {
  clearToasts()
  mounted?.unmount()
  mounted = undefined
  await settle()
})

const Page = { render: () => h('p', 'page') }

async function mountAt(component, path, props) {
  const router = createRouter({ history: createMemoryHistory(), routes: [{ path: '/:rest(.*)*', component: Page }] })
  await router.push(path)
  const root = document.createElement('div')
  document.body.append(root)
  const app = createApp({ render: () => [h(Toaster), h(component, props)] })
  app.use(router)
  app.mount(root)
  for (let i = 0; i < 3; i += 1) await settle()
  mounted = { unmount: () => { app.unmount(); root.remove() } }
}

// The v2 Modal is a native <dialog>; open, it has the `open` attribute.
const dialog = () => document.querySelector('dialog.ik-modal[open]') ?? undefined
const text = (scope = document.body) => scope.textContent.replace(/\s+/g, ' ').trim()
const link = label => [...document.querySelectorAll('a')].find(a => a.textContent.trim() === label)

function refusal(status, code, message) {
  const body = { detail: { code, message } }
  return new ApiError(new Response(JSON.stringify(body), { status }), message, body, 'POST')
}

const authentik = { slug: 'authentik', label: 'Authentik', start_url: '/api/auth/oidc/authentik/start' }
const signIn = { logoName: 'Thinginator', login: async () => true }

test('the login page offers the provider and keeps the next path', async () => {
  await mountAt(SignInPage, '/login?next=/things/7', {
    ...signIn, sso: { options: async () => ({ password_login: true, providers: [authentik] }) },
  })
  const button = link('Sign in with Authentik')
  assert.ok(button, text())
  assert.equal(button.getAttribute('href'), '/api/auth/oidc/authentik/start?next=%2Fthings%2F7')
  assert.ok(document.querySelector('input[name="password"]'), 'the password form stays')
})

test('with password sign-in off only the provider is offered', async () => {
  await mountAt(SignInPage, '/login', {
    ...signIn, registerPath: '/register', sso: { options: async () => ({ password_login: false, providers: [authentik] }) },
  })
  assert.ok(link('Sign in with Authentik'))
  assert.equal(document.querySelector('input[name="password"]'), null)
  assert.match(text(), /Password sign-in is switched off/)
  assert.doesNotMatch(text(), /use an invite/)
})

test('a refused callback says why on the login page', async () => {
  await mountAt(SignInPage, '/login?sso_error=not_linked', {
    ...signIn, sso: { options: async () => ({ password_login: true, providers: [authentik] }) },
  })
  assert.match(text(), /This Authentik account is not linked to an account here/)
})

test('without reachable options the password form is the way in', async () => {
  await mountAt(SignInPage, '/login', {
    ...signIn, sso: { options: async () => { throw new Error('offline') } },
  })
  assert.equal(link('Sign in with Authentik'), undefined)
  assert.ok(document.querySelector('input[name="password"]'))
})

function methods(overrides = {}) {
  return {
    has_password: true, password_login_instance: true, can_remove_password: false,
    identities: [], linkable: [authentik], ...overrides,
  }
}

const linked = {
  id: 'id-1', provider: 'authentik', label: 'Authentik', email: 'misaka@idp.test',
  created_at: '2026-11-20T10:00:00Z', last_login_at: null, can_unlink: true,
}

function accountRoutes(state, calls = []) {
  return {
    calls,
    methods: async () => state,
    link: async (slug, password) => { calls.push(['link', slug, password]); return { authorize_url: 'https://idp.test/authorize?x=1' } },
    unlink: async (identity, password) => {
      calls.push(['unlink', identity.id, password])
      if (password !== 'right') throw refusal(400, 'current_password_invalid', 'The current password is incorrect')
      return methods()
    },
    removePassword: async password => {
      calls.push(['remove-password', password])
      return methods({ has_password: false, identities: [{ ...linked, can_unlink: false }], linkable: [] })
    },
  }
}

async function confirmWith(password) {
  const input = dialog().querySelector('input[type="password"]')
  type(input, password)
  await settle()
  dialog().querySelector('form').dispatchEvent(new window.Event('submit', { bubbles: true, cancelable: true }))
  for (let i = 0; i < 3; i += 1) await settle()
}

test('linking asks for the password, then leaves for the provider', async () => {
  const routes = accountRoutes(methods())
  const visited = []
  const location = globalThis.location
  globalThis.location = { ...location, assign: url => visited.push(url) }
  try {
    await mountAt(SettingsAccountPage, '/settings/account', { user: { name: 'misaka' }, sso: routes })
    button('Link').click()
    await settle()
    assert.ok(dialog(), 'a password dialog')
    await confirmWith('right')
    assert.deepEqual(routes.calls, [['link', 'authentik', 'right']])
    assert.deepEqual(visited, ['https://idp.test/authorize?x=1'])
  } finally {
    globalThis.location = location
  }
})

test('a wrong password keeps the dialog open with the refusal', async () => {
  const routes = accountRoutes(methods({ identities: [linked], linkable: [] }))
  await mountAt(SettingsAccountPage, '/settings/account', { user: { name: 'misaka' }, sso: routes })
  assert.match(text(), /Linked as misaka@idp\.test/)
  button('Unlink').click()
  await settle()
  await confirmWith('wrong')
  assert.ok(dialog(), 'still open')
  assert.match(text(dialog()), /The current password is incorrect/)
})

test('the last way in cannot be unlinked', async () => {
  const routes = accountRoutes(methods({
    password_login_instance: false, identities: [{ ...linked, can_unlink: false }], linkable: [],
  }))
  await mountAt(SettingsAccountPage, '/settings/account', { user: { name: 'misaka' }, sso: routes })
  assert.equal(button('Unlink').disabled, true)
  assert.match(text(), /your only way in/)
})

// Without a password the dialog could never be confirmed, so there is no
// button that opens it.
test('an account without a password sees its methods without the buttons', async () => {
  const other = { slug: 'other', label: 'Other', start_url: '/api/auth/oidc/other/start' }
  const routes = accountRoutes(methods({
    has_password: false, identities: [{ ...linked, can_unlink: true }], linkable: [other],
  }))
  await mountAt(SettingsAccountPage, '/settings/account', { user: { name: 'misaka' }, sso: routes })
  assert.match(text(), /No password: you sign in with Authentik/)
  assert.match(text(), /Other/)
  assert.equal(button('Unlink'), undefined)
  assert.equal(button('Link'), undefined)
  assert.equal(button('Remove'), undefined)
})

// backend-kit answers `/auth/sign-in-methods` with no provider configured or
// enabled, too: the account page then has nothing to say about it.
test('with no provider and nothing linked the account page has no single sign-on group', async () => {
  const routes = accountRoutes(methods({ identities: [], linkable: [] }))
  await mountAt(SettingsAccountPage, '/settings/account', { user: { name: 'misaka' }, sso: routes })
  assert.doesNotMatch(text(), /Single sign-on/)
  assert.equal(button('Remove'), undefined)
})

test('the password cannot be removed until single sign-on is linked', async () => {
  const routes = accountRoutes(methods())
  await mountAt(SettingsAccountPage, '/settings/account', { user: { name: 'misaka' }, sso: routes })
  assert.equal(button('Remove').disabled, true)
  assert.match(text(), /Link single sign-on to be able to remove the password/)
})

test('removing the password asks for it and leaves single sign-on as the way in', async () => {
  const routes = accountRoutes(methods({ identities: [linked], linkable: [], can_remove_password: true }))
  await mountAt(SettingsAccountPage, '/settings/account', { user: { name: 'misaka' }, sso: routes })
  button('Remove').click()
  await settle()
  assert.match(text(dialog()), /ask an admin for a reset code/)
  await confirmWith('right')
  assert.deepEqual(routes.calls, [['remove-password', 'right']])
  assert.match(text(), /No password: you sign in with Authentik/)
})

test('a link that came back refused says why on the account page', async () => {
  await mountAt(SettingsAccountPage, '/settings/account?sso_link=identity_in_use', {
    user: { name: 'misaka' }, sso: accountRoutes(methods()),
  })
  assert.match(text(), /That Authentik account is already linked to another account here/)
})

// A link refused at a provider that was switched off meanwhile: nothing is
// linked or linkable, but the returning user still reads why.
test('a refused link is told even with nothing left to link', async () => {
  await mountAt(SettingsAccountPage, '/settings/account?sso_link=identity_in_use', {
    user: { name: 'misaka' }, sso: accountRoutes(methods({ identities: [], linkable: [] })),
  })
  assert.match(text(), /already linked to another account here/)
})

// An app whose backend (or test mock) answers every GET with some other JSON
// must still get a usable login page and an account page that says so.
test('an answer that is not the single sign-on payload counts as a failed load', async () => {
  const api = { get: async () => ({}), post: async () => ({}) }
  await mountAt(SignInPage, '/login', { ...signIn, sso: createSsoRoutes(api) })
  assert.ok(document.querySelector('input[name="password"]'), 'the password form stays')
  mounted.unmount()
  await mountAt(SettingsAccountPage, '/settings/account', { user: { name: 'misaka' }, sso: createSsoRoutes(api) })
  assert.match(text(), /Couldn’t load your sign-in methods/)
  assert.match(text(), /The server answered, but not with your sign-in methods\./)
  mounted.unmount()
  await mountAt(AdminSsoSettings, '/settings/registration', { routes: createSsoRoutes(api) })
  assert.match(text(), /Couldn’t load the single sign-on settings/)
  assert.match(text(), /The server answered, but not with the single sign-on settings\./)
})

// A link or Test answered with something else must not navigate to
// `undefined` or print "Test failed: undefined".
test('a link or test answer that is not its payload is a refusal, not a navigation', async () => {
  const api = {
    get: async path => (path === '/auth/sign-in-methods' ? methods() : adminSettings()),
    post: async () => ({}),
  }
  const visited = []
  const location = globalThis.location
  globalThis.location = { ...location, assign: url => visited.push(url) }
  try {
    await mountAt(SettingsAccountPage, '/settings/account', { user: { name: 'misaka' }, sso: createSsoRoutes(api) })
    button('Link').click()
    await settle()
    await confirmWith('right')
    assert.deepEqual(visited, [])
    assert.ok(dialog(), 'the dialog stays with the refusal')
    assert.ok(dialog().querySelector('.ik-notice--error'), text(dialog()))
    // The service did answer: the dialog says the action failed, not that
    // the service is unreachable, and names no internal path.
    assert.match(text(dialog()), /That did not work/)
    assert.doesNotMatch(text(dialog()), /reach the service|<slug>/)
  } finally {
    globalThis.location = location
  }
  mounted.unmount()
  await mountAt(AdminSsoSettings, '/settings/registration', { routes: createSsoRoutes(api) })
  button('Test').click()
  for (let i = 0; i < 3; i += 1) await settle()
  assert.match(text(), /Test failed: the server’s answer was not a test result/)
  assert.doesNotMatch(text(), /undefined|reach the service/)
})

const chips = () => [...document.querySelectorAll('.ik-chip')].map(chip => chip.textContent.trim())

function adminSettings(overrides = {}) {
  return {
    configured: true, enabled: true, label: 'Authentik', issuer: 'https://auth.example.org/application/o/thing/',
    client_id: 'thing-client', client_secret_set: true, redirect_uri: 'https://app.test/api/auth/oidc/sso/callback',
    registration: false, password_login: true, password_login_effective: true, password_login_lockout: null,
    accounts_without_sso: 0, break_glass: false, ...overrides,
  }
}

test('the admin sees the environment’s settings read-only; the secret is a state, never a value', async () => {
  const tests = []
  const routes = createSsoRoutes({
    get: async () => adminSettings(),
    post: async (path, body) => {
      tests.push([path, body])
      return { ok: false, issuer: 'https://auth.example.org/application/o/thing/', algorithms: [], error: 'the provider signs ID tokens with no asymmetric algorithm (in Authentik: pick a signing key in the provider)' }
    },
  })
  await mountAt(AdminSsoSettings, '/settings/registration', { routes })
  assert.equal(document.querySelectorAll('input, textarea, select').length, 0, 'nothing to edit')
  assert.match(text(), /https:\/\/auth\.example\.org\/application\/o\/thing\//)
  assert.match(text(), /thing-client/)
  assert.match(text(), /https:\/\/app\.test\/api\/auth\/oidc\/sso\/callback/)
  // Status, then under Details: secret, auto-registration, password sign-in.
  assert.deepEqual(chips(), ['Not tested', 'Set', 'Off', 'On'])
  assert.match(text(), /change them there and restart/)
  assert.equal(document.querySelector('details')?.open, false, 'the values wait under a closed Details')
  assert.equal(document.querySelectorAll('.ik-notice').length, 0, 'nothing is wrong, so nothing warns')
  button('Test').click()
  for (let i = 0; i < 3; i += 1) await settle()
  assert.deepEqual(tests, [['/admin/sso/test', undefined]])
  assert.equal(chips()[0], 'Error')
  assert.match(text(), /Test failed: .*pick a signing key in the provider/)
})

test('a passing Test marks the provider connected with its algorithms', async () => {
  const routes = { admin: {
    settings: async () => adminSettings(),
    test: async () => ({ ok: true, issuer: 'https://auth.example.org/application/o/thing/', algorithms: ['RS256'], error: null }),
  } }
  await mountAt(AdminSsoSettings, '/settings/registration', { routes })
  button('Test').click()
  for (let i = 0; i < 3; i += 1) await settle()
  assert.equal(chips()[0], 'Connected ✓')
  assert.match(text(), /Authentik/)
  assert.match(text(), /signs with RS256/)
  assert.equal(document.querySelectorAll('.ik-notice').length, 0)
})

// A provider whose discovery offers only a shared-secret or no signature
// answers Test, yet the backend refuses every ID token it signs.
test('a provider that signs only with HS256 is an error, not connected', async () => {
  const routes = { admin: {
    settings: async () => adminSettings(),
    test: async () => ({ ok: true, issuer: 'https://auth.example.org/application/o/thing/', algorithms: ['HS256'], error: null }),
  } }
  await mountAt(AdminSsoSettings, '/settings/registration', { routes })
  button('Test').click()
  for (let i = 0; i < 3; i += 1) await settle()
  assert.equal(chips()[0], 'Error')
  assert.match(text(), /signs ID tokens with HS256, which is refused/)
})

test('a missing client secret and an unlinked admin are warned about', async () => {
  const routes = { admin: {
    settings: async () => adminSettings({ client_secret_set: false, admin_linked: false }),
    test: async () => assert.fail('no test'),
  } }
  await mountAt(AdminSsoSettings, '/settings/registration', { routes })
  const warnings = [...document.querySelectorAll('.ik-notice--warning')].map(notice => notice.textContent)
  assert.equal(warnings.length, 2, warnings.join(' | '))
  assert.match(warnings[0], /OIDC_CLIENT_SECRET is not set/)
  assert.match(warnings[1], /No admin has linked their own account yet/)
})

test('nothing configured says which variables to set, and Test waits for them', async () => {
  const routes = { admin: {
    settings: async () => adminSettings({ configured: false, enabled: false, label: null, issuer: null, client_id: null, client_secret_set: false }),
    test: async () => assert.fail('no test'),
  } }
  await mountAt(AdminSsoSettings, '/settings/registration', { routes })
  assert.match(text(), /Not configured/)
  assert.match(text(), /Set OIDC_ISSUER, OIDC_CLIENT_ID and OIDC_CLIENT_SECRET on the server and restart/)
  assert.match(text(), /https:\/\/app\.test\/api\/auth\/oidc\/sso\/callback/, 'the redirect URI, for setting the provider up')
  assert.equal(button('Test'), undefined)
  assert.equal(document.querySelectorAll('.ik-notice').length, 0, 'no secret warning before anything is configured')
})

test('PASSWORD_LOGIN=off held back by the lockout guard says why; break-glass is flagged', async () => {
  const routes = { admin: {
    settings: async () => adminSettings({
      password_login: false, password_login_effective: true,
      password_login_lockout: 'no admin has linked their own account yet (Settings → Account)', break_glass: true,
      accounts_without_sso: 1,
    }),
    test: async () => assert.fail('no test'),
  } }
  await mountAt(AdminSsoSettings, '/settings/registration', { routes })
  assert.equal(chips().at(-1), 'On')
  assert.match(text(), /PASSWORD_LOGIN is off, but stays on until it is safe: no admin has linked/)
  assert.match(text(), /PASSWORD_LOGIN_BREAK_GLASS is set/)
  assert.match(text(), /Once it takes effect, 1 account has not linked single sign-on and will not be able to sign in, except admins while break-glass is set/)
})

test('with password sign-in off the admin sees how many accounts are shut out', async () => {
  const routes = { admin: {
    settings: async () => adminSettings({ password_login: false, password_login_effective: false, accounts_without_sso: 2 }),
    test: async () => assert.fail('no test'),
  } }
  await mountAt(AdminSsoSettings, '/settings/registration', { routes })
  assert.equal(chips().at(-1), 'Off')
  assert.match(text(), /2 accounts have not linked single sign-on and cannot sign in\./)
})

// With no provider enabled the backend counts every account, linked or not,
// so the number would be wrong: the page does not show it.
test('with no provider enabled the admin page shows no count of unlinked accounts', async () => {
  const routes = { admin: {
    settings: async () => adminSettings({ enabled: false, password_login: false, password_login_effective: true,
      password_login_lockout: 'single sign-on is not enabled', accounts_without_sso: 5 }),
    test: async () => assert.fail('no test'),
  } }
  await mountAt(AdminSsoSettings, '/settings/registration', { routes })
  assert.match(text(), /stays on until it is safe: single sign-on is not enabled/)
  assert.doesNotMatch(text(), /5 accounts/)
})
