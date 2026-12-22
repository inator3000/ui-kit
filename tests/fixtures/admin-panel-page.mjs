// The admin users list and an invite list with a hashed invite, side by
// side in one column as Settings → Admin shows them, for
// admin-panel-browser.test.mjs: an admin, a disabled account with a long
// name, a plain one; one invite kept only as a hash
// (`THING-••••-••••-K7Q2`). The list answers at once, a row's action after
// 80 ms: long enough for the browser to take the focus off the row's ⋮,
// which is off meanwhile. `window.adminPanel` turns the API tokens question
// on (`askTokens`), has the actions refused (`refuse`) and holds their
// answers (`hold`) until `window.answerHeld()`, for a test that looks at the
// row meanwhile: 80 ms go by unseen on a loaded machine.
import { createApp, h, reactive } from 'vue'
import { AdminUsersPanel, installInputModality, InviteList } from '../../dist/v2.js'

installInputModality()

const users = [
  { id: 'u1', username: 'jordan', created: '2026-11-01T00:00:00Z', last_seen: '2026-11-13T00:00:00Z', is_admin: true, disabled: false },
  { id: 'u2', username: 'a-rather-long-username-that-will-not-fit-a-phone', created: '2026-11-02T00:00:00Z', last_seen: null, is_admin: true, disabled: true },
  { id: 'u3', username: 'sam', created: '2026-11-03T00:00:00Z', last_seen: '2026-11-12T00:00:00Z', is_admin: false, disabled: false },
]
const panel = window.adminPanel = reactive({ askTokens: false, refuse: false, hold: false })
const held = []
window.answerHeld = () => { held.splice(0).forEach(send => send()) }
const answer = value => new Promise((resolve, reject) => {
  const send = () => (panel.refuse ? reject(new Error('refused')) : resolve(value))
  if (panel.hold) held.push(send)
  else setTimeout(send, 80)
})
const routes = {
  users: async () => users.map(user => ({ ...user })),
  setAdmin: (user, isAdmin) => answer({ ...user, is_admin: isAdmin }),
  disable: user => answer({ ...user, disabled: true }),
  enable: user => answer({ ...user, disabled: false }),
  passwordReset: () => answer({ code: 'reset', expires: '2099-01-01T00:00:00Z' }),
  remove: () => answer(),
}
const invites = [
  { id: 'i1', code: '', hint: 'K7Q2', note: 'for a friend with a long name to read', status: 'unused', created: '2026-11-12T00:00:00Z', expires: '2026-11-19T00:00:00Z', redeemed_at: null, redeemed_as: null },
]

createApp({
  render: () => h('div', { id: 'frame', style: 'display:grid;gap:16px;padding:12px;box-sizing:border-box' }, [
    h(AdminUsersPanel, { routes, currentUserId: 'u1', canDelete: true, offerTokenRevocation: panel.askTokens }),
    h(InviteList, { invites, codePrefix: 'THING', baseUrl: 'https://thing.test' }),
  ]),
}).mount('#app')
