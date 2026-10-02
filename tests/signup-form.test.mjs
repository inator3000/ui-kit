import assert from 'node:assert/strict'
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
