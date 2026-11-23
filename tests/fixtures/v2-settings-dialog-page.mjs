// A v2 AppScaffold under a web-history router with a SettingsDialog on the
// modal route `/settings/...`, for v2-settings-dialog-browser.test.mjs:
// pages at `/`, `/things` and `/things/:id` (the page shows the route it
// reads with `useRoute()` and counts its mounts), the dialog's sections
// Account, Workspaces (a list, a workspace's screen under it with a danger
// zone) and API tokens; the account menu with two workspaces, "New
// workspace" and "Manage workspaces"; `/edit` a page with unsaved
// changes (`useDiscardGuard`). API tokens has a header action (`#actions`); Things rows a ⋮ → Delete. `window.state.selected` is the
// action keys reported, `window.router` the router.
import { computed, createApp, h, reactive } from 'vue'
import { createRouter, createWebHistory, useRoute } from 'vue-router'
import {
  ActionMenu,
  AppScaffold,
  Button,
  PageRouterView,
  SettingsDangerZone,
  SettingsDialog,
  SettingsGroup,
  SettingsRow,
  TextInput,
  installModalRoutes,
  installScrollRestoration,
  menuItem,
  modalRoute,
  navIcons,
  useConfirmAction,
  useDiscardGuard,
} from '../../dist/v2.js'

const state = reactive({ selected: [], mounts: 0 })
window.state = state

const Page = {
  setup() {
    const route = useRoute()
    state.mounts += 1
    return () => h('div', { id: 'page' }, [
      h('p', { id: 'page-route' }, route.fullPath),
      h('button', { id: 'page-button', type: 'button' }, 'A button of the page'),
      ...Array.from({ length: 40 }, (_, index) => h('p', { style: 'margin: 0 0 12px; padding: 16px' }, `row ${index + 1}`)),
    ])
  },
}

// An edit page with unsaved changes: leaving it asks "Discard changes?".
const EditPage = {
  setup() {
    useDiscardGuard({ dirty: () => true, route: true })
    return () => h('p', { id: 'page-route' }, 'editing')
  },
}

const router = createRouter({
  history: createWebHistory(),
  routes: [
    { path: '/', component: Page },
    { path: '/things', component: Page },
    { path: '/things/:id', component: Page },
    { path: '/edit/:id?', component: EditPage },
    modalRoute('/settings/:rest(.*)*', { fallback: '/things' }),
  ],
})
installModalRoutes(router)
installScrollRestoration(router)
window.router = router

const sections = [
  { key: 'account', label: 'Account', icon: navIcons.profile, keywords: ['password', 'profile'] },
  { key: 'workspaces', label: 'Workspaces' },
  { key: 'tokens', label: 'API tokens' },
  { key: 'things', label: 'Things' },
]
// Things: rows with a ⋮ → Delete that asks first and takes the row away
// (`window.things` holds them; `window.resetThings(n)` puts n back).
const things = reactive([])
window.things = things
window.resetThings = (count) => { things.splice(0, things.length, ...Array.from({ length: count }, (_, i) => ({ id: `t${i + 1}`, name: `Thing ${i + 1}` }))) }
window.resetThings(3)
const confirmAction = useConfirmAction()
async function deleteThing(thing) {
  if (!await confirmAction({ title: `Delete ${thing.name}?`, confirmLabel: 'Delete', tone: 'danger' })) return
  things.splice(things.indexOf(thing), 1)
}
const workspaces = [{ id: 'home', name: 'Home' }, { id: 'office', name: 'Office' }]

function screen({ section, sub, open }) {
  if (section === 'account') {
    return h(SettingsGroup, { title: 'Profile' }, () => [
      h(SettingsRow, { label: 'Name', controlId: 'name' }, () => h(TextInput, { id: 'name', modelValue: 'misaka' })),
    ])
  }
  if (section === 'workspaces' && sub) {
    return [
      h(SettingsGroup, { title: 'General' }, () => [
        h(SettingsRow, { label: 'Name', description: 'Shown in the account menu.' }, () => h(TextInput, { modelValue: sub })),
      ]),
      h(SettingsDangerZone, null, () => [
        h(SettingsRow, { label: 'Delete workspace', description: 'This cannot be undone.' }, () => h(Button, { tone: 'danger', id: 'delete' }, () => 'Delete…')),
      ]),
    ]
  }
  if (section === 'workspaces') {
    return h(SettingsGroup, { title: 'Your workspaces', count: workspaces.length }, () => workspaces.map(one => h(
      SettingsRow,
      { label: one.name },
      () => h(Button, { size: 'small', id: `open-${one.id}`, onClick: () => open('workspaces', one.id) }, () => 'Open'),
    )))
  }
  if (section === 'things') {
    return h('ul', { id: 'things', style: 'margin: 0; padding: 0; list-style: none' }, things.map(thing => h('li', { key: thing.id, 'data-row-id': thing.id, style: 'display: flex; gap: 8px; align-items: center' }, [
      h('span', thing.name),
      h(ActionMenu, { options: [{ key: 'delete', label: 'Delete', tone: 'danger', onSelect: () => void deleteThing(thing) }], ariaLabel: `Actions for ${thing.name}`, variant: 'quiet', size: 'small' }),
    ])))
  }
  return h('p', { id: 'tokens' }, 'No tokens yet.')
}

const route = computed(() => router.currentRoute.value)
const subLabel = computed(() => {
  const match = /^\/settings\/workspaces\/([^/]+)/.exec(route.value.path)
  return match ? workspaces.find(one => one.id === match[1])?.name ?? match[1] : ''
})

// `?tabs` (read once): the phone tab bar, Settings in its More opening the
// index; `?ptr` the phone pane's pull to refresh.
const tabs = new URLSearchParams(location.search).has('tabs')
const ptr = new URLSearchParams(location.search).has('ptr')

const app = createApp({
  render: () => h(AppScaffold, {
    authenticated: true,
    brandName: 'Testinator',
    nav: [menuItem('Dashboard', '/', navIcons.dashboard, { phoneTab: true }), menuItem('Things', '/things', navIcons.inventory, { phoneTab: true })],
    bottomNav: [menuItem('Settings', tabs ? '/settings' : '/settings/account', navIcons.settings), menuItem('Sign out', '__logout', navIcons.logout)],
    ...(tabs ? { phoneTabs: true, phoneTabsMore: 'always', phoneTabsStyle: 'floating' } : {}),
    workspaceNav: [menuItem('New workspace', 'new-workspace', null), menuItem('Manage workspaces', '/settings/workspaces', null)],
    account: { name: 'misaka' },
    workspaces,
    activeWorkspace: 'home',
    persistSidebar: false,
    pullToRefresh: ptr,
    brandColors: { primary: '#ff7a1a' },
    onSelect: (key) => { state.selected.push(key) },
  }, {
    default: () => [
      h(PageRouterView),
      h(SettingsDialog, { sections, searchable: true, subLabel: subLabel.value }, {
        default: screen,
        // API tokens adds something: a standard Button at the end of the header's title line.
        actions: ({ section }) => (section === 'tokens' ? h(Button, { id: 'head-action' }, () => '+ Create token') : null),
      }),
    ],
  }),
})
app.use(router)
app.mount('#app')
window.ready = router.isReady().then(() => new Promise(resolve => requestAnimationFrame(() => requestAnimationFrame(resolve))))
