import assert from './support/assert.mjs'
import test, { after, afterEach } from 'node:test'
import { button, closeDom, dialog, loadModule, mount, settle, type } from './support/dom.mjs'

const { default: TokenSettingsPanel } = await loadModule(
  '/src/components/settings/TokenSettingsPanel.vue',
)
const { default: CreateTokenModal } = await loadModule('/src/components/tokens/CreateTokenModal.vue')
const { useTokenManager } = await loadModule('/src/composables/useCredentialManager.ts')
after(closeDom)

let mounted
afterEach(async () => {
  mounted?.unmount()
  mounted = undefined
  await settle()
})

/** The panel as a settings page mounts it; `create` records each payload. */
async function renderPanel(props = {}) {
  const payloads = []
  const manager = useTokenManager({
    list: async () => [],
    create: async payload => {
      payloads.push(payload)
      const item = {
        id: 't1', name: payload.name, prefix: 'test_', last4: 'abcd',
        created: '', last_used: null, status: 'active',
      }
      return { item, reveal: { token: 'test_secret', meta: item } }
    },
    revoke: async () => {},
  })
  mounted = mount(TokenSettingsPanel, { manager, ...props })
  await settle()
  button('Create token').click()
  await settle()
  const modal = dialog()
  assert.ok(modal, 'the create dialog did not open')
  return { modal, payloads }
}

function submitButton(modal) {
  return button('Create token', modal)
}

// backend-kit 1.12 mints without a password (an OIDC account has none), so
// the dialog asks for none, even for an application still passing the old
// prop, and sends none.
for (const props of [{}, { requireCurrentPassword: true }]) {
  test(`the dialog asks for no password and sends none (${JSON.stringify(props)})`, async () => {
    const { modal, payloads } = await renderPanel(props)
    assert.equal(modal.querySelector('input[type="password"]'), null)

    type(modal.querySelector('input'), 'cli')
    await settle()
    submitButton(modal).click()
    await settle()

    assert.deepEqual(payloads, [{ name: 'cli', expiresIn: '90d' }])
  })
}

test('the create dialog an application mounts itself with the old requireCurrentPassword asks for no password and sends none', async () => {
  const payloads = []
  mounted = mount(CreateTokenModal, { requireCurrentPassword: true, onSubmit: payload => payloads.push(payload) })
  await settle()
  const modal = dialog()
  assert.ok(modal, 'the dialog opened')
  assert.equal(modal.querySelector('input[type="password"]'), null, 'no password field')

  type(modal.querySelector('input'), 'cli')
  await settle()
  assert.equal(submitButton(modal).disabled, false, 'a name is enough')
  submitButton(modal).click()
  await settle()
  assert.deepEqual(payloads, [{ name: 'cli', expiresIn: '90d' }])
})

test('with scopeOptions the user picks one scope and the payload carries it', async () => {
  const { modal, payloads } = await renderPanel({
    scopeOptions: [
      ['all', 'Everything'],
      ['measurements', 'Measurements', 'only measurement sync'],
    ],
  })
  const picker = modal.querySelector('[aria-label="Token access"]')
  assert.ok(picker, 'no scope picker')

  type(modal.querySelector('input'), 'fitness')
  await settle()
  button('Measurements', modal).click()
  await settle()
  assert.match(modal.textContent, /only measurement sync/)
  submitButton(modal).click()
  await settle()

  assert.deepEqual(payloads, [{ name: 'fitness', expiresIn: '90d', scopes: ['measurements'] }])
})

test('the first scope option is preselected', async () => {
  const { modal, payloads } = await renderPanel({
    scopeOptions: [['all', 'Everything'], ['measurements', 'Measurements']],
  })
  type(modal.querySelector('input'), 'cli')
  await settle()
  submitButton(modal).click()
  await settle()

  assert.deepEqual(payloads, [{ name: 'cli', expiresIn: '90d', scopes: ['all'] }])
})
