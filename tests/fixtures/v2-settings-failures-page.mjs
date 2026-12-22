// The kit's settings pages in a SettingsDialog over pretend routes that can
// fail, for v2-settings-failures-browser.test.mjs. `window.server` says
// what fails: `failLoad.tokens` / `failLoad.invites` (a list that does not
// load, with its message), `failCreate` (a create refused, its message),
// `failRevoke` (a revoke refused), `failRemove` (a dead token's Delete refused;
// `window.tokens` takes an expired one). `window.calls` is what the routes were
// asked, a token create with its payload, a password change with its body.
// API tokens get the old `requireCurrentPassword` from
// `window.state.tokenPassword` (ignored since 1.68.0); Account's password dialog offers
// the token switch unless `window.state.offerTokens` is false, and says every
// change revokes them with `window.state.revokesTokens`; General's Leave says that the API
// tokens acting in the workspace stop working (`leaveConsequences`).
import { createApp, h, reactive } from 'vue'
import { createRouter, createWebHistory } from 'vue-router'
import {
  ApiError,
  AppScaffold,
  PageRouterView,
  SettingsAccountPage,
  SettingsDialog,
  SettingsGeneralPage,
  SettingsInvitesPage,
  SettingsMembersPage,
  SettingsTokensPage,
  SettingsUsersPage,
  installModalRoutes,
  menuItem,
  modalRoute,
  navIcons,
  settingsSections,
  useInviteManager,
  usePasswordChange,
  useTokenManager,
} from '../../dist/v2.js'

const state = reactive({ offerTokens: true, revokesTokens: false, tokenPassword: undefined, changed: [] })
window.state = state
const server = reactive({ failLoad: { tokens: '', invites: '', members: '', users: '' }, failCreate: '', failRevoke: '', failRemove: '' })
window.server = server
const calls = []
window.calls = calls

const day = 86_400_000
const at = days => new Date(Date.now() - days * day).toISOString()
const tokens = [
  { id: 't1', name: 'backup server', prefix: 'tk_', last4: 'a1b2', created: at(30), last_used: at(1), status: 'active', expires: null },
  { id: 't2', name: 'ci runner', prefix: 'tk_', last4: 'c3d4', created: at(60), last_used: at(2), status: 'active', expires: null },
]
window.tokens = tokens
const invites = [
  { id: 'i1', code: '', hint: 'M2QD', note: 'sam', status: 'unused', created: at(1), expires: at(-6) },
]
const refused = message => Object.assign(new Error(message), { status: 400 })

const tokenManager = useTokenManager({
  list: async () => {
    calls.push(['listTokens'])
    if (server.failLoad.tokens) throw refused(server.failLoad.tokens)
    return tokens.map(one => ({ ...one }))
  },
  create: async (payload) => {
    calls.push(['createToken', { ...payload }])
    if (server.failCreate) throw refused(server.failCreate)
    const item = { id: `t${tokens.length + 1}`, name: payload.name, prefix: 'tk_', last4: 'zz99', created: at(0), last_used: null, status: 'active', expires: null }
    tokens.unshift(item)
    return { item, reveal: { token: 'tk_secret', meta: { name: payload.name } } }
  },
  revoke: async (token) => {
    calls.push(['revokeToken', token.id])
    if (server.failRevoke) throw refused(server.failRevoke)
    tokens.find(one => one.id === token.id).status = 'revoked'
  },
})
async function removeToken(token) {
  calls.push(['removeToken', token.id])
  if (server.failRemove) throw refused(server.failRemove)
  tokens.splice(tokens.findIndex(one => one.id === token.id), 1)
}
const inviteManager = useInviteManager({
  list: async () => {
    calls.push(['listInvites'])
    if (server.failLoad.invites) throw refused(server.failLoad.invites)
    return invites.map(one => ({ ...one }))
  },
  create: async (payload) => {
    calls.push(['createInvite', { ...payload }])
    if (server.failCreate) throw refused(server.failCreate)
    return { item: { id: 'i9', code: 'THING-AAAA-BBBB-CCCC', note: payload.note, status: 'unused', created: at(0), expires: at(-7) }, reveal: { code: 'THING-AAAA-BBBB-CCCC', meta: {} } }
  },
  revoke: async (invite) => {
    calls.push(['revokeInvite', invite.id])
    if (server.failRevoke) throw refused(server.failRevoke)
    invites.splice(invites.findIndex(one => one.id === invite.id), 1)
  },
})
const password = usePasswordChange({ api: { post: async (path, body) => { calls.push(['post', path, body]); return {} } } })

function pages(section) {
  if (section === 'tokens') return h(SettingsTokensPage, { manager: tokenManager, requireCurrentPassword: state.tokenPassword, remove: removeToken })
  if (section === 'invites') return h(SettingsInvitesPage, { manager: inviteManager, codePrefix: 'THING' })
  if (section === 'account') {
    return h(SettingsAccountPage, {
      user: { name: 'jordan', email: 'jordan@example.test' },
      password,
      offerTokenRevocation: state.offerTokens,
      revokesTokens: state.revokesTokens,
      onPasswordChanged: event => state.changed.push(event),
    })
  }
  if (section === 'general') {
    return h(SettingsGeneralPage, {
      workspace: { id: 'home', name: 'Home' },
      rename: async () => {},
      leave: async () => { calls.push(['leave']) },
      leaveConsequences: ['API tokens that act in Home stop working.'],
    })
  }
  if (section === 'members') return h(SettingsMembersPage, { routes: memberRoutes, workspaceName: 'Home' })
  if (section === 'users') return h(SettingsUsersPage, { routes: userRoutes })
  return h('p', section)
}
// As the kit's client throws a refusal: the server's words.
const answered = message => new ApiError(new Response('', { status: 400 }), message, null, 'GET')
const memberRoutes = {
  members: async () => {
    if (server.failLoad.members) throw answered(server.failLoad.members)
    return [{ id: 'm1', username: 'jordan', role: 'owner', joined: at(3), last_seen: at(1), you: true }]
  },
  setRole: async member => member,
  remove: async () => {},
}
const userRoutes = {
  users: async () => {
    if (server.failLoad.users) throw answered(server.failLoad.users)
    return [{ id: 'u1', username: 'jordan', is_admin: true, disabled: false, created: at(3), last_seen: at(1) }]
  },
}

const router = createRouter({
  history: createWebHistory(),
  routes: [
    { path: '/', component: { render: () => h('p', { id: 'page' }, 'page') } },
    modalRoute('/settings/:rest(.*)*', { fallback: '/' }),
  ],
})
installModalRoutes(router)
window.router = router

const sections = [settingsSections.members, settingsSections.users, settingsSections.account, settingsSections.tokens, settingsSections.invites, settingsSections.general]
createApp({
  render: () => h(AppScaffold, {
    authenticated: true,
    brandName: 'Testinator',
    nav: [menuItem('Dashboard', '/', navIcons.dashboard)],
    account: { name: 'jordan' },
    persistSidebar: false,
    pullToRefresh: false,
  }, {
    default: () => [
      h(PageRouterView),
      h(SettingsDialog, { sections, workspaces: [{ id: 'home', name: 'Home' }], activeWorkspace: 'home' }, { default: ({ section }) => pages(section) }),
    ],
  }),
}).use(router).mount('#app')
window.ready = router.isReady().then(() => new Promise(resolve => requestAnimationFrame(() => requestAnimationFrame(resolve))))
