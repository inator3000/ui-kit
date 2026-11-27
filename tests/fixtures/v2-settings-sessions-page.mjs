// Settings → Security → Sessions over a fixed list, for
// v2-settings-sessions-browser.test.mjs: this device signed in by single
// sign-on (a provider with a long name), a phone by password, a tablet by
// single sign-on with no provider name and a session from before the server
// recorded either the device or the method.
import { createApp, h } from 'vue'
import { SettingsSessionsPage } from '../../dist/v2.js'

const ago = minutes => new Date(Date.now() - minutes * 60_000).toISOString()
const base = { created_at: ago(60 * 24 * 3), expires_at: ago(-60 * 24 * 27), user_agent: null }
const sessions = [
  { ...base, id: 'laptop', current: true, last_active_at: ago(2), ip_address: '203.0.113.7', browser: 'Firefox', os: 'Linux', device: 'desktop', auth_method: 'sso', auth_provider: 'Authentik at the Example Household Identity Service' },
  { ...base, id: 'phone', current: false, last_active_at: ago(300), ip_address: '198.51.100.4', browser: 'Safari', os: 'iOS', device: 'mobile', auth_method: 'password', auth_provider: null },
  { ...base, id: 'tablet', current: false, last_active_at: ago(900), ip_address: '198.51.100.9', browser: 'Chrome', os: 'Android', device: 'tablet', auth_method: 'sso', auth_provider: null },
  { ...base, id: 'old', current: false, last_active_at: ago(60 * 48), ip_address: null, browser: null, os: null, device: null },
]
const routes = {
  list: async () => sessions.map(one => ({ ...one })),
  revoke: async () => ({ ok: true }),
  revokeOthers: async () => ({ ok: true, revoked: 3 }),
}
createApp({
  render: () => h('div', { style: 'max-width: 620px; margin: 0 auto; padding: 16px' }, [h(SettingsSessionsPage, { routes })]),
}).mount('#app')
