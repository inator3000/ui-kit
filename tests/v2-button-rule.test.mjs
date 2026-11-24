// The kit's rule for a button's look, as the settings screens render it
// (Button.vue documents the rule and the `ik-button--{variant}` /
// `ik-button--{tone}` classes that carry it): a row's main action that
// changes or adds something is soft; whatever stands beside it is quiet; at
// most one framed button (soft or primary) in a row; a destructive action in
// a row (Remove, Unlink, Leave, Delete) is quiet in the danger tone, and an
// irreversible one still asks first; a dialog has one primary.
import assert from './support/assert.mjs'
import test, { after, afterEach } from 'node:test'
import { closeDom, loadModule, mount, settle } from './support/dom.mjs'

const { createApp, h } = await import('vue')
const { createMemoryHistory, createRouter } = await import('vue-router')
const { default: SettingsAccountPage } = await loadModule('/src/v2/components/SettingsAccountPage.vue')
const { default: SettingsGeneralPage } = await loadModule('/src/v2/components/SettingsGeneralPage.vue')
const { default: InviteRevealModal } = await loadModule('/src/v2/components/InviteRevealModal.vue')
const { default: ConfirmHost } = await loadModule('/src/v2/components/ConfirmHost.vue')
const { default: NotificationPreferences } = await loadModule('/src/v2/notifications/NotificationPreferences.vue')
const { usePasswordChange } = await loadModule('/src/v2/composables/usePasswordChange.ts')
const { useAvatarUpload } = await loadModule('/src/v2/avatars/avatars.ts')
after(closeDom)

let mounted
afterEach(async () => {
  mounted?.unmount()
  mounted = undefined
  await settle()
  document.body.innerHTML = ''
})

/** The look a rendered button carries: its variant and its tone. */
function look(element) {
  assert.ok(element, 'the button is rendered')
  const of = names => names.find(name => element.classList.contains(`ik-button--${name}`))
  return `${of(['primary', 'soft', 'quiet'])} ${of(['neutral', 'danger'])}`
}

const words = element => element.textContent.replace(/\s+/g, ' ').trim()

/** The settings row labelled `label` (the n-th when several are). */
function row(label, index = 0) {
  const rows = [...document.querySelectorAll('.ik-settings-row')]
    .filter(candidate => words(candidate.querySelector('.ik-settings-row__label')) === label)
  assert.ok(rows[index], `a row labelled ${label}`)
  return rows[index]
}

/** The button or button-looking link named `label` in `scope`. */
function control(label, scope) {
  return [...scope.querySelectorAll('.ik-button')].find(candidate => words(candidate) === label)
}

/** Every row on screen has at most one framed (soft or primary) button. */
function assertOneFramedPerRow() {
  for (const each of document.querySelectorAll('.ik-settings-row')) {
    // A row's closed dialog (the avatar's crop) is not part of the row on screen.
    const framed = [...each.querySelectorAll('.ik-button--soft, .ik-button--primary')]
      .filter(button => !button.closest('dialog'))
      .map(words)
    assert.ok(framed.length <= 1, `"${words(each.querySelector('.ik-settings-row__label'))}" frames ${framed.join(', ')}`)
  }
}

const authentik = { slug: 'authentik', label: 'Authentik', start_url: '/api/auth/oidc/authentik/start' }
const github = { slug: 'github', label: 'GitHub', start_url: '/api/auth/oidc/github/start' }
const linked = {
  id: 'id-1', provider: 'authentik', label: 'Authentik', email: 'misaka@idp.test',
  created_at: '2026-11-20T10:00:00Z', last_login_at: null, can_unlink: true,
}
const sso = {
  methods: async () => ({
    has_password: true, password_login_instance: true, can_remove_password: true,
    identities: [linked], linkable: [github],
  }),
  link: async () => ({ authorize_url: 'https://idp.test/authorize' }),
  unlink: async () => { throw new Error('not in this test') },
  removePassword: async () => { throw new Error('not in this test') },
}
const transport = { request: async () => undefined }

/** The account page reads the route (a callback's ?sso_linked=). */
async function mountAccount(props) {
  const router = createRouter({ history: createMemoryHistory(), routes: [{ path: '/:rest(.*)*', component: { render: () => null } }] })
  await router.push('/settings/account')
  const root = document.createElement('div')
  document.body.append(root)
  const app = createApp({ render: () => h(SettingsAccountPage, props) })
  app.use(router)
  app.mount(root)
  for (let i = 0; i < 3; i += 1) await settle()
  return app
}

test('Account: Change and Change password are soft; Remove, Unlink and the password Remove are quiet and red', async () => {
  mounted = await mountAccount({
    user: { name: 'misaka', email: 'misaka@example.com' },
    password: usePasswordChange({ api: transport }),
    avatar: useAvatarUpload({ api: transport }),
    avatarUrl: '/api/avatars/u1/abcdef0123456789',
    sso,
  })

  const profile = row('misaka')
  assert.equal(look(control('Change', profile)), 'soft neutral')
  assert.equal(look(control('Remove', profile)), 'quiet danger')
  assert.equal(look(control('Change password', row('Password', 0))), 'soft neutral')

  assert.equal(look(control('Unlink', row('Authentik'))), 'quiet danger')
  assert.equal(look(control('Link', row('GitHub'))), 'soft neutral')
  assert.equal(look(control('Remove', row('Password', 1))), 'quiet danger')
  assertOneFramedPerRow()
})

test('Account: Unlink still asks for the password before it acts', async () => {
  mounted = await mountAccount({ user: { name: 'misaka' }, sso })
  control('Unlink', row('Authentik')).click()
  await settle()
  assert.match(words(document.querySelector('dialog[open]')), /Unlink Authentik/)
})

test('Workspace general: Leave and Delete are quiet and red, and still ask first', async () => {
  const done = []
  mounted = mount({
    render: () => [
      h(SettingsGeneralPage, {
        workspace: { id: 'w1', name: 'Home' },
        rename: async () => undefined,
        leave: async () => { done.push('leave') },
        remove: async () => { done.push('delete') },
      }),
      h(ConfirmHost),
    ],
  })
  await settle()
  const leave = control('Leave workspace', row('Leave workspace'))
  const remove = control('Delete workspace', row('Delete workspace'))
  assert.equal(look(leave), 'quiet danger')
  assert.equal(look(remove), 'quiet danger')
  assertOneFramedPerRow()

  for (const [button, question] of [[leave, /Leave Home\?/], [remove, /Delete Home\?/]]) {
    button.click()
    await settle()
    const asked = document.querySelector('dialog[open]')
    assert.match(words(asked), question)
    control('Cancel', asked).click()
    await new Promise(resolve => setTimeout(resolve, 300))
    await settle()
  }
  assert.deepEqual(done, [], 'nothing is left or deleted before the answer')
})

function ntfyApi() {
  const state = {
    events: [],
    channels: [{ key: 'inbox', label: 'In app', available: true }, { key: 'ntfy', label: 'ntfy', available: true }],
    quiet_hours: { from: null, to: null, time_zone: 'Europe/Kyiv' },
    ntfy: { url: 'https://ntfy.example.com/things', token_set: true },
  }
  return { get: async () => state, put: async () => state, post: async () => ({ sent: true, error: null }) }
}

test('Notifications → ntfy: Generate is soft, Remove token quiet and red, Open and Send test quiet beside Save', async () => {
  mounted = mount(NotificationPreferences, { api: ntfyApi() })
  for (let i = 0; i < 3; i += 1) await settle()
  const group = document.querySelector('.ik-notification-prefs__topic')?.closest('.ik-settings-group')
  assert.ok(group, 'the ntfy group')
  assert.equal(look(control('Generate topic', group)), 'soft neutral')
  assert.equal(look(control('Remove token', group)), 'quiet danger')
  assert.equal(look(control('Open', group)), 'quiet neutral')
  assert.equal(look(control('Send test', group)), 'quiet neutral')
  assertOneFramedPerRow()
})

test('the invite reveal has one primary, Done; the copy buttons are soft', async () => {
  mounted = mount(InviteRevealModal, { code: 'ABCD-EFGH', meta: {}, baseUrl: 'https://things.example.com' })
  await settle()
  const box = document.querySelector('dialog')
  // The Modal's own discard question is not on screen while the dialog is.
  const primaries = [...box.querySelectorAll('.ik-button--primary')].filter(each => !each.closest('.ik-confirm'))
  assert.deepEqual(primaries.map(words), ['Done'])
  assert.equal(look(box.querySelector('[aria-label="Copy code"]')), 'soft neutral')
})
