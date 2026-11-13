// The sign-up page as the instance's registration mode (backend-kit's
// `GET /auth/registration`) makes it: the first account asks for the setup
// code and says it becomes the admin, a closed instance shows no form, an
// invite instance shows its own code prefix; and the reset-password page an
// admin's reset link opens: the code from the link leaves the address bar,
// a used code and a weak password say so where they belong.
import assert from './support/assert.mjs'
import test, { after, afterEach } from 'node:test'
import { closeDom, loadModule, settle, type } from './support/dom.mjs'

const { createApp, h } = await import('vue')
const { createMemoryHistory, createRouter } = await import('vue-router')
const { default: SignUpPage } = await loadModule('/src/v2/components/auth/SignUpPage.vue')
const { default: ResetPasswordPage } = await loadModule('/src/v2/components/auth/ResetPasswordPage.vue')
const { ApiError } = await loadModule('/src/api/transport.ts')
const { default: Toaster } = await loadModule('/src/v2/components/Toaster.vue')
const { clearToasts, toasts } = await loadModule('/src/v2/toast.ts')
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

// A floating label carries its caption twice (the resting and the raised one).
const labels = () => [...document.querySelectorAll('label')].map(node => node.textContent.trim())
const hasField = caption => labels().some(text => text.startsWith(caption))

function field(caption) {
  const node = [...document.querySelectorAll('label')].find(candidate => candidate.textContent.trim().startsWith(caption))
  assert.ok(node, `the ${caption} field`)
  return document.getElementById(node.htmlFor) ?? node.querySelector('input')
}

async function submit() {
  document.querySelector('form').dispatchEvent(new window.Event('submit', { bubbles: true, cancelable: true }))
  await settle()
}

function refusal(status, code, message = code) {
  const body = { detail: { code, message } }
  return new ApiError(new Response(JSON.stringify(body), { status }), message, body, 'POST')
}

test('with no account yet the sign-up page asks for the setup code and says the account becomes the admin', async () => {
  const sent = []
  await mountPage(SignUpPage, '/register', {
    registration: async () => ({ mode: 'bootstrap', invite_code_prefix: 'THING' }),
    register: async details => { sent.push(details); throw refusal(400, 'bootstrap_code_invalid') },
  })
  assert.ok(hasField('Setup code'), labels().join(', '))
  assert.ok(!hasField('Invite code'))
  assert.match(document.body.textContent, /becomes the admin/)

  type(field('Setup code'), 'operator-secret')
  type(field('Username'), 'misaka')
  type(field('Password'), 'a-long-enough-password')
  await settle()
  await submit()
  assert.equal(sent.length, 1)
  assert.equal(sent[0].invite, 'operator-secret')
  assert.match(document.body.textContent, /isn’t this instance’s setup code/)
})

test('a closed instance shows why instead of a form', async () => {
  await mountPage(SignUpPage, '/register', {
    registration: async () => ({ mode: 'closed', invite_code_prefix: 'THING' }),
    register: async () => assert.fail('nothing to submit'),
  })
  assert.equal(document.querySelector('form'), null)
  assert.match(document.body.textContent, /Registration is closed/)
})

test('an invite instance shows its own code prefix; without an answer the page still asks for an invite', async () => {
  await mountPage(SignUpPage, '/register', {
    registration: async () => ({ mode: 'invite', invite_code_prefix: 'THING' }),
    register: async () => {},
  })
  assert.equal(field('Invite code').getAttribute('placeholder'), 'THING-XXXX-XXXX-XXXX')
  mounted.unmount()

  await mountPage(SignUpPage, '/register', {
    registration: async () => { throw new TypeError('offline') },
    register: async () => {},
  })
  assert.ok(field('Invite code'))
})

test('open registration known after the invite took the focus moves it to the username', async () => {
  let answer
  await mountPage(SignUpPage, '/register', {
    registration: () => new Promise((resolve) => { answer = resolve }),
    register: async () => {},
  })
  assert.equal(document.activeElement?.getAttribute('name'), 'invite')
  answer({ mode: 'open', invite_code_prefix: 'THING' })
  await settle()
  assert.ok(!hasField('Invite code'))
  assert.equal(document.activeElement?.getAttribute('name'), 'username')
})

test('the reset code from the link is sent once and leaves the address bar', async () => {
  const sent = []
  const router = await mountPage(ResetPasswordPage, '/reset-password?code=RESET-CODE-1&from=mail', {
    resetPassword: async payload => { sent.push(payload) },
  })
  assert.equal(router.currentRoute.value.query.code, undefined)
  assert.equal(router.currentRoute.value.query.from, 'mail')
  assert.ok(!hasField('Reset code'), 'the link carried the code')

  type(field('New password'), 'a-long-enough-password')
  await settle()
  await submit()
  assert.deepEqual(sent, [{ code: 'RESET-CODE-1', newPassword: 'a-long-enough-password' }])
  assert.equal(router.currentRoute.value.path, '/login')
  assert.ok(toasts.some(toast => /Password set/.test(toast.text)))
})

test('a used code and a weak password each say so; without a link the page asks for the code', async () => {
  let answer = refusal(400, 'password_reset_invalid')
  await mountPage(ResetPasswordPage, '/reset-password', {
    resetPassword: async () => { throw answer },
  })
  type(field('Reset code'), 'OLD-CODE')
  type(field('New password'), 'a-long-enough-password')
  await settle()
  await submit()
  assert.match(document.body.textContent, /used already, has expired/)

  answer = refusal(400, 'password_policy_violation')
  await submit()
  assert.match(document.body.textContent, /Choose a stronger password/)
  assert.doesNotMatch(document.body.textContent, /used already, has expired/)
})
