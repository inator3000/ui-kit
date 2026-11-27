// Settings groups with actions in their heads, for
// v2-settings-group-actions-browser.test.mjs: the kit's Sessions page ("Sign
// out all other sessions"), a group whose one short action always fits
// (#group-members), a group with two actions (#group-tokens), a group named
// by a long workspace name (#group-long) and a danger group (#group-danger).
import { createApp, h } from 'vue'
import { Button, SettingsGroup, SettingsGroupAction, SettingsRow, SettingsSessionsPage } from '../../dist/v2.js'

const ago = minutes => new Date(Date.now() - minutes * 60_000).toISOString()
const session = (id, current) => ({ id, current, created_at: ago(60 * 24), expires_at: ago(-60 * 24 * 27), last_active_at: ago(5), ip_address: '203.0.113.7', user_agent: null, browser: 'Firefox', os: 'Linux', device: 'desktop', auth_method: 'password', auth_provider: null })
const routes = {
  list: async () => [session('this', true), session('other', false)],
  revoke: async () => ({ ok: true }),
  revokeOthers: async () => ({ ok: true, revoked: 1 }),
}
const group = (id, props, actions) => h(SettingsGroup, { id, ...props }, {
  actions,
  default: () => [h(SettingsRow, { label: 'A row' })],
})
createApp({
  render: () => h('div', { style: 'max-width: 620px; margin: 0 auto; padding: 16px; display: grid; gap: 24px' }, [
    h('div', { id: 'group-sessions' }, [h(SettingsSessionsPage, { routes })]),
    group('group-members', { title: 'Members', count: 4 }, () => h(SettingsGroupAction, null, () => '+ Invite')),
    group('group-tokens', { title: 'API tokens', count: 3 }, () => [
      h(Button, { size: 'small', variant: 'quiet', tone: 'danger' }, () => 'Revoke all tokens'),
      h(SettingsGroupAction, null, () => '+ Create token'),
    ]),
    group('group-long', { title: 'The Ayanami-Ikari household inventory and garage workshop', count: 128 }, () => h(SettingsGroupAction, null, () => '+ Add a thing')),
    group('group-danger', { title: 'Danger zone', tone: 'danger' }, () => h(Button, { size: 'small', variant: 'quiet', tone: 'danger' }, () => 'Delete this workspace for good')),
  ]),
}).mount('#app')
