// SignInPage and SignUpPage (kits audit 2026-10-12, X1): the login and
// register views ten applications wrote around useAuthPageController, each
// mapping errors and the next path its own way.
import assert from './support/assert.mjs'
import test, { after, afterEach } from 'node:test'
import { button, closeDom, loadModule, settle, type } from './support/dom.mjs'

const { createApp, h, reactive } = await import('vue')
const { createMemoryHistory, createRouter } = await import('vue-router')
const { default: SignInPage } = await loadModule('/src/components/auth/SignInPage.vue')
const { default: SignUpPage } = await loadModule('/src/components/auth/SignUpPage.vue')
const { ApiError } = await loadModule('/src/api/transport.ts')
// The pages are loaded from the sources, so their toast queue is the
// sources' module too, not dist's.
const { default: Toaster } = await loadModule('/src/v2/components/Toaster.vue')
const { clearToasts, toasts, TOAST_DURATION } = await loadModule('/src/v2/toast.ts')
after(closeDom)

let mounted
afterEach(async () => {
  clearToasts()
  mounted?.unmount()
  mounted = undefined
  await settle()
})

const Page = { render: () => h('p', 'page') }

/** The page under the app's Toaster. `props` may be reactive: the page re-renders when the test changes it. */
async function mountPage(component, path, props) {
  const router = createRouter({
    history: createMemoryHistory(),
    routes: [{ path: '/:rest(.*)*', component: Page }],
  })
  await router.push(path)
  const root = document.createElement('div')
  document.body.append(root)
  const app = createApp({
    render: () => [h(Toaster), h(component, { logoName: 'Testinator', ...props })],
  })
  app.use(router)
  app.mount(root)
  await settle()
  mounted = { unmount: () => { app.unmount(); root.remove() } }
  return router
}

function field(label) {
  const node = [...document.querySelectorAll('label')].find(candidate => candidate.textContent.trim() === label)
  assert.ok(node, `the ${label} field`)
  return document.getElementById(node.htmlFor)
}

async function submitSignIn(username = 'alice', password = 'secret-password') {
  type(field('Username'), username)
  type(field('Password'), password)
  await settle()
  document.querySelector('form').dispatchEvent(new window.Event('submit', { bubbles: true, cancelable: true }))
  await settle()
}

function apiError(status, detail) {
  const body = { detail }
  return new ApiError(new Response(JSON.stringify(body), { status }), typeof detail === 'string' ? detail : detail.message, body, 'POST')
}

test('a sign-in opens the next path, and an unsafe next path opens home', async () => {
  const seen = []
  let router = await mountPage(SignInPage, '/login?next=/settings%3Ftab%3Dtokens', {
    login: async credentials => { seen.push(credentials); return true },
  })
  await submitSignIn()
  assert.deepEqual(seen, [{ username: 'alice', password: 'secret-password' }])
  assert.equal(router.currentRoute.value.fullPath, '/settings?tab=tokens')
  mounted.unmount()

  router = await mountPage(SignInPage, '/login?next=/.//evil.test', { login: async () => true, homePath: '/home' })
  await submitSignIn()
  assert.equal(router.currentRoute.value.fullPath, '/home')
})

test('bad credentials mark the password; a server failure does not', async () => {
  let failure = apiError(401, { code: 'invalid_credentials', message: 'Invalid credentials' })
  const router = await mountPage(SignInPage, '/login', { login: async () => { throw failure } })
  await submitSignIn()
  assert.match(document.body.textContent, /Wrong password/)
  assert.equal(router.currentRoute.value.path, '/login')

  failure = apiError(502, 'Bad Gateway')
  await submitSignIn()
  assert.doesNotMatch(document.body.textContent, /Wrong password/)
  assert.match(document.body.textContent, /unavailable/i)
})

test('a rejected sign-in shows the session error, and a saved session can be retried', async () => {
  let retries = 0
  // The store sets its error while rejecting the sign-in.
  const props = reactive({
    login: async () => {
      props.sessionError = 'The service could not load your session.'
      return false
    },
    sessionError: null,
    hasCredentials: () => true,
    retrySession: async () => { retries += 1; return true },
    registerPath: '/register',
  })
  const router = await mountPage(SignInPage, '/login', props)
  assert.doesNotMatch(document.body.textContent, /could not load your session/)
  assert.equal(document.querySelector('a[href="/register"]')?.textContent, 'use an invite')

  await submitSignIn()
  assert.match(document.body.textContent, /could not load your session/, 'shown after the rejected sign-in')
  assert.equal(router.currentRoute.value.path, '/login')

  button('Retry saved session').click()
  await settle()
  assert.equal(retries, 1)
  assert.equal(router.currentRoute.value.path, '/')
})

test('a session error the store already has is shown when the page opens', async () => {
  await mountPage(SignInPage, '/login', { login: async () => true, sessionError: 'Session expired.' })
  assert.match(document.body.textContent, /Session expired\./)
})

async function submitSignUp({ username = 'bob', password = 'long-enough-password' } = {}) {
  type(field('Username'), username)
  type(field('Password'), password)
  await settle()
  document.querySelector('form').dispatchEvent(new window.Event('submit', { bubbles: true, cancelable: true }))
  await settle()
}

test('the invite in the link is filled in and registration opens home', async () => {
  const seen = []
  const router = await mountPage(SignUpPage, '/register?invite=WI-7HX9-AS3K-M2QD', {
    register: async details => { seen.push(details); return true },
    homePath: '/start',
  })
  assert.equal(field('Invite code').value, 'WI-7HX9-AS3K-M2QD')
  await submitSignUp()
  assert.equal(seen[0].invite, 'WI-7HX9-AS3K-M2QD')
  assert.equal(seen[0].username, 'bob')
  assert.equal(router.currentRoute.value.path, '/start')
  assert.equal(document.querySelector('a[href="/login"]')?.textContent, 'sign in')
})

test('an account created without a session goes to sign in with a notice', async () => {
  const router = await mountPage(SignUpPage, '/register?invite=WI-1', {
    register: async () => false,
    homePath: '/start',
    loginPath: '/sign-in',
  })
  await submitSignUp()
  assert.equal(router.currentRoute.value.fullPath, '/sign-in?next=/start')
  const notice = document.querySelector('.ik-toast')
  assert.equal(notice?.querySelector('.ik-toast__text').textContent, 'Account created. Sign in to continue.')
  assert.ok(notice.classList.contains('ik-toast--warning'), 'a warning: the account is there but not signed in')
  assert.equal(notice.getAttribute('role'), 'alert')
  assert.equal(toasts[0].duration, TOAST_DURATION.warning, 'timed; it goes on its own')
})

test('the notice is the application\'s own text when it gives one', async () => {
  await mountPage(SignUpPage, '/register?invite=WI-1', {
    register: async () => false,
    createdMessage: 'Check your inbox, then sign in.',
  })
  await submitSignUp()
  assert.deepEqual(toasts.map(t => [t.tone, t.text]), [['warning', 'Check your inbox, then sign in.']])
})

test('a username of the wrong shape says so instead of "already taken"', async () => {
  const message = 'Username must contain between 2 and 64 characters'
  await mountPage(SignUpPage, '/register?invite=WI-1', {
    register: async () => { throw apiError(422, { code: 'username_invalid', message }) },
  })
  await submitSignUp({ username: 'a' })
  assert.match(document.body.textContent, new RegExp(message))
  assert.doesNotMatch(document.body.textContent, /Already taken/)
})

test('the sign-up page passes the application\'s email hint to its form', async () => {
  await mountPage(SignUpPage, '/register?invite=WI-1', {
    register: async () => true,
    emailHint: 'Optional. Shown to your workspace admins.',
  })
  const describedBy = field('Email').getAttribute('aria-describedby')
  assert.equal(document.getElementById(describedBy)?.textContent.trim(), 'Optional. Shown to your workspace admins.')
})
