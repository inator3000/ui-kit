// An application's own users list (a table with search and paging, not the
// kit's card) offers what AdminUsersPanel's ⋮ offers, through the same
// pieces: `useAdminUserActions` gives a row its menu and runs what is
// chosen over the `/admin` routes (your own row cannot be disabled or
// deleted, disabling asks first, the list hears of every change), and
// `PasswordResetRevealModal` shows a reset code once, as a link.
import assert from './support/assert.mjs'
import test, { after, afterEach } from 'node:test'
import { closeDom, loadModule, mount, settle } from './support/dom.mjs'

// After the DOM: Vue reads `document` when it is first imported.
const { h, reactive } = await import('vue')

const v2 = await loadModule('/dist/v2.js')
const { useAdminUserActions, PasswordResetRevealModal, clearToasts } = v2
after(closeDom)

let mounted
afterEach(async () => {
  mounted?.unmount()
  mounted = undefined
  clearToasts()
  await settle()
})

const JORDAN = { id: 'u1', username: 'jordan', created: null, last_seen: null, is_admin: true, disabled: false }
const SAM = { id: 'u2', username: 'sam', created: null, last_seen: null, is_admin: false, disabled: false }

function serve(users) {
  const calls = []
  const update = (id, change) => ({ ...users.find(one => one.id === id), ...change })
  return {
    calls,
    routes: {
      users: async () => users,
      setAdmin: async (user, isAdmin) => (calls.push(['setAdmin', user.id, isAdmin]), update(user.id, { is_admin: isAdmin })),
      disable: async user => (calls.push(['disable', user.id]), update(user.id, { disabled: true })),
      enable: async user => (calls.push(['enable', user.id]), update(user.id, { disabled: false })),
      passwordReset: async user => (calls.push(['passwordReset', user.id]), { code: 'once-only', expires: '2099-01-01T00:00:00Z' }),
      remove: async user => calls.push(['remove', user.id]),
    },
  }
}

// The app's list: its own rows, the kit's actions, the kit's reveal under them.
function ownList(routes, expose) {
  return {
    setup() {
      const actions = useAdminUserActions({ routes, currentUserId: 'u1' })
      expose(actions)
      return () => h('div', [
        h(PasswordResetRevealModal, { reset: actions.reset.value, baseUrl: 'https://thing.example', onClose: () => { actions.reset.value = null } }),
      ])
    },
  }
}

// Each action with the reason it is off for, or null where it can be chosen.
const state = options => options.filter(option => option.type !== 'divider').map(option => [option.label, option.disabled ? option.reason ?? '' : null])

test('an app\'s own users list gets the panel\'s row menu: every action is there; your own row\'s disable, delete and reset code are off with backend-kit\'s words', async () => {
  const { routes } = serve([JORDAN, SAM])
  let actions
  mounted = mount({ setup() { actions = useAdminUserActions({ routes, currentUserId: 'u1', canDelete: true }); return () => null } })
  await settle()

  const OWN = 'That’s you: another admin can do this'
  assert.deepEqual(state(actions.menu(JORDAN)), [
    ['Remove admin', null],
    ['Reset password', 'Your own password: change it under Account → Change password'],
    ['Disable', OWN],
    ['Delete', OWN],
  ])
  assert.deepEqual(state(actions.menu(SAM)), [['Make admin', null], ['Reset password', null], ['Disable', null], ['Delete', null]])
  assert.deepEqual(state(actions.menu({ ...SAM, disabled: true })), [
    ['Make admin', 'Enable the account first'],
    ['Reset password', 'Enable the account first'],
    ['Enable', null],
    ['Delete', null],
  ])
})

test('the row\'s own flags and reasons come first: the server\'s words over the kit\'s, a flag the server leaves on stays on', async () => {
  const { routes } = serve([JORDAN, SAM])
  let actions
  mounted = mount({ setup() { actions = useAdminUserActions({ routes, currentUserId: 'u1' }); return () => null } })
  await settle()

  const last = 'The instance’s last admin: make another account an admin first'
  assert.deepEqual(state(actions.menu({ ...JORDAN, can_change_admin: false, can_disable: false, can_reset_password: false, reasons: { change_admin: last, disable: last, reset_password: 'Not yours to reset' } })), [
    ['Remove admin', last],
    ['Reset password', 'Not yours to reset'],
    ['Disable', last],
  ])
  assert.deepEqual(state(actions.menu({ ...SAM, can_disable: false })), [['Make admin', null], ['Reset password', null], ['Disable', 'Not allowed']])
  // A disabled account: the server's flag decides; the kit's "Enable the account first" is only for a row without one.
  assert.deepEqual(state(actions.menu({ ...SAM, disabled: true, can_change_admin: true, can_reset_password: true, can_disable: true })), [['Make admin', null], ['Reset password', null], ['Enable', null]])
  assert.deepEqual(state(actions.menu({ ...SAM, disabled: true })), [['Make admin', 'Enable the account first'], ['Reset password', 'Enable the account first'], ['Enable', null]])
  // Your own row stays guarded even when an older server leaves its flags on.
  assert.deepEqual(state(actions.menu({ ...JORDAN, can_change_admin: true, can_reset_password: true, can_disable: true })), [
    ['Remove admin', null],
    ['Reset password', 'Your own password: change it under Account → Change password'],
    ['Disable', 'That’s you: another admin can do this'],
  ])
})

test('your own row\'s disable and delete chosen anyway (an app\'s own list) ask nothing and say why', async () => {
  const { routes, calls } = serve([JORDAN, SAM])
  let actions
  mounted = mount({ setup() { actions = useAdminUserActions({ routes, currentUserId: 'u1', canDelete: true }); return () => null } })
  await settle()
  await actions.act('disable', JORDAN)
  await actions.act('delete', JORDAN)
  await settle()
  assert.deepEqual(calls, [])
  assert.deepEqual(v2.toasts.map(toast => toast.text), ['That’s you: another admin can do this', 'That’s you: another admin can do this'])
})

test('a chosen action runs over the routes, asks first where the panel asks, and the list hears of it', async () => {
  const { routes, calls } = serve([JORDAN, SAM])
  const rows = reactive([{ ...JORDAN }, { ...SAM }])
  const heard = []
  const asked = []
  const confirm = window.confirm
  window.confirm = message => (asked.push(message), true)
  let actions
  try {
    mounted = mount({ setup() { actions = useAdminUserActions({ routes, currentUserId: 'u1', canDelete: true, changed: user => heard.push(['changed', user.id, user.disabled]), removed: user => heard.push(['removed', user.id]) }); return () => null } })
    await settle()
    await actions.act('disable', rows[1])
    await actions.act('delete', rows[1])
  } finally {
    window.confirm = confirm
  }

  assert.deepEqual(calls, [['disable', 'u2'], ['remove', 'u2']])
  assert.equal(asked.length, 2)
  assert.match(asked[0], /Disable sam\?/)
  assert.match(asked[1], /Delete sam\?/)
  assert.deepEqual(heard, [['changed', 'u2', true], ['removed', 'u2']])
})

test('a reset code from the app\'s list is shown once, as a link to the reset page and bare', async () => {
  const { routes, calls } = serve([JORDAN, SAM])
  let actions
  mounted = mount(ownList(routes, one => { actions = one }))
  await settle()
  assert.equal(document.querySelector('[data-reset-code]'), null, 'nothing before a reset')

  await actions.act('reset', SAM)
  await settle()

  assert.deepEqual(calls, [['passwordReset', 'u2']])
  assert.match(document.body.textContent, /Password reset for sam/)
  assert.equal(document.querySelector('[data-reset-link]')?.textContent, 'https://thing.example/reset-password?code=once-only')
  assert.equal(document.querySelector('[data-reset-code]')?.textContent, 'once-only')
  actions.reset.value = null
  await settle()
  assert.equal(document.querySelector('[data-reset-code]'), null, 'gone once closed, never kept')
})

test('a reset code is never asked for on your own account: it points to Account → Change password', async () => {
  const { routes, calls } = serve([JORDAN, SAM])
  let actions
  mounted = mount({ setup() { actions = useAdminUserActions({ routes, currentUserId: 'u1' }); return () => null } })
  await settle()
  // A stale menu, or an app that draws its own: the action itself refuses.
  await actions.act('reset', JORDAN)
  await settle()

  assert.deepEqual(calls, [])
  assert.equal(actions.reset.value, null)
  await actions.act('reset', SAM)
  assert.deepEqual(calls, [['passwordReset', 'u2']])
})
