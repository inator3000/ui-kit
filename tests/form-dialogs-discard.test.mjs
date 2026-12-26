// The kit's own form dialogs ask before typed text goes, as an application's
// form in a `Modal` with `dirty` does; untouched they close at once.
import assert from './support/assert.mjs'
import test, { after, afterEach } from 'node:test'
import { button, closeDom, loadModule, mount, pressEscape, settle, type } from './support/dom.mjs'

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

const segment = text => [...form().querySelectorAll('[role="radio"]')].find(one => one.textContent.trim() === text)
/** Picks another option of a native `<select>`, by its label. */
function pick(label, option) {
  const list = form().querySelector(`select[aria-label="${label}"]`)
  list.value = [...list.options].find(one => one.textContent.trim() === option).value
  list.dispatchEvent(new window.Event('change', { bubbles: true }))
}
/** Waits for the form's way out, a transition. */
async function gone() {
  for (let i = 0; form() && i < 40; i++) await new Promise(resolve => setTimeout(resolve, 25))
  return !form()
}

/** What a member's invite gets back: nothing yet. */
const answer = new Promise(() => {})

const dialogs = {
  'Change password': {
    async open() {
      const passwords = v2.usePasswordChange({ change: async () => {} })
      mounted = mount(v2.PasswordChangeButton, { manager: passwords, offerTokenRevocation: true })
      button('Change password').click()
    },
    field: 'input[name="current-password"]',
    choices: { 'the API tokens too': () => form().querySelector('input[role="switch"]').click() },
  },
  'New API token': {
    async open() {
      mounted = mount(v2.CreateTokenModal, {
        scopeOptions: [['all', 'Everything'], ['read', 'Read only']],
        workspaces: [{ id: 'home', name: 'Home' }, { id: 'work', name: 'Work' }],
        activeWorkspace: 'home',
      })
    },
    field: 'input[name="token-name"]',
    choices: {
      'another expiry': () => segment('7 days').click(),
      'another access': () => segment('Read only').click(),
      'another workspace': () => pick('Token workspace', 'Work'),
    },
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
    choices: {
      'another role': () => pick('Role', 'Viewer'),
      'another time to expire': () => pick('Expires after', '1 day'),
    },
  },
  'Select by login': {
    async open() {
      const items = [{ id: 1, login: 'anna' }, { id: 2, login: 'boris' }]
      mounted = mount(v2.BatchRunner, { items, selected: [1], action: null, actions: [], showSelectByLogin: true })
      await settle()
      document.querySelector('button[aria-label="Paste logins"]').click()
    },
    field: 'textarea',
  },
  'a member\'s invite': {
    async open() {
      const routes = { list: async () => [], invite: () => answer, setRole: async () => {}, remove: async () => {} }
      mounted = mount(v2.SettingsMembersPage, { routes, workspaceName: 'Home' })
      await settle()
      ;(button('Invite member') ?? button('+ Invite member')).click()
    },
    field: 'input[placeholder="casey"]',
    choices: { 'another role': () => [...form().querySelectorAll('[role="radio"]')].find(one => one.getAttribute('aria-checked') === 'false').click() },
  },
}

for (const [name, { open, field, choices = {} }] of Object.entries(dialogs)) {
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
    assert.ok(await gone())
  })

  for (const [choice, choose] of Object.entries(choices)) {
    test(`${name}: with ${choice} chosen, Cancel asks`, async () => {
      await open()
      await settle()
      choose()
      await settle()
      button('Cancel', form()).click()
      await settle()
      assert.ok(question(), 'asks')
    })
  }
}

test('a member\'s invite stays open while its request is out', async () => {
  const { open, field } = dialogs['a member\'s invite']
  await open()
  await settle()
  type(form().querySelector(field), 'casey')
  await settle()
  button('Invite', form()).click()
  await settle()
  pressEscape()
  form().dispatchEvent(new window.Event('cancel', { cancelable: true }))
  form().querySelector('button[aria-label="Close"]')?.click()
  await settle()
  assert.equal(question(), undefined, 'nothing to discard while it is sent')
  assert.equal(await gone(), false, 'still open')
})

test('a workspace\'s invite with its link made closes at once', async () => {
  const { open, field } = dialogs['a workspace\'s invite']
  await open()
  await settle()
  type(form().querySelector(field), 'for casey')
  await settle()
  button('Create link', form()).click()
  await settle()
  button('Done', form()).click()
  await settle()
  assert.equal(question(), undefined)
  assert.ok(await gone())
})
