// The v2 AppScaffold under a hash router, for v2-app-scaffold-browser.test.mjs
// and the release screenshots: a nav with a badge and a group, the bottom nav,
// and a page as tall as `window.show({ rows })` asks. `window.show(props)`
// mounts it afresh with those props; `window.state.route` is the route,
// `state.selected` the action keys reported, `state.workspaces` the
// workspaces chosen, `state.signOuts` the sign-outs (`signOut: true` passes
// one that resolves). The same page fills the public branch (`publicPage: true`
// or `authenticated: false`); `wide: true` makes its first row twice as wide as
// the window.
import { createApp, h, reactive } from 'vue'
import { createRouter, createWebHashHistory } from 'vue-router'
import { AppScaffold, menuGroup, menuItem, navIcons } from '../../dist/v2.js'

const state = reactive({ route: '/', rows: 3, wide: false, selected: [], workspaces: [], signOuts: 0 })
window.state = state

const Page = {
  render: () => h('div', { id: 'page' }, Array.from({ length: state.rows }, (_, index) => h('p', {
    style: `margin: 0 0 12px; padding: 16px; border-radius: 12px; background: var(--color-surface-1)${state.wide && index === 0 ? '; width: 200vw' : ''}`,
  }, `${state.route} · row ${index + 1}`))),
}
const router = createRouter({
  history: createWebHashHistory(),
  routes: [{ path: '/:rest(.*)*', component: Page }],
})
router.afterEach((to) => { state.route = to.fullPath })

const nav = [
  menuItem('Dashboard', '/', navIcons.dashboard),
  menuItem('Things', '/things', navIcons.inventory),
  menuItem('Places', '/places', navIcons.home, { badge: '3' }),
  menuItem('A label far too long for the sidebar to hold', '/long', navIcons.tasks),
  menuGroup('Lists', 'lists', navIcons.tasks, [menuItem('Inbox', '/lists/1', null), menuItem('Work', '/lists/2', null)]),
]
const bottomNav = [menuItem('Settings', '/settings', navIcons.settings), menuItem('Sign out', '__logout', navIcons.logout)]

let app
window.show = async (props = {}) => {
  app?.unmount()
  state.rows = props.rows ?? 3
  state.wide = props.wide ?? false
  state.selected = []
  state.workspaces = []
  state.signOuts = 0
  const { signOut, wide, notice, ...rest } = props
  app = createApp({
    render: () => h(AppScaffold, {
      authenticated: true,
      brandName: 'Testinator',
      nav,
      bottomNav,
      expanded: ['lists'],
      persistSidebar: false,
      brandColors: { primary: '#ff7a1a' },
      signOut: signOut ? async () => { state.signOuts += 1 } : undefined,
      onSelect: (key) => { state.selected.push(key) },
      onSelectWorkspace: (id) => { state.workspaces.push(id) },
      ...rest,
    }, {
      default: () => h(Page),
      public: () => h(Page),
      // `notice: true`: a demo's line in the #notice slot, saying where it is; 'empty': a slot rendering nothing.
      ...(notice === 'empty' ? { notice: () => null } : notice ? { notice: ({ phone }) => h('span', { id: 'notice' }, phone ? 'on a phone' : 'in the sidebar') } : {}),
    }),
  })
  app.use(router)
  app.mount('#app')
  await router.isReady()
  await new Promise(resolve => requestAnimationFrame(() => requestAnimationFrame(resolve)))
}
window.ready = window.show()
