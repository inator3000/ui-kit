// A SettingsDialog on the modal route `/settings/...` over one page, for
// v2-settings-deeplink-browser.test.mjs: Account (a Name field) and
// General, a long page whose rows come a moment after it opens (as a page
// that loads its workspace first), the last of them the Default search
// field (`anchor: 'default-search'`, found by the search as "Default
// search"), a group anchored `danger` after it. `window.router` the router.
import { createApp, h, onMounted, ref } from 'vue'
import { createRouter, createWebHistory } from 'vue-router'
import {
  AppScaffold,
  PageRouterView,
  SettingsDialog,
  SettingsGroup,
  SettingsRow,
  TextInput,
  installModalRoutes,
  menuItem,
  modalRoute,
  navIcons,
  settingsSections,
} from '../../dist/v2.js'

const Page = { render: () => h('p', { id: 'page' }, 'The page') }
const router = createRouter({
  history: createWebHistory(),
  routes: [{ path: '/', component: Page }, modalRoute('/settings/:rest(.*)*', { fallback: '/' })],
})
installModalRoutes(router)
window.router = router

const sections = [
  settingsSections.account,
  { ...settingsSections.general, anchors: [{ key: 'default-search', label: 'Default search', keywords: ['query'] }, { key: 'currency', label: 'Default currency' }] },
]

// General loads first: its rows come 300 ms after it mounts.
const General = {
  setup() {
    const loaded = ref(false)
    onMounted(() => setTimeout(() => { loaded.value = true }, 300))
    return () => (loaded.value
      ? [
          h(SettingsGroup, { title: 'Money' }, () => [
            h(SettingsRow, { label: 'Default currency', anchor: 'currency' }, () => h(TextInput, { id: 'currency', modelValue: 'EUR', ariaLabel: 'Default currency' })),
            ...Array.from({ length: 14 }, (_, i) => h(SettingsRow, { label: `Setting ${i + 1}`, description: 'A setting that takes room.' })),
          ]),
          h(SettingsGroup, { title: 'Search' }, () => [
            h(SettingsRow, { label: 'Default search', anchor: 'default-search', layout: 'stacked' }, () => h(TextInput, { id: 'default-search', modelValue: 'status:owned', ariaLabel: 'Default search' })),
          ]),
          h(SettingsGroup, { title: 'Danger', anchor: 'danger' }, () => [h(SettingsRow, { label: 'Nothing to press here' })]),
        ]
      : h('p', { id: 'loading' }, 'Loading…'))
  },
}

function screen({ section }) {
  if (section === 'general') return h(General)
  return h(SettingsGroup, { title: 'Profile' }, () => [
    h(SettingsRow, { label: 'Name' }, () => h(TextInput, { id: 'name', modelValue: 'misaka', ariaLabel: 'Name' })),
  ])
}

createApp({
  render: () => h(AppScaffold, {
    authenticated: true,
    brandName: 'Testinator',
    nav: [menuItem('Dashboard', '/', navIcons.dashboard)],
    bottomNav: [menuItem('Settings', '/settings/account', navIcons.settings)],
    account: { name: 'misaka' },
    persistSidebar: false,
  }, {
    default: () => [h(PageRouterView), h(SettingsDialog, { sections, searchable: true }, { default: screen })],
  }),
}).use(router).mount('#app')
window.ready = router.isReady().then(() => new Promise(resolve => requestAnimationFrame(() => requestAnimationFrame(resolve))))
