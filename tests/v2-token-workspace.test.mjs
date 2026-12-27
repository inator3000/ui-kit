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
const { defineComponent, h, nextTick, ref } = await import('vue')
const { provideWorkspaceScope, WorkspaceScoped } = await loadModule('/src/v2/shell/workspaceScope.ts')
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

// An application whose Settings stay mounted: one manager for all that time,
// under the scaffold's workspace, and a server that lists the workspace's own
// tokens. The page comes and goes (`show`) and is drawn anew on a switch.
function settingsApp({ tokensOf, props = () => ({}), scoped = true }) {
  const active = ref('w-home'), show = ref(true), asked = []
  let manager
  const Settings = defineComponent({
    setup() {
      manager = useTokenManager({
        list: ({ signal }) => {
          const call = { workspace: active.value, signal }
          asked.push(call)
          return new Promise((resolve, reject) => {
            call.answer = () => resolve(tokensOf(call.workspace))
            call.fail = () => reject(new Error('down'))
          })
        },
        create: async () => { throw new Error('unused') },
        revoke: async () => {},
      })
      const tokensPage = () => (show.value ? h(SettingsTokensPage, { manager, ...props(active.value) }) : null)
      return () => (scoped ? h(WorkspaceScoped, null, { default: tokensPage }) : tokensPage())
    },
  })
  mounted = mount(defineComponent({
    setup() {
      if (scoped) provideWorkspaceScope(() => active.value)
      return () => h(Settings)
    },
  }), {})
  return { active, show, asked, answer: async (at = asked.length - 1) => { asked[at].answer(); await settle() } }
}
const names = () => [...document.querySelectorAll('.ik-settings-list-table__row')].map(tr => tr.dataset.rowId)
const own = workspace => [token(workspace === 'w-home' ? '1' : '2', workspace)]

test('after a switch with the page closed it shows the new workspace, never the old one', async () => {
  const app = settingsApp({ tokensOf: own })
  await settle()
  await app.answer()
  assert.deepEqual(names(), ['1'])
  app.show.value = false
  await settle()
  app.active.value = 'w-lab'
  await settle()
  app.show.value = true
  await nextTick()
  assert.deepEqual(names(), [])
  assert.match(document.body.textContent, /Loading tokens/)
  await settle()
  assert.deepEqual(app.asked.map(call => call.workspace), ['w-home', 'w-lab'])
  await app.answer()
  assert.deepEqual(names(), ['2'])
})

test('a switch with the page open loads the new workspace once, and a late answer for the old one is dropped', async () => {
  const app = settingsApp({ tokensOf: own })
  await settle()
  app.active.value = 'w-lab'
  await settle()
  assert.deepEqual(app.asked.map(call => call.workspace), ['w-home', 'w-lab'])
  await app.answer(1)
  await app.answer(0)
  assert.deepEqual(names(), ['2'])
})

test('a new workspace whose tokens cannot be loaded says so and shows no row of the old one', async () => {
  const app = settingsApp({ tokensOf: own })
  await settle()
  await app.answer()
  app.active.value = 'w-lab'
  await settle()
  app.asked[1].fail()
  await settle()
  assert.deepEqual(names(), [])
  assert.match(document.body.textContent, /down/)
})

test('opened again in the same workspace the page keeps its rows and reads them anew', async () => {
  let last4 = '0001'
  const app = settingsApp({ tokensOf: () => [token('1', 'w-home', { last4 })] })
  await settle()
  await app.answer()
  app.show.value = false
  await settle()
  last4 = '0009'
  app.show.value = true
  await settle()
  assert.deepEqual(names(), ['1'])
  await app.answer()
  assert.match(row('1').textContent, /0009/)
})

test('a list of every workspace stays whole across a switch', async () => {
  const every = [token('1', 'w-home'), token('2', 'w-lab')]
  const app = settingsApp({ tokensOf: () => every, props: activeWorkspace => ({ workspaces: WORKSPACES, activeWorkspace }) })
  await settle()
  await app.answer()
  app.active.value = 'w-lab'
  await settle()
  await app.answer()
  assert.deepEqual(names().sort(), ['1', '2'])
  assert.equal(cell('1'), 'Home')
})

test('without a scaffold the page follows its activeWorkspace', async () => {
  const app = settingsApp({ tokensOf: own, props: activeWorkspace => ({ activeWorkspace }), scoped: false })
  await settle()
  await app.answer()
  app.active.value = 'w-lab'
  await settle()
  assert.deepEqual(names(), [])
  await app.answer()
  assert.deepEqual(names(), ['2'])
})
