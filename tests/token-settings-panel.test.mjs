import assert from './support/assert.mjs'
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

const token = (id, name, status) => ({
  id, name, prefix: 'tok_', last4: String(id).padStart(4, '0'), created: null, last_used: null, status,
})

/**
 * The panel over a fake server holding `stored`: `revoke` deletes the token
 * there, as backend kit's `DELETE /tokens/{id}` does for any status.
 */
async function renderPanel(stored, props = {}) {
  const server = { tokens: [...stored], deleted: [] }
  const manager = useTokenManager({
    list: async () => server.tokens,
    create: async () => { throw new Error('not used') },
    revoke: async target => {
      server.deleted.push(target.id)
      server.tokens = server.tokens.filter(item => item.id !== target.id)
    },
  })
  // The page loads the manager; the panel only retries.
  await manager.load()
  mounted = mount(TokenSettingsPanel, { manager, ...props })
  await settle()
  return server
}

/** The row's ⋮ menu items, opened the way a user does; `[]` when it is disabled. */
async function openRowMenu(name) {
  const row = [...document.querySelectorAll('tbody tr')].find(tr => tr.textContent.includes(name))
  assert.ok(row, `no row for ${name}`)
  const trigger = row.querySelector('[aria-label="Token actions"]')
  if (!trigger) return []
  trigger.click()
  await settle()
  await new Promise(resolve => setTimeout(resolve, 350))
  await settle()
  return [...document.querySelectorAll('.n-dropdown-option')]
}

function optionLabels(options) {
  return options.map(option => option.textContent.trim())
}

async function choose(options, label) {
  const option = options.find(candidate => candidate.textContent.trim() === label)
  assert.ok(option, `no menu item ${label}`)
  option.querySelector('.n-dropdown-option-body').click()
  await settle()
}

test('an expired token is deleted from the list after typing delete', async () => {
  const server = await renderPanel([token(1, 'deploy bot', 'active'), token(2, 'old script', 'expired')])

  const options = await openRowMenu('old script')
  assert.deepEqual(optionLabels(options), ['Delete'])
  await choose(options, 'Delete')

  const modal = dialog()
  assert.ok(modal, 'the delete dialog did not open')
  assert.match(modal.textContent, /Delete token\?/)
  assert.match(modal.textContent, /has expired and no longer works/)
  assert.doesNotMatch(modal.textContent, /stop working/)
  const submit = button('Delete token', modal)
  assert.ok(submit, 'no Delete token button')

  type(modal.querySelector('input'), 'revoke')
  await settle()
  assert.equal(submit.disabled, true, 'deletable with the revoke word')

  type(modal.querySelector('input'), 'delete')
  await settle()
  submit.click()
  await settle()

  assert.deepEqual(server.deleted, [2])
  assert.equal(dialog(), undefined)
  const names = [...document.querySelectorAll('tbody tr')].map(tr => tr.textContent)
  assert.equal(names.length, 1)
  assert.match(names[0], /deploy bot/)
})

test('the panel asks for its own delete-confirm-word', async () => {
  const server = await renderPanel([token(2, 'old script', 'expired')], { deleteConfirmWord: 'remove' })

  await choose(await openRowMenu('old script'), 'Delete')
  const modal = dialog()
  const submit = button('Delete token', modal)

  type(modal.querySelector('input'), 'delete')
  await settle()
  assert.equal(submit.disabled, true, 'deletable with the default word')

  type(modal.querySelector('input'), 'remove')
  await settle()
  submit.click()
  await settle()
  assert.deepEqual(server.deleted, [2])
})

test('an active token still offers Revoke with its own confirmation', async () => {
  const server = await renderPanel([token(1, 'deploy bot', 'active'), token(2, 'old script', 'expired')])

  const options = await openRowMenu('deploy bot')
  assert.deepEqual(optionLabels(options), ['Revoke'])
  await choose(options, 'Revoke')

  const modal = dialog()
  assert.match(modal.textContent, /Revoke token\?/)
  assert.match(modal.textContent, /will stop working immediately/)
  type(modal.querySelector('input'), 'revoke')
  await settle()
  button('Revoke token', modal).click()
  await settle()

  assert.deepEqual(server.deleted, [1])
})

test('without canRevoke neither an active nor an expired token can be removed', async () => {
  await renderPanel([token(1, 'deploy bot', 'active'), token(2, 'old script', 'expired')], { canRevoke: false })

  assert.deepEqual(await openRowMenu('deploy bot'), [])
  assert.deepEqual(await openRowMenu('old script'), [])
  assert.equal(document.querySelector('[aria-label="Token actions"]'), null)
})
