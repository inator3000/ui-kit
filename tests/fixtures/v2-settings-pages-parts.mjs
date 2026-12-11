// The screens of v2-settings-groups-page.mjs: the kit's pages over pretend
// routes, and the application's own Devices page. General has the
// application's "Default currency" row in its `#rows`; Members has sam,
// whose `can_remove` is false with its reason; `window.calls` is what the
// routes were asked.
import { h } from 'vue'
import { SettingsAccountPage, SettingsGeneralPage, SettingsInvitesPage, SettingsGroup, SettingsMembersPage, SettingsRow, SettingsTokensPage, SettingsUsersPage, useInviteManager, useTokenManager } from '../../dist/v2.js'

const calls = []
window.calls = calls
const day = 86_400_000
const at = days => new Date(Date.now() - days * day).toISOString()
const members = [
  { id: 'm1', username: 'jordan', role: 'owner', joined: at(400), last_seen: at(0), you: true, can_remove: false, reasons: { remove: 'That’s you: leave from General' } },
  { id: 'm2', username: 'sam', role: 'owner', joined: at(300), last_seen: at(2), can_remove: false, can_change_role: false, reasons: { remove: 'The last other owner stays', change_role: 'Only sam can step down' } },
  { id: 'm3', username: 'shinji', role: 'viewer', joined: at(20), last_seen: null },
  { id: 'm4', username: 'casey', role: 'editor', joined: at(60), last_seen: at(5) },
  { id: 'm5', username: 'kaworu', role: 'viewer', joined: at(90), last_seen: at(40) },
]
// Office's people are others; `window.memberDelay[workspace]` holds a
// workspace's answer back that many ms (a slow request).
const officeMembers = [
  { id: 'o1', username: 'gendo', role: 'owner', joined: at(500), last_seen: at(1) },
  { id: 'o2', username: 'fuyutsuki', role: 'editor', joined: at(450), last_seen: at(3) },
]
window.memberDelay = {}
const routesByWorkspace = new Map()
const memberRoutesFor = (workspace) => {
  if (!routesByWorkspace.has(workspace)) {
    const list = workspace === 'office' ? officeMembers : members
    routesByWorkspace.set(workspace, {
      members: async () => {
        await new Promise(resolve => setTimeout(resolve, window.memberDelay[workspace] ?? 0))
        return list.map(one => ({ ...one }))
      },
      setRole: async (member, role) => (calls.push(['setRole', member.id, role]), { ...member, role }),
      remove: async member => calls.push(['remove', member.id]),
      // A server that takes a moment to answer, as a real invite does.
      invite: async (username, role) => {
        calls.push(['invite', username, role])
        await new Promise(resolve => setTimeout(resolve, 300))
        return { id: `new-${calls.length}`, username, role, joined: new Date().toISOString(), last_seen: null }
      },
    })
  }
  return routesByWorkspace.get(workspace)
}
// Users: the server refuses to disable sam (`409`, its message), shinji goes.
// jordan (you) comes with backend-kit 2.3.0's flags and reasons for one's own
// row; kaworu is disabled and comes without flags (an older backend).
const OWN = 'That’s you: another admin can do this'
const userRoutes = {
  users: async () => [
    {
      id: 'u1', username: 'jordan', created: at(900), last_seen: at(0), is_admin: true, disabled: false,
      can_disable: false, can_delete: false, can_change_admin: false, can_reset_password: false,
      reasons: { disable: OWN, delete: OWN, change_admin: OWN, reset_password: 'Your own password: change it under Account → Change password' },
    },
    { id: 'u2', username: 'sam', created: at(600), last_seen: at(1), is_admin: false, disabled: false },
    { id: 'u3', username: 'shinji', created: at(300), last_seen: at(4), is_admin: false, disabled: false },
    { id: 'u4', username: 'kaworu', created: at(200), last_seen: at(90), is_admin: false, disabled: true },
  ],
  setAdmin: async user => user,
  disable: async (user) => {
    calls.push(['disable', user.id])
    if (user.id === 'u2') throw Object.assign(new Error('sam owns data here'), { status: 409 })
    return { ...user, disabled: true }
  },
  enable: async user => user,
  passwordReset: async () => ({ code: 'c', expires: at(-1) }), remove: async () => {},
}

const tokens = [
  { id: 't1', name: 'backup server', prefix: 'tk_', last4: 'a1b2', created: at(30), last_used: at(1), status: 'active', expires: null },
  { id: 't3', name: 'Archive box', prefix: 'tk_', last4: 'e5f6', created: at(200), last_used: at(120), status: 'active', expires: null },
  { id: 't2', name: 'old laptop', prefix: 'tk_', last4: 'c3d4', created: at(300), last_used: at(150), status: 'revoked', expires: null },
  { id: 't4', name: 'ci runner', prefix: 'tk_', last4: 'g7h8', created: at(400), last_used: at(380), status: 'expired', expires: at(10) },
]
const tokenManager = useTokenManager({
  list: async () => tokens.map(one => ({ ...one })),
  create: async () => ({ item: tokens[0], reveal: { token: 'x', meta: {} } }),
  revoke: async token => { calls.push(['revokeToken', token.id]); tokens.find(one => one.id === token.id).status = 'revoked' },
})
const removeToken = async (token) => { calls.push(['removeToken', token.id]); tokens.splice(tokens.findIndex(one => one.id === token.id), 1) }
const invites = [
  { id: 'i1', code: '', hint: 'M2QD', note: 'sam', status: 'unused', created: at(1), expires: at(-6) },
  { id: 'i2', code: '', hint: 'K7Q2', note: '', status: 'expired', created: at(20), expires: at(3) },
  { id: 'i3', code: '', hint: 'HX9A', note: 'shinji', status: 'redeemed', created: at(40), expires: at(30), redeemed_as: 'shinji', redeemed_at: at(35) },
]
const inviteManager = useInviteManager({
  list: async () => invites.map(one => ({ ...one })),
  create: async () => ({ item: null, reveal: { code: 'x', meta: {} } }),
  revoke: async invite => { calls.push(['revokeInvite', invite.id]); invites.splice(invites.findIndex(one => one.id === invite.id), 1) },
})

export function pages(section, state) {
  const name = state.names?.[state.workspace] ?? (state.workspace === 'home' ? 'Home' : 'Office')
  if (section === 'tokens') return h(SettingsTokensPage, { manager: tokenManager, remove: removeToken })
  if (section === 'invites') return h(SettingsInvitesPage, { manager: inviteManager, codePrefix: 'THING' })
  if (section === 'devices') return [h(SettingsGroup, { title: 'Devices', description: `What is plugged in at ${name}.` }), h('p', { id: 'devices' }, 'The workspace’s devices.')]
  if (section === 'account') return h(SettingsAccountPage, { user: { name: 'jordan', email: 'jordan@example.test' } })
  if (section === 'general') {
    return h(SettingsGeneralPage, { workspace: { id: state.workspace, name }, rename: async name => calls.push(['rename', name]), remove: state.removable ? async () => calls.push(['remove']) : undefined, canRename: state.canRename !== false, reasons: { rename: 'The workspace’s owners change it.' } }, {
      rows: () => h(SettingsRow, { label: 'Default currency', description: `The application’s own row for ${name}.` }, () => h('span', { id: 'currency' }, 'EUR')),
      ...(state.groups ? { groups: () => [h(SettingsGroup, { title: 'Warranties' }, () => h(SettingsRow, { label: 'Warranty ends soon' })), h(SettingsGroup, { title: 'Contents' }, () => h(SettingsRow, { label: 'Things' }))] } : {}),
    })
  }
  if (section === 'members') return h(SettingsMembersPage, { routes: memberRoutesFor(state.workspace), workspaceName: name })
  if (section === 'users') return h(SettingsUsersPage, { routes: userRoutes, currentUserId: 'u1' })
  return h('p', { id: `screen-${section}` }, section)
}
