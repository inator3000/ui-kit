import assert from './support/assert.mjs'
import test, { after, afterEach } from 'node:test'
import { closeDom, loadModule, mount, settle } from './support/dom.mjs'

const { default: SignUpForm } = await loadModule('/src/components/auth/SignUpForm.vue')
after(closeDom)

let mounted
afterEach(async () => {
  mounted?.unmount()
  mounted = undefined
  await settle()
})

/** The input the "Invite code" label belongs to. */
function inviteInput() {
  const label = [...document.querySelectorAll('label')]
    .find(candidate => candidate.textContent.trim() === 'Invite code')
  assert.ok(label, 'the invite field is rendered')
  return document.getElementById(label.htmlFor)
}

// A code as inator-backend-kit >= 0.14.0 generates it (its README,
// "Generated invite codes look like `WI-7HX9-AS3K-M2QD`").
const ISSUED_CODE = 'WI-7HX9-AS3K-M2QD'

test('the default invite hint has the shape of the codes the backend kit issues', async () => {
  mounted = mount(SignUpForm)
  await settle()
  const shape = 'WI-' + ISSUED_CODE.slice(3).replace(/[A-Z0-9]/g, 'X')
  assert.equal(inviteInput().getAttribute('placeholder'), shape)
})

test('an application can still show its own invite hint', async () => {
  mounted = mount(SignUpForm, { invitePlaceholder: 'DASH-XXXX' })
  await settle()
  assert.equal(inviteInput().getAttribute('placeholder'), 'DASH-XXXX')
})

/** The helper text under the "Email" field, or null when there is none. */
function emailHint() {
  const label = [...document.querySelectorAll('label')]
    .find(candidate => candidate.textContent.trim() === 'Email')
  assert.ok(label, 'the email field is rendered')
  const describedBy = document.getElementById(label.htmlFor).getAttribute('aria-describedby')
  return describedBy ? document.getElementById(describedBy).textContent.trim() : null
}

// Audit 2026-10-13 C-P3-4: no inator application has a password reset, so
// the default hint must not promise one.
test('the default email hint promises nothing the application may not do', async () => {
  mounted = mount(SignUpForm)
  await settle()
  assert.equal(emailHint(), 'Optional.')
})

test('an application can say what it uses the email for', async () => {
  mounted = mount(SignUpForm, { emailHint: 'Optional — only used for sign-in links.' })
  await settle()
  assert.equal(emailHint(), 'Optional — only used for sign-in links.')
})

test('a required email has no "optional" hint unless the application gives one', async () => {
  mounted = mount(SignUpForm, { requireEmail: true })
  await settle()
  assert.equal(emailHint(), null)
  mounted.unmount()
  mounted = mount(SignUpForm, { requireEmail: true, emailHint: 'Used to sign in.' })
  await settle()
  assert.equal(emailHint(), 'Used to sign in.')
})

test('an empty email hint shows none', async () => {
  mounted = mount(SignUpForm, { emailHint: '' })
  await settle()
  assert.equal(emailHint(), null)
})
