// The v2 Invites page over pretend routes with a revoked invite, an expired
// one deleted after it expired, and backend-kit's invite settings, and a
// TokenRevealModal; for v2-invites-round-browser.test.mjs.
import { createApp, h, reactive } from 'vue'
import { SettingsInvitesPage, TokenRevealModal, Toaster, useInviteManager } from '../../dist/v2.js'

const day = 86_400_000
const at = days => new Date(Date.now() - days * day).toISOString()
const state = reactive({ settings: { can_create: true, default_expires_in: '30d', max_expires_in: '30d' }, asked: 0, reveal: false, copied: '' })
window.state = state
Object.defineProperty(navigator, 'clipboard', { configurable: true, value: { writeText: async (text) => { state.copied = text } } })

const invites = [
  { id: 'i1', code: '', hint: 'M2QD', note: 'rei', status: 'unused', created: at(1), expires: at(-6), revoked_at: null },
  { id: 'i2', code: '', hint: 'K7Q2', note: 'kaji', status: 'revoked', created: at(3), expires: at(-4), revoked_at: at(1) },
  { id: 'i3', code: '', hint: 'HX9A', note: 'gendo', status: 'revoked', created: at(20), expires: at(10), revoked_at: at(2) },
  { id: 'i4', code: '', hint: 'ZZ11', note: 'toji', status: 'expired', created: at(20), expires: at(3), revoked_at: null },
]
const manager = useInviteManager({
  list: async () => invites.map(one => ({ ...one })),
  create: async () => ({ item: null, reveal: { code: 'x', meta: {} } }),
  revoke: async () => {},
})
window.manager = manager

createApp({
  render: () => h('div', { style: 'padding: 16px; background: #161618; min-height: 100vh' }, [
    h(SettingsInvitesPage, { manager, codePrefix: 'THING', settings: async () => { state.asked += 1; return { ...state.settings } } }),
    state.reveal ? h(TokenRevealModal, { token: 'thing_abc123', meta: { name: 'cli', expires: null }, baseUrl: 'https://thinginator3000.example' }) : null,
    h(Toaster),
  ]),
}).mount('#app')
