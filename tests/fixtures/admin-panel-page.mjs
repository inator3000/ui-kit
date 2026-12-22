// The admin users list and an invite list with a hashed invite, side by
// side in one column as Settings → Admin shows them, for
// admin-panel-browser.test.mjs. The routes answer at once: an admin, a
// disabled account with a long name, a plain one; one invite kept only as a
// hash (`THING-••••-••••-K7Q2`).
import { createApp, h } from 'vue'
import { AdminUsersPanel, InviteList } from '../../dist/v2.js'

const users = [
  { id: 'u1', username: 'jordan', created: '2026-11-01T00:00:00Z', last_seen: '2026-11-13T00:00:00Z', is_admin: true, disabled: false },
  { id: 'u2', username: 'a-rather-long-username-that-will-not-fit-a-phone', created: '2026-11-02T00:00:00Z', last_seen: null, is_admin: true, disabled: true },
  { id: 'u3', username: 'sam', created: '2026-11-03T00:00:00Z', last_seen: '2026-11-12T00:00:00Z', is_admin: false, disabled: false },
]
const routes = {
  users: async () => users.map(user => ({ ...user })),
  setAdmin: async user => user,
  disable: async user => user,
  enable: async user => user,
  // Long enough for the browser to take the focus off the ⋮ that is off meanwhile.
  passwordReset: () => new Promise(resolve => setTimeout(resolve, 80, { code: 'reset', expires: '2099-01-01T00:00:00Z' })),
  remove: async () => {},
}
const invites = [
  { id: 'i1', code: '', hint: 'K7Q2', note: 'for a friend with a long name to read', status: 'unused', created: '2026-11-12T00:00:00Z', expires: '2026-11-19T00:00:00Z', redeemed_at: null, redeemed_as: null },
]

createApp({
  render: () => h('div', { id: 'frame', style: 'display:grid;gap:16px;padding:12px;box-sizing:border-box' }, [
    h(AdminUsersPanel, { routes, currentUserId: 'u1', canDelete: true }),
    h(InviteList, { invites, codePrefix: 'THING', baseUrl: 'https://thing.test' }),
  ]),
}).mount('#app')
