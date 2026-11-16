// A v2 AppScaffold under a web-history router whose workspace changes in
// place, for v2-workspace-switch-browser.test.mjs: the page at `/` shows
// the workspace it loaded as it mounted and counts its mounts; Settings
// (`/settings/...`, a SettingsDialog) a screen that does the same; a
// `window.state.loads` is what a component's `useWorkspaceScope()` watcher
// heard; `/join/:code` a modal route drawing a JoinWorkspaceDialog over the
// page (code `good`: open, `member`, `gone`: unavailable) whose Accept joins
// "Office". `window.state.active` is the AppScaffold's `activeWorkspace`;
// `window.loaded` is set once, so a page reload would clear it.
import { createApp, h, reactive, watch } from 'vue'
import { createRouter, createWebHistory, useRoute } from 'vue-router'
import {
  AppScaffold,
  JoinWorkspaceDialog,
  PageRouterView,
  SettingsDialog,
  installModalRoutes,
  menuItem,
  modalRoute,
  navIcons,
  showToast,
  useModalRoute,
  useWorkspaceScope,
} from '../../dist/v2.js'

window.loaded = 'once'
const state = reactive({
  active: 'home',
  workspaces: [{ id: 'home', name: 'Home' }, { id: 'office', name: 'Office' }],
  pageMounts: 0,
  screenMounts: 0,
  loads: [],
  accepted: 0,
  opened: 0,
  declined: 0,
})
window.state = state

const nameOf = id => state.workspaces.find(one => one.id === id)?.name ?? '?'

const Page = {
  setup() {
    state.pageMounts += 1
    const loaded = nameOf(state.active)
    return () => h('p', { id: 'page-workspace' }, loaded)
  },
}

const router = createRouter({
  history: createWebHistory(),
  routes: [
    { path: '/', component: Page },
    { path: '/things', component: Page },
    modalRoute('/settings/:rest(.*)*'),
    modalRoute('/join/:code'),
  ],
})
installModalRoutes(router)
window.router = router

const Screen = {
  setup() {
    state.screenMounts += 1
    const loaded = nameOf(state.active)
    return () => h('p', { id: 'screen-workspace' }, loaded)
  },
}

const invites = {
  good: { status: 'open', workspace: 'Office', role: 'editor', invitedBy: 'rei' },
  member: { status: 'member', workspace: 'Home' },
  gone: { status: 'unavailable' },
}

const Shell = {
  setup() {
    const route = useRoute()
    const modal = useModalRoute()
    const join = reactive({ busy: false })
    // A component under the scaffold hears of the switch (and would hand it to its store).
    const scope = useWorkspaceScope()
    watch(scope, id => state.loads.push(id))
    async function accept() {
      join.busy = true
      await new Promise(resolve => setTimeout(resolve, 50))
      join.busy = false
      state.accepted += 1
      await modal.close()
      state.active = 'office'
      showToast('success', 'Joined Office')
    }
    return () => {
      const code = route.path.startsWith('/join/') ? String(route.params.code) : null
      const invite = code ? invites[code] : null
      return [
        h(PageRouterView),
        h(SettingsDialog, {
          sections: [{ key: 'general', label: 'General' }],
          basePath: '/settings',
        }, { default: () => h(Screen) }),
        h(JoinWorkspaceDialog, {
          show: code !== null,
          ...(invite ?? { status: 'loading' }),
          busy: join.busy,
          onAccept: accept,
          onOpen: () => { state.opened += 1 },
          onDecline: () => { state.declined += 1; void modal.close() },
        }),
      ]
    }
  },
}

createApp({
  render: () => h(AppScaffold, {
    authenticated: true,
    nav: [menuItem('Dashboard', '/', navIcons.dashboard)],
    bottomNav: [menuItem('Settings', '/settings', navIcons.settings)],
    account: { name: 'misaka' },
    workspaces: state.workspaces,
    activeWorkspace: state.active,
    brandName: 'Kit',
    onSelectWorkspace: id => { state.active = id },
  }, { default: () => h(Shell) }),
}).use(router).mount('#app')
