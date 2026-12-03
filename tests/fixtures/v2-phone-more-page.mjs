// A v2 AppScaffold with the phone tab bar under a web-history router, for
// v2-phone-more-browser.test.mjs: four tabs, then Classes and `?pages=N`
// more pages in More, `?groups=1` a group (CS2 Farm, its key the route of
// its first page, as steaminator's; `?groups=tab` marks its Servers a tab
// in place of Tasks, as netruninator's groups, `?groups=first` its Farm Stats,
// the page the group's key names), `?ws=N` workspaces (Home, Office, …), Manage
// workspaces, Settings and Sign out. `?style=docked` docks the bar (it
// floats otherwise); `?words=uk` gives the sign-out question the app's own
// words. `?routes=N` keeps the first N routes only, `?account=0` passes no
// account and no workspaces, `?manage=0` passes no workspaceNav (no Manage
// workspaces), `?split=auto` passes `phoneTabsMore: 'auto'`,
// `?selection=1` puts a SelectionBar (3 selected) on the page, `?toggle=1`
// a ToggleField (a form's switch box), `?notice=1` a `notice` slot (a demo's line), `?notice=empty` one that renders nothing, `?notice=long` five lines (past the three-line cap), `?fab=1` the root (v1) FloatingActionButton,
// compact, as netruninator's stream page has it, `?action=1` a centre "+" (phoneAction). No `signOut`: Sign out is emitted as `select`, recorded with the
// workspaces picked in `window.state`.
import { createApp, h, reactive } from 'vue'
import { createRouter, createWebHistory, useRoute } from 'vue-router'
import { AppScaffold, SelectionBar, ToggleField, menuGroup, menuItem, navIcons } from '../../dist/v2.js'
import { FloatingActionButton } from '../../dist/index.js'

const query = new URLSearchParams(location.search)
const count = (key, fallback) => Number(query.get(key) ?? fallback)
const NAMES = ['Home', 'Office', "Parents' house"]

const state = reactive({
  active: 1,
  picked: [],
  selected: [],
})
window.state = state

const tab = { phoneTab: true }
const groupTab = query.get('groups') === 'tab'
const firstTab = query.get('groups') === 'first'
const allNav = [
  menuItem('Dashboard', '/', navIcons.dashboard, tab),
  menuItem('Things', '/things', navIcons.inventory, tab),
  menuItem('Lists', '/lists', navIcons.lists, tab),
  menuItem('Tasks', '/tasks', navIcons.tasks, groupTab || firstTab ? {} : tab),
  menuItem('Classes', '/classes', navIcons.categories),
  ...(query.get('groups') ? [menuGroup('CS2 Farm', '/farm', navIcons.farm, [
    menuItem('Farm Stats', '/farm', undefined, firstTab ? tab : {}),
    menuItem('Servers', '/farm/servers', undefined, groupTab ? tab : {}),
    menuItem('Pools', '/farm/pools'),
  ])] : []),
  ...Array.from({ length: count('pages', 0) }, (_, i) => menuItem(`Page ${i + 1}`, `/page-${i + 1}`, navIcons.categories)),
]
const nav = query.get('routes') ? allNav.slice(0, count('routes', allNav.length)) : allNav
const withAccount = query.get('account') !== '0'
const workspaces = Array.from({ length: count('ws', 3) }, (_, i) => ({ id: i + 1, name: NAMES[i] ?? `Workspace ${i + 1}` }))
const words = query.get('words') === 'uk'
  ? { signOutConfirmTitle: 'Вийти?', signOutConfirmText: 'Щоб працювати далі, треба буде увійти знову.', signOutConfirmLabel: 'Вийти' }
  : {}

const Page = {
  setup() {
    const route = useRoute()
    return () => [
      h('p', { id: 'page-path' }, route.path),
      query.get('selection') ? h(SelectionBar, { count: 3 }) : null,
      query.get('toggle') ? h(ToggleField, { label: 'It is a place', modelValue: false }) : null,
      query.get('fab') ? h(FloatingActionButton, { label: 'Connect', compact: true }, { icon: () => '+' }) : null,
    ]
  },
}

const router = createRouter({
  history: createWebHistory(),
  routes: [{ path: '/:rest(.*)*', component: Page }],
})

createApp({
  render: () => h(AppScaffold, {
    authenticated: true,
    brandName: 'Kit',
    nav,
    bottomNav: [
      menuItem('Settings', '/settings', navIcons.settings),
      menuItem('Sign out', '__logout', navIcons.logout),
    ],
    workspaceNav: query.get('manage') === '0' ? [] : [menuItem('Manage workspaces', '/settings/workspaces', navIcons.workspaces)],
    account: withAccount ? { name: 'misaka' } : undefined,
    workspaces: withAccount ? workspaces : [],
    activeWorkspace: state.active,
    persistSidebar: false,
    phoneTabs: true,
    phoneAction: query.get('action') ? menuItem('New thing', '/things/new', navIcons.add) : undefined,
    phoneTabsMore: query.get('split') === 'auto' ? 'auto' : 'always',
    phoneTabsStyle: query.get('style') === 'docked' ? 'docked' : 'floating',
    ...words,
    onSelect: key => state.selected.push(key),
    onSelectWorkspace: id => { state.picked.push(id); state.active = id },
  }, {
    default: () => h(Page),
    ...(query.get('notice') === 'empty' ? { notice: () => null }
      : query.get('notice') === 'long' ? { notice: () => h('span', { id: 'notice' }, Array.from({ length: 5 }, (_, i) => h('div', `Line ${i + 1} of a long notice that wraps`))) }
      : query.get('notice') ? { notice: ({ phone }) => h('span', { id: 'notice' }, phone ? 'Demo · resets hourly' : 'not a phone') } : {}),
  }),
}).use(router).mount('#app')
