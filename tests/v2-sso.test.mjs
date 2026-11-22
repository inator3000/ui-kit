// Single sign-on as a user and an admin meet it: the login page's provider
// button (with the page's next path) and the notice for a callback that came
// back refused, the password form gone while an admin switched it off; the
// account's linked identities with Link / Unlink behind the current password,
// the lockout guard's greyed-out actions; and the admin's provider settings,
// whose client secret is never on the page.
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
    has_password: true, password_login: true, password_login_instance: true, can_disable_password: false,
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
    setPasswordLogin: async (enabled, password) => { calls.push(['password', enabled, password]); return methods({ password_login: enabled }) },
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

test('the last way in cannot be unlinked or switched off', async () => {
  const routes = accountRoutes(methods({
    password_login: false, identities: [{ ...linked, can_unlink: false }], linkable: [], can_disable_password: true,
  }))
  await mountAt(SettingsAccountPage, '/settings/account', { user: { name: 'misaka' }, sso: routes })
  assert.equal(button('Unlink').disabled, true)
  assert.match(text(), /your only way in/)
})

test('switching the password off is refused until something else is linked', async () => {
  const routes = accountRoutes(methods())
  await mountAt(SettingsAccountPage, '/settings/account', { user: { name: 'misaka' }, sso: routes })
  const toggle = document.querySelector('[role="switch"], input[type="checkbox"]')
  assert.ok(toggle)
  assert.equal(toggle.disabled || toggle.getAttribute('aria-disabled') === 'true', true)
  assert.match(text(), /Link single sign-on first/)
})

test('a link that came back refused says why on the account page', async () => {
  await mountAt(SettingsAccountPage, '/settings/account?sso_link=identity_in_use', {
    user: { name: 'misaka' }, sso: accountRoutes(methods()),
  })
  assert.match(text(), /That Authentik account is already linked to another account here/)
})

// An app whose backend (or test mock) answers every GET with some other JSON
// must still get a usable login page and an account page that says so.
test('an answer that is not the single sign-on payload counts as a failed load', async () => {
  const api = { get: async () => ({}), post: async () => ({}), put: async () => ({}), patch: async () => ({}) }
  await mountAt(SignInPage, '/login', { ...signIn, sso: createSsoRoutes(api) })
  assert.ok(document.querySelector('input[name="password"]'), 'the password form stays')
  mounted.unmount()
  await mountAt(SettingsAccountPage, '/settings/account', { user: { name: 'misaka' }, sso: createSsoRoutes(api) })
  assert.match(text(), /Couldn’t load your sign-in methods/)
})

function adminSettings(overrides = {}) {
  return {
    provider: null, client_secret_set: true, redirect_uri: 'https://app.test/api/auth/oidc/authentik/callback',
    registration: false, password_login: true, password_login_lockout: 'Enable single sign-on first', ...overrides,
  }
}

test('the admin saves a provider; the secret is a state, never a field', async () => {
  const updates = []
  const routes = {
    admin: {
      settings: async () => adminSettings(),
      update: async changes => { updates.push(changes); return adminSettings({ provider: changes.provider }) },
      test: async () => ({ ok: false, issuer: '', algorithms: [], error: 'GET …: HTTP 404' }),
    },
  }
  await mountAt(AdminSsoSettings, '/settings/registration', { routes })
  assert.match(text(), /https:\/\/app\.test\/api\/auth\/oidc\/authentik\/callback/)
  assert.equal(document.querySelectorAll('input[type="password"]').length, 0)
  const [label, issuer, client] = document.querySelectorAll('input')
  assert.equal(label.value, 'Authentik')
  type(issuer, 'https://auth.example.org/application/o/thing/')
  type(client, 'thing-client')
  await settle()
  button('Test').click()
  for (let i = 0; i < 3; i += 1) await settle()
  assert.match(text(), /Test failed: GET …: HTTP 404/)
  document.querySelector('form').dispatchEvent(new window.Event('submit', { bubbles: true, cancelable: true }))
  for (let i = 0; i < 3; i += 1) await settle()
  assert.deepEqual(updates, [{
    provider: {
      slug: 'authentik', label: 'Authentik', issuer: 'https://auth.example.org/application/o/thing/',
      client_id: 'thing-client', enabled: false,
    },
  }])
})

test('instance password sign-in stays on while switching it off would lock people out', async () => {
  const routes = {
    admin: {
      settings: async () => adminSettings({
        provider: { slug: 'authentik', label: 'Authentik', issuer: 'https://idp.test/', client_id: 'c', enabled: true },
        password_login_lockout: 'Link your own account to Authentik first (Settings → Account)',
      }),
      update: async () => assert.fail('no save'),
      test: async () => assert.fail('no test'),
    },
  }
  await mountAt(AdminSsoSettings, '/settings/registration', { routes })
  assert.match(text(), /Link your own account to Authentik first/)
  const switches = [...document.querySelectorAll('[role="switch"], input[type="checkbox"]')]
  const password = switches.at(-1)
  assert.equal(password.disabled || password.getAttribute('aria-disabled') === 'true', true)
})
