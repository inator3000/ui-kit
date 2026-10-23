// AppScaffold's menus under a hash router, for app-menu-browser.test.mjs and
// the release screenshots. The application navigates on `menu-select` as
// every app does (`router.push(key)`); `window.state` lists the selections,
// the route the application is on and whether the browser was kept from
// following the last click on a menu link (under a hash router following it
// looks the same; under the apps' history routers it reloads the page).
import { createApp, h, reactive } from 'vue'
import { createRouter, createWebHashHistory } from 'vue-router'
import { AppScaffold, createInatorTheme, menuItem, navIcons } from '../../dist/index.js'

const state = reactive({ selected: [], route: '/', followed: null })
window.state = state
for (const type of ['click', 'auxclick']) {
  document.addEventListener(type, (event) => {
    if (!event.target.closest?.('a.inator-menu-entry')) return
    // Read once the event has reached every listener.
    setTimeout(() => { state.followed = !event.defaultPrevented })
  }, true)
}

const Page = { render: () => h('p', { id: 'page' }, state.route) }
const router = createRouter({
  history: createWebHashHistory(),
  routes: [{ path: '/:rest(.*)*', component: Page }],
})
router.afterEach((to) => { state.route = to.fullPath })

const menuOptions = [
  menuItem('Dashboard', '/', navIcons.dashboard),
  menuItem('People', '/people'),
  menuItem('Places', '/places'),
]
const bottomMenuOptions = [
  menuItem('Settings', '/settings', navIcons.settings),
  menuItem('Sign out', '__logout', navIcons.logout),
]

createApp({
  render: () => h(AppScaffold, {
    authenticated: true,
    brandName: 'Testinator',
    menuOptions,
    bottomMenuOptions,
    persistSidebar: false,
    themeOverrides: createInatorTheme({ primary: '#ff7a1a', primaryHover: '#ff9a4d', primaryPressed: '#e85d04' }),
    'onMenu-select': (key) => {
      state.selected.push(key)
      if (key.startsWith('/')) void router.push(key)
    },
  }, { default: () => h(Page) }),
}).use(router).mount('#app')
