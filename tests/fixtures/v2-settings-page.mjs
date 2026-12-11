// A Settings page on the v2 layer for v2-settings-layout.test.mjs: the
// account card with the password button, a section of rows, the token panel
// and the invite panel over in-memory managers that answer at once.
import { createApp, h, ref } from 'vue'
import {
  AccountSettingsCard, Button, InviteSettingsPanel, PageShell, PasswordChangeButton, SettingsRow, SettingsSection, Toaster, Toggle,
  TokenSettingsPanel, useInviteManager, usePasswordChange, useTokenManager,
} from '../../dist/v2.js'

// The page is opened without an origin (setContent), where the browser has
// no clipboard to grant: one of the fixture's own records what was written.
const copied = []
Object.defineProperty(navigator, 'clipboard', { configurable: true, value: { writeText: async (text) => { copied.push(text) } } })

const token = (id, name, status) => ({ id, name, prefix: 'tok_', last4: String(id).padStart(4, '0'), created: '2026-10-01T10:00:00Z', last_used: null, status })
const invite = (code, note, status) => ({ code, note, status, created: '2026-10-01T10:00:00Z', expires: '2099-01-01' })

createApp({
  setup() {
    const server = {
      tokens: [token(1, 'deploy bot', 'active'), token(2, 'old script', 'expired')],
      invites: [invite('INV-A', 'sam', 'unused')],
      deleted: [],
      posts: [],
    }
    const tokens = useTokenManager({
      list: async () => server.tokens,
      create: async (payload) => {
        const item = token(server.tokens.length + 1, payload.name, 'active')
        server.tokens = [item, ...server.tokens]
        return { item, reveal: { token: 'tok_secret_0001', meta: { name: payload.name, expires: payload.expiresIn } } }
      },
      revoke: async (target) => {
        server.deleted.push(target.id)
        server.tokens = server.tokens.filter(item => item.id !== target.id)
      },
    })
    const invites = useInviteManager({
      list: async () => server.invites,
      create: async (payload) => {
        const item = invite(`INV-${server.invites.length + 1}`, payload.note, 'unused')
        server.invites = [item, ...server.invites]
        return { item, reveal: { code: item.code, meta: { note: payload.note, expiresIn: payload.expiresIn } } }
      },
      revoke: async (target) => {
        server.invites = server.invites.map(item => (item.code === target.code ? { ...item, status: 'revoked' } : item))
      },
    })
    const password = usePasswordChange({ api: { post: async (path, body) => { server.posts.push({ path, body }); return {} } } })
    const diagnostics = ref(false)
    void tokens.load()
    void invites.load()
    window.fixture = { server, tokens, invites, password, copied }
    return () => h(PageShell, null, () => [
      h(Toaster),
      h(AccountSettingsCard, { username: 'casey', secondary: 'casey@example.test' }, {
        actions: () => [
          h(PasswordChangeButton, { id: 'password', manager: password, username: 'casey', offerTokenRevocation: true }),
          h(Button, { id: 'sign-out' }, () => 'Sign out everywhere'),
        ],
      }),
      h(SettingsSection, { id: 'preferences', title: 'Preferences', description: 'Display and scheduling preferences for this account.' }, {
        default: () => [
          h(SettingsRow, { id: 'row-week', label: 'Week starts on', description: 'Used by calendars and weekly summaries.', controlId: 'week' }, () => h('select', { id: 'week', class: 'ik-control__input', style: { height: '36px' } }, [h('option', 'Monday')])),
          h(SettingsRow, { id: 'row-sync', label: 'Sync diagnostics', description: 'Include device details in integration logs.', controlId: 'sync' }, () => h(Toggle, { id: 'sync', modelValue: diagnostics.value, 'onUpdate:modelValue': v => { diagnostics.value = v } })),
        ],
        footer: () => h('button', { id: 'save', type: 'button', class: 'ik-button ik-button--primary ik-button--neutral ik-button--medium' }, 'Save'),
      }),
      h(TokenSettingsPanel, { manager: tokens, baseUrl: 'https://app.example.test' }),
      h(InviteSettingsPanel, { manager: invites, baseUrl: 'https://app.example.test' }),
    ])
  },
}).mount('#app')
