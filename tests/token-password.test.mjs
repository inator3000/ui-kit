import assert from 'node:assert/strict'
import test, { after, afterEach } from 'node:test'
import { button, closeDom, dialog, loadModule, mount, settle, type } from './support/dom.mjs'

const { default: TokenSettingsPanel } = await loadModule(
  '/src/components/settings/TokenSettingsPanel.vue',
)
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

test('with requireCurrentPassword the token is created only with the password', async () => {
  const { modal, payloads } = await renderPanel({ requireCurrentPassword: true })
  const password = modal.querySelector('input[name="current-password"]')
  assert.ok(password, 'no current-password field')
  assert.equal(password.getAttribute('autocomplete'), 'current-password')

  type(modal.querySelector('input:not([name])') ?? modal.querySelector('input'), 'cli')
  await settle()
  assert.equal(submitButton(modal).disabled, true, 'creatable without the password')

  type(password, 'correct horse')
  await settle()
  submitButton(modal).click()
  await settle()

  assert.deepEqual(payloads, [
    { name: 'cli', expiresIn: '90d', currentPassword: 'correct horse' },
  ])
})

test('without the prop the dialog asks for no password and sends none', async () => {
  // An application whose backend does not require it keeps today's payload.
  const { modal, payloads } = await renderPanel()
  assert.equal(modal.querySelector('input[name="current-password"]'), null)

  type(modal.querySelector('input'), 'cli')
  await settle()
  submitButton(modal).click()
  await settle()

  assert.deepEqual(payloads, [{ name: 'cli', expiresIn: '90d' }])
})
