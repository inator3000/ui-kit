// The kit's own form dialogs ask before typed text goes, as an application's
// form in a `Modal` with `dirty` does; untouched they close at once.
import assert from './support/assert.mjs'
import test, { after, afterEach } from 'node:test'
import { button, closeDom, loadModule, mount, settle, type } from './support/dom.mjs'

const v2 = await loadModule('/src/v2/index.ts')
const { default: WorkspaceInviteDialog } = await loadModule('/src/v2/workspaces/WorkspaceInviteDialog.vue')
const { h, ref } = await import('vue')
after(closeDom)

let mounted
afterEach(async () => {
  mounted?.unmount()
  mounted = undefined
  await settle()
  document.body.innerHTML = ''
})

const form = () => document.querySelector('dialog.ik-modal[open]')
const question = () => [...document.querySelectorAll('dialog[open]')].find(one => one.textContent.includes('Discard changes?') && one !== form())

const dialogs = {
  'Change password': {
    async open() {
      const passwords = v2.usePasswordChange({ change: async () => {} })
      mounted = mount(v2.PasswordChangeButton, { manager: passwords })
      button('Change password').click()
    },
    field: 'input[name="current-password"]',
  },
  'New API token': {
    async open() { mounted = mount(v2.CreateTokenModal, {}) },
    field: 'input[name="token-name"]',
  },
  'Generate invite': {
    async open() { mounted = mount(v2.GenerateInviteModal, {}) },
    field: 'input[name="invite-note"]',
  },
  'a workspace\'s invite': {
    async open() {
      const show = ref(true)
      mounted = mount({ render: () => h(WorkspaceInviteDialog, { show: show.value, 'onUpdate:show': (value) => { show.value = value }, workspaceName: 'Home', create: async () => ({ code: 'c' }) }) })
    },
    field: 'input[aria-label="Note"]',
  },
  'a member\'s invite': {
    async open() {
      const routes = { list: async () => [], invite: async () => ({}), setRole: async () => {}, remove: async () => {} }
      mounted = mount(v2.SettingsMembersPage, { routes, workspaceName: 'Home' })
      await settle()
      ;(button('Invite member') ?? button('+ Invite member')).click()
    },
    field: 'input[placeholder="casey"]',
  },
}

for (const [name, { open, field }] of Object.entries(dialogs)) {
  test(`${name}: Cancel with something typed asks first`, async () => {
    await open()
    await settle()
    assert.ok(form(), 'the dialog opened')
    type(form().querySelector(field), 'typed')
    await settle()
    button('Cancel', form()).click()
    await settle()
    assert.ok(question(), 'asks')
    assert.equal(form().querySelector(field).value, 'typed', 'still there')
  })

  test(`${name}: untouched, Cancel closes it at once`, async () => {
    await open()
    await settle()
    button('Cancel', form()).click()
    await settle()
    assert.equal(question(), undefined)
    // Its way out is a transition.
    for (let i = 0; form() && i < 40; i++) await new Promise(resolve => setTimeout(resolve, 25))
    assert.equal(form(), null)
  })
}
