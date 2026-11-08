// AppScaffold's menus with live badges, for menu-badge-browser.test.mjs.
// `window.badges` holds the values the entries follow: Coffee reads a ref,
// the long entry a getter over reactive state. The test changes them while
// the page is open, as an application's stream does.
import { createApp, h, reactive, ref } from 'vue'
import { createRouter, createWebHashHistory } from 'vue-router'
import { AppScaffold, createInatorTheme, menuItem, navIcons } from '../../dist/index.js'

const coffee = ref('45%')
const state = reactive({ long: '3' })
window.badges = {
  set coffee(value) { coffee.value = value },
  get coffee() { return coffee.value },
  set long(value) { state.long = value },
}

const Page = { render: () => h('p', { id: 'page' }, 'page') }
const router = createRouter({
  history: createWebHashHistory(),
  routes: [{ path: '/:rest(.*)*', component: Page }],
})

const menuOptions = [
  menuItem('Dashboard', '/', navIcons.dashboard),
  menuItem('Coffee', '/coffee', navIcons.dashboard, { badge: coffee }),
  menuItem('A shopping list with a rather long name', '/shopping', navIcons.dashboard, { badge: () => state.long }),
  menuItem('Places', '/places', navIcons.dashboard),
]

createApp({
  render: () => h(AppScaffold, {
    authenticated: true,
    brandName: 'Testinator',
    menuOptions,
    bottomMenuOptions: [menuItem('Settings', '/settings', navIcons.settings)],
    persistSidebar: false,
    themeOverrides: createInatorTheme({ primary: '#ff7a1a', primaryHover: '#ff9a4d', primaryPressed: '#e85d04' }),
    'onMenu-select': (key) => { if (key.startsWith('/')) void router.push(key) },
  }, { default: () => h(Page) }),
}).use(router).mount('#app')
