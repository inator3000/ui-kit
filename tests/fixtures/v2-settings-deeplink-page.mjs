// A SettingsDialog on the modal route `/settings/...` over one page, for
// v2-settings-deeplink-browser.test.mjs: Account (a Name field) and
// General, a long page whose rows come a moment after it opens (as a page
// that loads its workspace first), the last of them the Default search
// field (`anchor: 'default-search'`, found by the search as "Default
// search"), a group anchored `danger` after it; Preferences, the kit's
// section and page (`settingsSections.preferences`,
// `SettingsPreferencesPage`) with an application's row and group. Account's
// Name row has a hint with a link in it (`#hint-link`) and the page a
// `.ik-quiet-link` in a line of its own colour (`#own-link`). `window.router`
// the router.
import { createApp, h, onMounted, ref } from 'vue'
import { createRouter, createWebHistory } from 'vue-router'
import {
  AppScaffold,
  PageRouterView,
  SettingsDialog,
  SettingsGroup,
  SettingsPreferencesPage,
  SettingsRow,
  Toggle,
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
  settingsSections.preferences,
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
  if (section === 'preferences') {
    return h(SettingsPreferencesPage, null, {
      preferences: () => h(SettingsRow, { label: 'Week numbers' }, () => h(Toggle, { modelValue: false, ariaLabel: 'Week numbers' })),
      default: () => h(SettingsGroup, { title: 'Scan' }, () => [h(SettingsRow, { label: 'Scanner sound' }, () => h(Toggle, { modelValue: true, ariaLabel: 'Scanner sound' }))]),
    })
  }
  return [
    h(SettingsGroup, { title: 'Profile' }, () => [
      h(SettingsRow, { label: 'Name' }, {
        default: () => h(TextInput, { id: 'name', modelValue: 'misaka', ariaLabel: 'Name' }),
        description: () => ['Times in UTC · ', h('a', { id: 'hint-link', href: '/settings/preferences#time-zone', onClick: (event) => { event.preventDefault(); router.push('/settings/preferences#time-zone') } }, 'change in Preferences')],
      }),
    ]),
    h('p', { id: 'own-line', style: 'color: rgb(10, 120, 30)' }, ['Read ', h('a', { id: 'own-link', class: 'ik-quiet-link', href: '#own' }, 'the notes')]),
  ]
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
