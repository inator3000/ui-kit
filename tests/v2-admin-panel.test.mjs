// The admin pieces as an admin meets them: the users list with its chips and
// per-account actions (the caller's own row cannot be disabled or deleted, a
// reset code is shown once as a link), the invite and registration settings
// that save on change within the server's maximum, an invite the server
// keeps only as a hash (a masked code, no copy, revoked by id), and the
// sign-up form without an invite for open registration.
import assert from './support/assert.mjs'
import test, { after, afterEach } from 'node:test'
import { button, closeDom, loadModule, mount, settle, type } from './support/dom.mjs'

const v2 = await loadModule('/dist/v2.js')
const { AdminInviteSettings, AdminUsersPanel, InviteList, clearToasts, toasts } = v2
const { default: SignUpForm } = await loadModule('/src/v2/components/auth/SignUpForm.vue')
after(closeDom)

let mounted
afterEach(async () => {
  mounted?.unmount()
  mounted = undefined
  clearToasts()
  await settle()
})

const rows = () => [...document.querySelectorAll('[data-admin-user]')]
const rowText = name => document.querySelector(`[data-admin-user="${name}"]`)?.textContent.replace(/\s+/g, ' ').trim()

async function openRowMenu(selector) {
  const row = document.querySelector(selector)
  assert.ok(row, `no row ${selector}`)
  const trigger = row.querySelector('.ik-action-menu__trigger')
  if (!trigger) return []
  trigger.click()
  await settle()
  return [...row.querySelectorAll('[role="menuitem"]')]
}

const labels = items => items.map(item => item.textContent.trim())
// What can be chosen: the items that are not off.
const offered = items => labels(items.filter(item => !item.disabled))

async function choose(items, label) {
  const item = items.find(candidate => candidate.textContent.trim() === label)
  assert.ok(item, `no menu item ${label} in ${labels(items).join(', ')}`)
  item.click()
  await settle()
}

const flush = async () => {
  for (let i = 0; i < 4; i += 1) await settle()
}

function adminRoutes(users) {
  const calls = []
  const list = users.map(user => ({ ...user }))
  const update = (id, change) => {
    const user = list.find(one => one.id === id)
    Object.assign(user, change)
    return { ...user }
  }
  return {
    calls,
    routes: {
      users: async () => list.map(user => ({ ...user })),
      setAdmin: async (user, isAdmin) => (calls.push(['setAdmin', user.id, isAdmin]), update(user.id, { is_admin: isAdmin })),
      disable: async user => (calls.push(['disable', user.id]), update(user.id, { disabled: true })),
      enable: async user => (calls.push(['enable', user.id]), update(user.id, { disabled: false })),
      passwordReset: async user => (calls.push(['passwordReset', user.id]), { code: 'once-only-reset-code', expires: '2099-01-01T00:00:00Z' }),
      remove: async user => calls.push(['remove', user.id]),
    },
  }
}

const JORDAN = { id: 'u1', username: 'jordan', created: '2026-11-01T00:00:00Z', last_seen: '2026-11-13T00:00:00Z', is_admin: true, disabled: false }
const SAM = { id: 'u2', username: 'sam', created: '2026-11-02T00:00:00Z', last_seen: null, is_admin: false, disabled: false }

test('the users list shows who is admin and who is you; your own row\'s disable, delete and reset code are off and say why', async () => {
  const { routes } = adminRoutes([JORDAN, SAM])
  mounted = mount(AdminUsersPanel, { routes, currentUserId: 'u1', canDelete: true })
  await flush()

  assert.equal(rows().length, 2)
  assert.match(rowText('jordan'), /you/)
  assert.match(rowText('jordan'), /admin/)
  assert.match(rowText('sam'), /last seen never/)
  // Your own password changes under Account; a reset code is for someone else.
  const own = await openRowMenu('[data-admin-user="jordan"]')
  assert.deepEqual(offered(own), ['Remove admin'])
  assert.deepEqual(own.filter(item => item.disabled).map(item => item.title), [
    'Your own password: change it under Account → Change password',
    'That’s you: another admin can do this',
    'That’s you: another admin can do this',
  ])
  document.body.click()
  await settle()
  assert.deepEqual(offered(await openRowMenu('[data-admin-user="sam"]')), ['Make admin', 'Reset password', 'Disable', 'Delete'])
})

test('making an account admin and disabling it change its row; disabling asks first', async () => {
  const { routes, calls } = adminRoutes([JORDAN, SAM])
  const asked = []
  const confirm = window.confirm
  window.confirm = message => (asked.push(message), true)
  try {
    mounted = mount(AdminUsersPanel, { routes, currentUserId: 'u1' })
    await flush()
    await choose(await openRowMenu('[data-admin-user="sam"]'), 'Make admin')
    await flush()
    await choose(await openRowMenu('[data-admin-user="sam"]'), 'Disable')
    await flush()
  } finally {
    window.confirm = confirm
  }

  assert.deepEqual(calls, [['setAdmin', 'u2', true], ['disable', 'u2']])
  assert.equal(asked.length, 1)
  assert.match(asked[0], /Disable sam\?/)
  assert.match(rowText('sam'), /admin/)
  assert.match(rowText('sam'), /disabled/)
  assert.deepEqual(offered(await openRowMenu('[data-admin-user="sam"]')), ['Remove admin', 'Enable'])
})

test('removing your own admin role asks first; declined, nothing changes', async () => {
  const { routes, calls } = adminRoutes([JORDAN, { ...SAM, is_admin: true }])
  const asked = []
  const confirm = window.confirm
  window.confirm = message => (asked.push(message), false)
  try {
    mounted = mount(AdminUsersPanel, { routes, currentUserId: 'u1' })
    await flush()
    await choose(await openRowMenu('[data-admin-user="sam"]'), 'Remove admin')
    await flush()
    await choose(await openRowMenu('[data-admin-user="jordan"]'), 'Remove admin')
    await flush()
  } finally {
    window.confirm = confirm
  }

  assert.equal(asked.length, 1, 'another admin\'s role goes without a question')
  assert.match(asked[0], /your own admin role/)
  assert.deepEqual(calls, [['setAdmin', 'u2', false]])
  assert.match(rowText('jordan'), /admin/)
})

test('a reset code is shown once as a link to the reset page', async () => {
  const { routes } = adminRoutes([JORDAN, SAM])
  mounted = mount(AdminUsersPanel, { routes, currentUserId: 'u1', baseUrl: 'https://thing.example' })
  await flush()
  await choose(await openRowMenu('[data-admin-user="sam"]'), 'Reset password')
  await flush()

  const link = document.querySelector('[data-reset-link]')?.textContent
  assert.equal(link, 'https://thing.example/reset-password?code=once-only-reset-code')
  assert.equal(document.querySelector('[data-reset-code]')?.textContent, 'once-only-reset-code')
})

test('a refused change is a toast with the server\'s words, and the row stays', async () => {
  const { routes } = adminRoutes([JORDAN, SAM])
  const refusal = Object.assign(new Error('refused'), {
    status: 409,
    detail: { code: 'last_admin', message: 'This is the instance\'s last admin; make another account an admin first' },
  })
  routes.setAdmin = async () => { throw refusal }
  mounted = mount(AdminUsersPanel, { routes, currentUserId: 'u2' })
  await flush()
  await choose(await openRowMenu('[data-admin-user="jordan"]'), 'Remove admin')
  await flush()

  assert.equal(toasts.length, 1)
  assert.match(rowText('jordan'), /admin/)
})

// The invite lifetime is the server's INVITE_TTL_DAYS: the page has no row
// for it.
test('the settings save on change, and there is no invite lifetime to set', async () => {
  const sent = []
  let stored = { registration_mode: 'invite', invite_creators: 'all' }
  mounted = mount(AdminInviteSettings, {
    routes: {
      settings: async () => ({ ...stored }),
      updateSettings: async changes => (sent.push(changes), (stored = { ...stored, ...changes }), { ...stored }),
    },
  })
  await flush()

  const selects = [...document.querySelectorAll('select')]
  assert.equal(selects.length, 2)
  const [mode, creators] = selects
  const optionTexts = select => [...select.options].filter(option => !option.hidden).map(option => option.textContent.trim())
  assert.deepEqual(optionTexts(mode), ['Invite only', 'Open', 'Closed'])
  assert.doesNotMatch(document.body.textContent, /expire/i)
  const pick = async (select, label) => {
    select.value = [...select.options].find(option => option.textContent.trim() === label).value
    select.dispatchEvent(new window.Event('change'))
    await flush()
  }
  await pick(mode, 'Closed')
  await pick(creators, 'Admins only')

  assert.deepEqual(sent, [{ registration_mode: 'closed' }, { invite_creators: 'admins' }])
  assert.match(document.body.textContent, /Nobody can make an account/)
})

// The Registration page is a page of the Settings dialog like General: its
// sections are headed groups of rows, not cards of their own, each heading
// alone with no line under it. Mounted alone, the two sections keep their card.
test('the Registration page shows its sections as the dialog’s groups; alone they stay cards', async () => {
  const routes = {
    settings: async () => ({ registration_mode: 'invite', invite_creators: 'admins' }),
    updateSettings: async () => assert.fail('no save'),
  }
  const sso = { admin: {
    settings: async () => ({
      configured: true, enabled: true, label: 'Authentik', issuer: 'https://auth.example.org/', client_id: 'thing',
      client_secret_set: true, redirect_uri: 'https://app.test/api/auth/oidc/sso/callback', registration: false,
      password_login: true, password_login_effective: true, password_login_lockout: null, accounts_without_sso: 0, break_glass: false,
    }),
    test: async () => assert.fail('no test'),
  } }
  const headings = selector => [...document.querySelectorAll(selector)].map(heading => heading.textContent.trim())

  mounted = mount(v2.SettingsRegistrationPage, { routes, sso })
  await flush()
  assert.deepEqual(headings('.ik-settings-group__title'), ['Invites and registration', 'Single sign-on'])
  assert.equal(document.querySelectorAll('.ik-card.ik-settings-section').length, 0)
  assert.ok(document.querySelector('select'), 'the registration rows are there')
  assert.equal(document.querySelectorAll('.ik-settings-group__description').length, 0, 'no line under a heading')
  assert.match(document.body.textContent, /Authentik/)
  mounted.unmount()

  mounted = mount(AdminInviteSettings, { routes })
  await flush()
  assert.equal(document.querySelectorAll('.ik-settings-section').length, 1)
  assert.equal(document.querySelectorAll('.ik-settings-group').length, 0)
})

test('an invite kept only as a hash shows its last four characters, offers no copy and is revoked by id', async () => {
  const revoked = []
  mounted = mount(InviteList, {
    invites: [{ id: 'i1', code: '', hint: 'M2QD', note: 'for sam', status: 'unused', created: null, expires: null }],
    baseUrl: 'https://thing.example',
    codePrefix: 'THING',
    onRevoke: invite => revoked.push(invite.id),
  })
  await settle()

  assert.equal(document.querySelector('.ik-invite-code')?.textContent, 'THING-••••-••••-M2QD')
  const items = await openRowMenu('[data-invite-id="i1"]')
  assert.deepEqual(labels(items), ['Revoke'])
  await choose(items, 'Revoke')
  assert.deepEqual(revoked, ['i1'])
})

test('open registration drops the invite field and submits without one', async () => {
  const submitted = []
  mounted = mount(SignUpForm, { showInvite: false, onSubmit: details => submitted.push(details) })
  await settle()

  assert.equal(document.querySelector('input[name="invite"]'), null)
  type(document.querySelector('input[name="username"]'), 'sam')
  type(document.querySelector('input[name="new-password"]'), 'a long enough password')
  await settle()
  button('Create account').click()
  await settle()

  assert.deepEqual(submitted.map(({ invite, username }) => ({ invite, username })), [{ invite: '', username: 'sam' }])
})
