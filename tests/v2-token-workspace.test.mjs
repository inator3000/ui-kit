import assert from './support/assert.mjs'
import test, { after, afterEach } from 'node:test'
import { button, closeDom, loadModule, mount, settle, type } from './support/dom.mjs'

// Settings → Account → API tokens with the account's workspaces
// (backend-kit 2.22.0: `POST /tokens` takes `workspaceId`, and the list can
// span every workspace): the create dialog asks which workspace a token acts
// in, the one the user is in preselected, and the list names each token's
// workspace in a Workspace column, "a workspace you left" for one the
// account no longer has. Without workspaces nothing changes, and an
// application's own `#column` keeps its place.
const { default: SettingsTokensPage } = await loadModule('/src/v2/components/SettingsTokensPage.vue')
const { default: CreateTokenModal } = await loadModule('/src/v2/components/CreateTokenModal.vue')
const { useTokenManager } = await loadModule('/src/v2/composables/useCredentialManager.ts')
const { h } = await import('vue')
after(closeDom)

let mounted
afterEach(async () => {
  mounted?.unmount()
  mounted = undefined
  await settle()
  document.body.innerHTML = ''
})

const WORKSPACES = [
  { id: 'w-home', name: 'Home' },
  { id: 'w-lab', name: 'Lab' },
]
const token = (id, workspace_id, extra = {}) => ({
  id, name: `token ${id}`, prefix: 'tk_', last4: id.padStart(4, '0'),
  created: '2026-11-01T09:00:00Z', last_used: null, status: 'active',
  expires: null, workspace_id, ...extra,
})

async function page(props = {}, tokens = [], slots) {
  const payloads = []
  const manager = useTokenManager({
    list: async () => tokens,
    create: async payload => {
      payloads.push(payload)
      const item = token('new', payload.workspaceId ?? null, { name: payload.name })
      return { item, reveal: { token: 'tk_secret', meta: { name: item.name, expires: null } } }
    },
    revoke: async () => {},
  })
  mounted = mount(slots ? { render: () => h(SettingsTokensPage, { manager, ...props }, slots) } : SettingsTokensPage, slots ? {} : { manager, ...props })
  await settle()
  return { payloads }
}

const dialog = () => document.querySelector('dialog.ik-modal[open]') ?? undefined
const headers = () => [...document.querySelectorAll('.ik-settings-list-table thead th')].map(th => th.textContent.trim())
const row = id => document.querySelector(`.ik-settings-list-table__row[data-row-id="${id}"]`)
const cell = id => row(id).querySelector('.ik-settings-list-table__access')?.textContent.trim()

async function openCreate() {
  button('+ Create token').click()
  await settle()
  const modal = dialog()
  assert.ok(modal, 'the create dialog did not open')
  return modal
}
async function create(modal, name = 'cli') {
  type(modal.querySelector('input[name="token-name"]'), name)
  await settle()
  button('Create token', modal).click()
  await settle()
}
const workspaceSelect = modal => modal.querySelector('select[aria-label="Token workspace"]')

test('the dialog preselects the workspace the user is in and sends it', async () => {
  const { payloads } = await page({ workspaces: WORKSPACES, activeWorkspace: 'w-lab' })
  const modal = await openCreate()
  const select = workspaceSelect(modal)
  assert.ok(select, 'no workspace select')
  assert.deepEqual([...select.options].map(option => option.textContent.trim()), ['Home', 'Lab'])
  assert.equal(select.selectedOptions[0].textContent.trim(), 'Lab')
  await create(modal)
  assert.deepEqual(payloads, [{ name: 'cli', expiresIn: '90d', workspaceId: 'w-lab' }])
})

test('the user can mint for another of their workspaces', async () => {
  const { payloads } = await page({ workspaces: WORKSPACES, activeWorkspace: 'w-lab' })
  const modal = await openCreate()
  const select = workspaceSelect(modal)
  select.selectedIndex = [...select.options].findIndex(option => option.textContent.trim() === 'Home')
  select.dispatchEvent(new window.Event('change', { bubbles: true }))
  await settle()
  await create(modal)
  assert.deepEqual(payloads.map(payload => payload.workspaceId), ['w-home'])
})

test('without workspaces the dialog asks nothing and sends no workspace', async () => {
  const { payloads } = await page()
  const modal = await openCreate()
  assert.equal(workspaceSelect(modal), null)
  await create(modal)
  assert.deepEqual(payloads, [{ name: 'cli', expiresIn: '90d' }])
})

test('one workspace needs no question, but the token is still minted for it', async () => {
  const payloads = []
  mounted = mount(CreateTokenModal, { workspaces: [WORKSPACES[0]], activeWorkspace: 'w-home', onSubmit: payload => payloads.push(payload) })
  await settle()
  const modal = dialog()
  assert.equal(workspaceSelect(modal), null)
  await create(modal)
  assert.deepEqual(payloads, [{ name: 'cli', expiresIn: '90d', workspaceId: 'w-home' }])
})

test('an active workspace not among them falls back to the first', async () => {
  const payloads = []
  mounted = mount(CreateTokenModal, { workspaces: WORKSPACES, activeWorkspace: 'w-gone', onSubmit: payload => payloads.push(payload) })
  await settle()
  await create(dialog())
  assert.deepEqual(payloads.map(payload => payload.workspaceId), ['w-home'])
})

test('the list names each token\'s workspace, and one the account left', async () => {
  await page({ workspaces: WORKSPACES, activeWorkspace: 'w-home' }, [
    token('1', 'w-home'),
    token('2', 'w-lab'),
    token('3', 'w-left'),
  ])
  assert.deepEqual(headers(), ['Name', 'ID', 'Last used', 'Expires', 'Workspace', 'Actions'])
  assert.deepEqual(['1', '2', '3'].map(cell), ['Home', 'Lab', 'a workspace you left'])
  // A row's details say it too.
  row('2').click()
  await settle()
  assert.match(document.querySelector('.ik-settings-list-detail__meta').textContent, /acts in Lab/)
})

test('without workspaces the list keeps its Created column', async () => {
  await page({}, [token('1', 'w-home')])
  assert.deepEqual(headers(), ['Name', 'ID', 'Last used', 'Expires', 'Created', 'Actions'])
})

test('tokens that name no workspace get no Workspace column', async () => {
  await page({ workspaces: WORKSPACES }, [token('1', undefined)])
  assert.ok(headers().includes('Created'), headers().join(' | '))
  assert.ok(!headers().includes('Workspace'), headers().join(' | '))
})

test('an application\'s own #column keeps its place over the kit\'s', async () => {
  await page({ workspaces: WORKSPACES, columnLabel: 'Access' }, [token('1', 'w-home')], {
    column: ({ token: item }) => `own ${item.id}`,
  })
  assert.deepEqual(headers(), ['Name', 'ID', 'Last used', 'Expires', 'Access', 'Actions'])
  assert.equal(cell('1'), 'own 1')
  // Nor do the kit's workspace words creep in elsewhere: the details and the search.
  row('1').click()
  await settle()
  assert.doesNotMatch(document.querySelector('.ik-settings-list-detail__meta').textContent, /acts in/)
  type(document.querySelector('input[aria-label="Search name or ID"]'), 'home')
  await settle()
  assert.equal(document.querySelectorAll('.ik-settings-list-table__row').length, 0)
})

test('on a phone the workspace is the row\'s second line', async () => {
  window.happyDOM.setViewport({ width: 390, height: 844 })
  try {
    await page({ workspaces: WORKSPACES }, [token('1', 'w-lab')])
    assert.ok(!headers().includes('Workspace'), headers().join(' | '))
    assert.equal(row('1').querySelector('.ik-settings-list-table__sub').textContent.trim(), 'tk_••••0001 · Lab')
  } finally {
    window.happyDOM.setViewport({ width: 1024, height: 768 })
  }
})

test('the search finds a token by its workspace', async () => {
  await page({ workspaces: WORKSPACES }, [token('1', 'w-home'), token('2', 'w-lab')])
  type(document.querySelector('input[aria-label="Search name or ID"]'), 'lab')
  await settle()
  assert.deepEqual([...document.querySelectorAll('.ik-settings-list-table__row')].map(one => one.dataset.rowId), ['2'])
})
