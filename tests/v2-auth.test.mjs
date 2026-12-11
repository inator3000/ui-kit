// The v2 sign-in and create-account pages as a user meets them: each
// field's caption names its input; a sign-in sends what was typed and
// shows the server's refusal under the field it is about (describing it),
// or as a notice;
// the button is busy and a second submit is ignored while the request
// runs; the create-account form keeps the button off for a short password
// while the strength meter says how strong it is, and shows the server's
// refusal; the eye shows a password; an account created without a session
// lands on the login page with a toast.
import assert from './support/assert.mjs'
import test, { after, afterEach } from 'node:test'
import { accessibleName, closeDom, loadModule, settle, type } from './support/dom.mjs'

const { createApp, h } = await import('vue')
const { createMemoryHistory, createRouter } = await import('vue-router')
const { ApiError, SignInPage, SignUpPage, Toaster, clearToasts, toasts } = await loadModule('/dist/v2.js')
after(closeDom)

let mounted
afterEach(async () => {
  clearToasts()
  mounted?.unmount()
  mounted = undefined
  await settle()
})

const Page = { render: () => h('p', 'page') }

async function mountPage(component, path, props) {
  const router = createRouter({ history: createMemoryHistory(), routes: [{ path: '/:rest(.*)*', component: Page }] })
  await router.push(path)
  const root = document.createElement('div')
  document.body.append(root)
  const app = createApp({ render: () => [h(Toaster), h(component, { logoName: 'Testinator', ...props })] })
  app.use(router)
  app.mount(root)
  await settle()
  mounted = { unmount: () => { app.unmount(); root.remove() } }
  return router
}

/** The input a field's caption names: the `<label>` whose caption starts with `caption`. */
function field(caption) {
  const input = [...document.querySelectorAll('input')].find(candidate => accessibleName(candidate).startsWith(caption))
  assert.ok(input, `an input named ${caption}`)
  return input
}
const submitButton = () => document.querySelector('form button[type="submit"]')
const submit = async () => {
  document.querySelector('form').dispatchEvent(new window.Event('submit', { bubbles: true, cancelable: true }))
  await settle()
}
const fieldError = caption => field(caption).closest('.ik-field').querySelector('[role="alert"]')?.textContent.trim()
// What `aria-describedby` points at, joined.
const description = caption => (field(caption).getAttribute('aria-describedby') ?? '').split(/\s+/).filter(Boolean)
  .map(id => document.getElementById(id)?.textContent.trim() ?? '').join(' ')
const notice = () => document.querySelector('.ik-notice')?.textContent.replace(/\s+/g, ' ').trim()
const meter = () => document.querySelector('[role="meter"]')

function apiError(status, detail) {
  const body = { detail }
  return new ApiError(new Response(JSON.stringify(body), { status }), typeof detail === 'string' ? detail : detail.message, body, 'POST')
}

test('every input is named by its caption alone; a help line describes it instead of adding to its name', async () => {
  await mountPage(SignUpPage, '/register', { register: async () => true, inviteHint: 'Paste the code from the admin.' })
  assert.equal(accessibleName(field('Invite code')), 'Invite code')
  assert.equal(accessibleName(field('Username')), 'Username')
  assert.equal(accessibleName(field('Email')), 'Email')
  assert.equal(description('Email'), 'Optional.', 'the line under it describes it')
  assert.equal(accessibleName(field('Password')), 'Password')
  const described = document.getElementById(field('Invite code').getAttribute('aria-describedby'))
  assert.equal(described?.textContent.trim(), 'Paste the code from the admin.')
  assert.equal(document.activeElement, field('Invite code'), 'the first field has the focus')
  assert.equal(document.querySelector('h1')?.textContent.trim(), 'Create your account')
})

test('a sign-in sends what was typed and shows a refusal under the password, the server\'s other words as a notice', async () => {
  const sent = []
  let answer = () => { throw apiError(401, { code: 'invalid_credentials', message: 'Invalid credentials' }) }
  const router = await mountPage(SignInPage, '/login?next=/things', {
    login: async (credentials) => { sent.push(credentials); return answer() },
    registerPath: '/register',
  })
  assert.equal(document.activeElement, field('Username'), 'the username has the focus')
  assert.equal(submitButton().disabled, true, 'nothing to send yet')
  type(field('Username'), 'alice')
  type(field('Password'), 'hunter22')
  await settle()
  await submit()
  assert.deepEqual(sent, [{ username: 'alice', password: 'hunter22' }])
  assert.equal(fieldError('Password'), 'Wrong password. Try again.')
  assert.equal(field('Password').getAttribute('aria-invalid'), 'true')
  assert.equal(description('Password'), 'Wrong password. Try again.', 'the reason describes the field')
  assert.equal(notice(), undefined, 'a field\'s refusal is not a notice too')

  answer = () => { throw apiError(400, 'This account is locked. Ask the admin.') }
  await submit()
  assert.equal(fieldError('Password'), undefined)
  assert.equal(document.querySelector('.ik-notice').getAttribute('role'), 'alert')
  assert.equal(notice(), 'This account is locked. Ask the admin.')
  assert.equal(router.currentRoute.value.fullPath, '/login?next=/things', 'still on the login page')

  answer = () => true
  await submit()
  assert.equal(router.currentRoute.value.fullPath, '/things', 'signed in: the next path')
})

test('initial credentials fill the form, also when they arrive later, and never over what was typed', async () => {
  const { reactive } = await import('vue')
  const sent = []
  const live = reactive({ initial: null })
  const router = createRouter({ history: createMemoryHistory(), routes: [{ path: '/:rest(.*)*', component: Page }] })
  await router.push('/login')
  const root = document.createElement('div')
  document.body.append(root)
  const app = createApp({
    render: () => h(SignInPage, {
      logoName: 'Testinator',
      initialCredentials: live.initial,
      login: async credentials => { sent.push(credentials); return true },
    }),
  })
  app.use(router)
  app.mount(root)
  await settle()
  mounted = { unmount: () => { app.unmount(); root.remove() } }
  assert.equal(field('Username').value, '', 'empty until they arrive')
  live.initial = { username: 'demo', password: 'shared-secret' }
  await settle()
  assert.equal(field('Username').value, 'demo')
  assert.equal(field('Password').value, 'shared-secret')
  await submit()
  assert.deepEqual(sent, [{ username: 'demo', password: 'shared-secret' }], 'Sign in alone sends them')

  mounted.unmount()
  mounted = undefined
  live.initial = null
  await mountPage(SignInPage, '/login', { login: async () => true })
  assert.equal(field('Username').value, '', 'none without the prop')
})

test('typed values are kept when initial credentials arrive afterwards', async () => {
  const { reactive } = await import('vue')
  const live = reactive({ initial: null })
  const router = createRouter({ history: createMemoryHistory(), routes: [{ path: '/:rest(.*)*', component: Page }] })
  await router.push('/login')
  const root = document.createElement('div')
  document.body.append(root)
  const app = createApp({
    render: () => h(SignInPage, { logoName: 'Testinator', initialCredentials: live.initial, login: async () => true }),
  })
  app.use(router)
  app.mount(root)
  await settle()
  mounted = { unmount: () => { app.unmount(); root.remove() } }
  type(field('Username'), 'jordan')
  await settle()
  live.initial = { username: 'demo', password: 'shared-secret' }
  await settle()
  assert.equal(field('Username').value, 'jordan')
  assert.equal(field('Password').value, '')
})

test('the application\'s words for a failed sign-in come first; undefined keeps the kit\'s', async () => {
  const refuse = () => { throw apiError(401, { code: 'invalid_credentials', message: 'Invalid credentials' }) }
  await mountPage(SignInPage, '/login', {
    login: refuse,
    initialCredentials: { username: 'demo', password: 'shared-secret' },
    errorMessage: failure => failure?.status === 401 ? 'The demo is being reset; try again in a minute.' : undefined,
  })
  await submit()
  assert.match(notice() ?? '', /The demo is being reset; try again in a minute\./)
  assert.equal(fieldError('Password'), undefined, 'not the wrong-password line')
  mounted.unmount()
  mounted = undefined

  await mountPage(SignInPage, '/login', {
    login: refuse,
    initialCredentials: { username: 'demo', password: 'x' },
    errorMessage: () => undefined,
  })
  await submit()
  assert.equal(fieldError('Password'), 'Wrong password. Try again.')
})

test('the button is busy while the sign-in runs and a second submit is ignored', async () => {
  let release
  let calls = 0
  const router = await mountPage(SignInPage, '/login', {
    login: () => { calls += 1; return new Promise((resolve) => { release = resolve }) },
    homePath: '/home',
  })
  type(field('Username'), 'alice')
  type(field('Password'), 'hunter22')
  await settle()
  await submit()
  const busy = submitButton()
  assert.equal(busy.getAttribute('aria-busy'), 'true')
  assert.equal(busy.disabled, true)
  assert.equal(busy.textContent.trim(), 'Signing in…')
  await submit()
  assert.equal(calls, 1, 'one request')
  release(true)
  await settle()
  assert.equal(router.currentRoute.value.fullPath, '/home')
})

test('a short password keeps Create account off while the meter climbs; the server\'s refusal lands on its field', async () => {
  const sent = []
  await mountPage(SignUpPage, '/register?invite=WI-AAAA-BBBB-CCCC', {
    register: async (details) => { sent.push(details); throw apiError(422, { code: 'password_policy_violation', message: 'Too weak' }) },
  })
  assert.equal(field('Invite code').value, 'WI-AAAA-BBBB-CCCC', 'the invite from the link')
  type(field('Username'), 'sam')
  assert.equal(meter(), null, 'no meter before a password')

  type(field('Password'), 'Ab1')
  await settle()
  assert.equal(meter().getAttribute('aria-valuetext'), 'too short', 'short, whatever it is made of')
  assert.equal(meter().getAttribute('aria-valuenow'), '0')
  assert.equal(document.getElementById(field('Password').getAttribute('aria-describedby'))?.textContent.trim(), 'At least 6 characters.')
  assert.equal(submitButton().disabled, true, 'refused before it is sent')
  await submit()
  assert.deepEqual(sent, [])

  type(field('Password'), 'abcdef')
  await settle()
  assert.equal(meter().getAttribute('aria-valuetext'), 'okay')
  assert.equal(field('Password').getAttribute('aria-describedby'), null, 'the length line goes')
  assert.equal(submitButton().disabled, false)

  type(field('Password'), 'Abcdefgh-12')
  await settle()
  assert.equal(meter().getAttribute('aria-valuetext'), 'great')
  assert.equal(meter().getAttribute('aria-valuenow'), '4')
  assert.equal(accessibleName(meter()), 'Password strength')

  await submit()
  assert.deepEqual(sent, [{ invite: 'WI-AAAA-BBBB-CCCC', username: 'sam', email: '', password: 'Abcdefgh-12' }])
  assert.equal(fieldError('Password'), 'Pick something stronger — at least 6 characters.')
  assert.equal(description('Password'), 'Pick something stronger — at least 6 characters.')
})

test('the eye shows the password and hides it again', async () => {
  await mountPage(SignInPage, '/login', { login: async () => true })
  const password = field('Password')
  const eye = password.closest('.ik-control').querySelector('button')
  assert.equal(accessibleName(eye), 'Show password')
  assert.equal(password.type, 'password')
  eye.click()
  await settle()
  assert.equal(password.type, 'text')
  assert.equal(eye.getAttribute('aria-pressed'), 'true')
  eye.click()
  await settle()
  assert.equal(password.type, 'password')
  assert.equal(eye.getAttribute('aria-pressed'), 'false')
})

test('an account created without a session opens the login page and says so', async () => {
  const router = await mountPage(SignUpPage, '/register', { register: async () => false, homePath: '/things' })
  type(field('Invite code'), 'WI-1')
  type(field('Username'), 'sam')
  type(field('Password'), 'long-enough')
  await settle()
  await submit()
  assert.equal(router.currentRoute.value.fullPath, '/login?next=/things')
  assert.deepEqual(toasts.map(toast => [toast.tone, toast.text]), [['warning', 'Account created. Sign in to continue.']])
})
