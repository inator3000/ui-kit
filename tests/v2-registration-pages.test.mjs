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
const { default: SignInPage } = await loadModule('/src/v2/components/auth/SignInPage.vue')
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
  type(field('Username'), 'jordan')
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

// A relative opened the link of a workspace's invitation without an account:
// sign-in did not mention it, "use an invite" forgot it, and its code in the
// account's field "doesn't exist". The invitation is in the address (`next`)
// from sign-in to the first page of the new account.
const CODE = 'Zk3v_9QeXb2LrTn-5sWcYh8MdUa0PfGi'
const NEXT = `/join/${CODE}`
const invitation = () => document.querySelector('.ik-auth__invitation')?.textContent.replace(/\s+/g, ' ').trim() ?? null
const footer = () => document.querySelector('a[href*="/register"], a[href*="/login"]')
const fillIn = async (invite) => {
  await type(field('Account code'), invite)
  await type(field('Username'), 'aunt')
  await type(field('Password'), 'a-long-password')
}

test('an invitation survives creating an account: named on both pages, kept by a refused code and a fresh load, opened after', async () => {
  let router = await mountPage(SignInPage, `/login?next=${NEXT}`, { login: async () => true, registerPath: '/register' })
  assert.equal(invitation(), 'You opened an invitation. Sign in to see it, or create an account first: that may take a code of its own, from this server’s admin.')
  footer().click()
  await settle()
  assert.equal(router.currentRoute.value.path, '/register')
  assert.equal(router.currentRoute.value.query.next, NEXT)
  const address = router.currentRoute.value.fullPath
  mounted.unmount()

  // As a reload: nothing but the address.
  const sent = []
  router = await mountPage(SignUpPage, address, {
    registration: async () => ({ mode: 'invite', invite_code_prefix: 'FAMILY' }),
    register: async (details) => {
      sent.push(details.invite)
      if (details.invite !== 'FAMILY-AAAA-BBBB-CCCC') throw refusal(400, 'invite_code_invalid')
      return true
    },
  })
  assert.equal(invitation(), 'Your invitation opens right after you create an account. The account takes a code of its own, from this server’s admin.')
  assert.equal(new URL(footer().href, 'https://x.test').searchParams.get('next'), NEXT, 'and back to sign-in')
  await fillIn('FAMILY-WRNG-WRNG-WRNG')
  await submit()
  assert.ok(document.body.textContent.includes('That account code doesn’t exist'))
  assert.equal(router.currentRoute.value.fullPath, address)
  await type(field('Account code'), 'FAMILY-AAAA-BBBB-CCCC')
  await submit()
  assert.deepEqual(sent, ['FAMILY-WRNG-WRNG-WRNG', 'FAMILY-AAAA-BBBB-CCCC'])
  assert.equal(router.currentRoute.value.fullPath, NEXT)
})

test('an account made without a session signs in with the invitation still ahead', async () => {
  const router = await mountPage(SignUpPage, `/register?next=${NEXT}`, { register: async () => false })
  await fillIn('WI-AAAA-BBBB-CCCC')
  await submit()
  assert.equal(router.currentRoute.value.path, '/login')
  assert.equal(router.currentRoute.value.query.next, NEXT)
})

test('the invitation itself in the account\'s field is explained and not sent', async () => {
  const sent = []
  await mountPage(SignUpPage, `/register?next=${NEXT}`, { register: async (details) => { sent.push(details.invite); return true } })
  for (const typed of [CODE, `https://family.example/join/${CODE}`]) {
    await fillIn(typed)
    assert.ok(document.body.textContent.includes('This opens a workspace, it does not make an account. Ask this server’s admin for an account code; your invitation opens once you have one.'), typed)
    await submit()
  }
  assert.deepEqual(sent, [])
  await type(field('Account code'), 'WI-AAAA-BBBB-CCCC')
  assert.ok(!document.body.textContent.includes('This opens a workspace'))
})

test('a code only shaped like a workspace\'s is explained, and left to the server; a setup code is not', async () => {
  const other = 'A'.repeat(32)
  const sent = []
  const register = async (details) => { sent.push(details.invite); throw refusal(400, 'invite_code_invalid') }
  await mountPage(SignUpPage, '/register', { register })
  await type(field('Invite code'), other)
  await type(field('Username'), 'aunt')
  await type(field('Password'), 'a-long-password')
  assert.ok(document.body.textContent.includes('open the invitation’s link when you have one.'))
  await submit()
  assert.deepEqual(sent, [other])
  mounted.unmount()
  await mountPage(SignUpPage, '/register', { register, registration: async () => ({ mode: 'bootstrap', invite_code_prefix: 'WI' }) })
  await type(field('Setup code'), other)
  assert.ok(!document.body.textContent.includes('This opens a workspace'))
})

test('only a page of this application is gone to, and one that is no invitation is not called one', async () => {
  for (const [next, opened, said] of [['https://evil.example/join/x', '/', null], ['//evil.example/x', '/', null], ['/people/7?tab=notes', '/people/7?tab=notes', null]]) {
    const router = await mountPage(SignUpPage, `/register?next=${encodeURIComponent(next)}`, { register: async () => true })
    assert.equal(invitation(), said)
    await type(field('Invite code'), 'WI-AAAA-BBBB-CCCC')
    await type(field('Username'), 'aunt')
    await type(field('Password'), 'a-long-password')
    await submit()
    assert.equal(router.currentRoute.value.fullPath, opened, next)
    mounted.unmount()
  }
})

test('open registration asks for no code, and closed says only that', async () => {
  await mountPage(SignUpPage, `/register?next=${NEXT}`, { register: async () => true, registration: async () => ({ mode: 'open', invite_code_prefix: 'WI' }) })
  assert.equal(invitation(), 'Your invitation opens right after you create an account.')
  mounted.unmount()
  await mountPage(SignUpPage, `/register?next=${NEXT}`, { register: async () => true, registration: async () => ({ mode: 'closed', invite_code_prefix: 'WI' }) })
  assert.equal(invitation(), null)
})

test('sign-in offers an account only where one can be made, and leaves the word to an address the server refuses', async () => {
  const at = `/login?next=${NEXT}`
  const login = async () => true
  const offers = () => /account/.test(invitation() ?? '')
  await mountPage(SignInPage, at, { login, registerPath: '/register' })
  assert.equal(offers(), true)
  mounted.unmount()
  await mountPage(SignInPage, at, { login })
  assert.ok(invitation(), 'named all the same')
  assert.equal(offers(), false, 'no registration here')
  mounted.unmount()
  await mountPage(SignInPage, at, {
    login,
    registerPath: '/register',
    sso: { options: async () => ({ password_login: false, providers: [{ id: 'sso', name: 'SSO', start_url: '/api/auth/sso/start' }] }) },
  })
  assert.ok(invitation())
  assert.equal(offers(), false, 'password sign-in is off, and registering with it')
  mounted.unmount()

  const body = { detail: { code: 'origin_not_allowed', message: 'No', params: { expected_origin: 'https://family.example', source: 'configured' } } }
  await mountPage(SignInPage, at, { login: async () => { throw new ApiError(new Response(JSON.stringify(body), { status: 403 }), 'No', body, 'POST') }, registerPath: '/register' })
  await type(field('Username'), 'aunt')
  await type(field('Password'), 'a-long-password')
  await submit()
  assert.ok(document.querySelector('[data-ik-origin-refusal]'))
  assert.equal(invitation(), null)
})
