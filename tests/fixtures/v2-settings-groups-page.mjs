// A SettingsDialog with its nav in groups, for v2-settings-groups-browser.test.mjs:
// the kit's pages as sections (`settingsSections`) and the application's own
// Devices page in the Workspace group; two workspaces in the switcher; the
// Instance group only while `window.state.admin` (the application leaves
// those sections out for anyone else). `window.state.selected` is the
// workspaces picked; `window.screens` what the default slot drew.
import { computed, createApp, h, reactive } from 'vue'
import { createRouter, createWebHistory } from 'vue-router'
import {
  AppScaffold,
  PageRouterView,
  SettingsDialog,
  installModalRoutes,
  menuItem,
  modalRoute,
  navIcons,
  settingsSections,
} from '../../dist/v2.js'
import { pages } from './v2-settings-pages-parts.mjs'

const state = reactive({ admin: true, workspace: 'home', selected: [], canRename: true })
window.state = state

const router = createRouter({
  history: createWebHistory(),
  routes: [
    { path: '/', component: { render: () => h('p', { id: 'page' }, 'page') } },
    modalRoute('/settings/:rest(.*)*', { fallback: '/' }),
  ],
})
installModalRoutes(router)
window.router = router

const workspaces = [{ id: 'home', name: 'Home' }, { id: 'office', name: 'Office' }]
const sections = computed(() => [
  settingsSections.account,
  settingsSections.tokens,
  settingsSections.invites,
  settingsSections.general,
  settingsSections.members,
  { key: 'devices', label: 'Devices', group: 'workspace' },
  ...(state.admin ? [settingsSections.users, settingsSections.registration] : []),
])

createApp({
  render: () => h(AppScaffold, {
    authenticated: true,
    brandName: 'Testinator',
    nav: [menuItem('Dashboard', '/', navIcons.dashboard)],
    account: { name: 'misaka' },
    persistSidebar: false,
    pullToRefresh: false,
  }, {
    default: () => [
      h(PageRouterView),
      h(SettingsDialog, {
        sections: sections.value,
        workspaces,
        activeWorkspace: state.workspace,
        workspaceActions: [{ key: 'new', label: 'New workspace', icon: navIcons.add }],
        onSelectWorkspace: (id) => { state.selected.push(id); state.workspace = id },
      }, {
        default: ({ section }) => pages(section, state),
      }),
    ],
  }),
}).use(router).mount('#app')
window.ready = router.isReady().then(() => new Promise(resolve => requestAnimationFrame(() => requestAnimationFrame(resolve))))
