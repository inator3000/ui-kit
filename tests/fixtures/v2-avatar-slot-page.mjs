// Avatars in the kit's icon places, for v2-avatar-slot-browser.test.mjs,
// each beside the same place holding an ordinary icon: Settings → Account
// (its Profile row leads with the user's avatar) and a SettingsRow with a
// glyph; a RowTile with an avatar and one with "+"; an AccountSettingsCard
// whose #avatar slot holds a 56px avatar, wider than its 44px place; and,
// in the scaffold's sidebar, the account menu's trigger with the user's
// picture.
import { createApp, h } from 'vue'
import { createRouter, createWebHashHistory } from 'vue-router'
import {
  AccountSettingsCard, AppScaffold, EntityAvatar, RowTile, SettingsAccountPage, SettingsGroup, SettingsRow, menuItem, navIcons,
} from '../../dist/v2.js'

const glyph = () => h('svg', { viewBox: '0 0 16 16' }, h('circle', { cx: 8, cy: 8, r: 5, fill: 'currentColor' }))

const Page = {
  render: () => h('div', { style: 'padding:16px;max-width:640px' }, [
    h('div', { 'data-place': 'account-page' }, h(SettingsAccountPage, { user: { name: 'misaka', email: 'misaka@example.test' } })),
    h(SettingsGroup, { title: 'Rows' }, () => [
      h('div', { 'data-place': 'icon-row' }, h(SettingsRow, { label: 'Language' }, { icon: glyph })),
      h('div', { 'data-place': 'workspace-row' }, h(SettingsRow, { label: 'Home' }, {
        icon: () => h(EntityAvatar, { name: 'Home', size: 34, kind: 'workspace', tone: 'brand' }),
      })),
    ]),
    h('div', { 'data-place': 'avatar-tile' }, h(RowTile, null, () => h(EntityAvatar, { name: 'Kaworu', size: 36, kind: 'user' }))),
    h('div', { 'data-place': 'plus-tile' }, h(RowTile, null, () => '+')),
    h('div', { 'data-place': 'card' }, h(AccountSettingsCard, { username: 'misaka' }, {
      avatar: () => h(EntityAvatar, { name: 'misaka', size: 56, kind: 'user', tone: 'brand' }),
    })),
  ]),
}

const router = createRouter({ history: createWebHashHistory(), routes: [{ path: '/:rest(.*)*', component: Page }] })
const nav = [menuItem('Dashboard', '/', navIcons.dashboard)]

createApp({
  render: () => h(AppScaffold, {
    authenticated: true,
    brandName: 'Thing',
    nav,
    account: { name: 'misaka', avatar: '/api/avatars/u1/abcdef0123456789' },
    persistSidebar: false,
  }, { default: () => h(Page) }),
}).use(router).mount('#app')
