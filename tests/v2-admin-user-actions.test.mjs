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

const MISAKA = { id: 'u1', username: 'misaka', created: null, last_seen: null, is_admin: true, disabled: false }
const REI = { id: 'u2', username: 'rei', created: null, last_seen: null, is_admin: false, disabled: false }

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

const labels = options => options.filter(option => option.type !== 'divider').map(option => option.label)

test('an app\'s own users list gets the panel\'s row menu: nothing to disable, delete or reset on your own row', async () => {
  const { routes } = serve([MISAKA, REI])
  let actions
  mounted = mount({ setup() { actions = useAdminUserActions({ routes, currentUserId: 'u1', canDelete: true }); return () => null } })
  await settle()

  assert.deepEqual(labels(actions.menu(MISAKA)), ['Remove admin'])
  assert.deepEqual(labels(actions.menu(REI)), ['Make admin', 'Reset password', 'Disable', 'Delete'])
  assert.deepEqual(labels(actions.menu({ ...REI, disabled: true })), ['Make admin', 'Enable', 'Delete'])
})

test('a chosen action runs over the routes, asks first where the panel asks, and the list hears of it', async () => {
  const { routes, calls } = serve([MISAKA, REI])
  const rows = reactive([{ ...MISAKA }, { ...REI }])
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
  assert.match(asked[0], /Disable rei\?/)
  assert.match(asked[1], /Delete rei\?/)
  assert.deepEqual(heard, [['changed', 'u2', true], ['removed', 'u2']])
})

test('a reset code from the app\'s list is shown once, as a link to the reset page and bare', async () => {
  const { routes, calls } = serve([MISAKA, REI])
  let actions
  mounted = mount(ownList(routes, one => { actions = one }))
  await settle()
  assert.equal(document.querySelector('[data-reset-code]'), null, 'nothing before a reset')

  await actions.act('reset', REI)
  await settle()

  assert.deepEqual(calls, [['passwordReset', 'u2']])
  assert.match(document.body.textContent, /Password reset for rei/)
  assert.equal(document.querySelector('[data-reset-link]')?.textContent, 'https://thing.example/reset-password?code=once-only')
  assert.equal(document.querySelector('[data-reset-code]')?.textContent, 'once-only')
  actions.reset.value = null
  await settle()
  assert.equal(document.querySelector('[data-reset-code]'), null, 'gone once closed, never kept')
})

test('a reset code is never asked for on your own account: it points to Account → Change password', async () => {
  const { routes, calls } = serve([MISAKA, REI])
  let actions
  mounted = mount({ setup() { actions = useAdminUserActions({ routes, currentUserId: 'u1' }); return () => null } })
  await settle()
  // A stale menu, or an app that draws its own: the action itself refuses.
  await actions.act('reset', MISAKA)
  await settle()

  assert.deepEqual(calls, [])
  assert.equal(actions.reset.value, null)
  await actions.act('reset', REI)
  assert.deepEqual(calls, [['passwordReset', 'u2']])
})
