// A v2 AppScaffold as each app passes it, for
// v2-app-home-height-browser.test.mjs: `?name=` is the wordmark's prefix
// ("Thing", "Family"), `?brand=1` passes `brandColors`, `?ws=1` two
// workspaces and the active one (thinginator, dashinator), `?search=0`
// leaves the global search out.
import { createApp, h } from 'vue'
import { createRouter, createWebHistory } from 'vue-router'
import { AppScaffold, menuItem, navIcons, navSearchSource } from '../../dist/v2.js'

// As the apps' index.html has it, so a phone lays the page out at its width
// (the drawer's home block).
document.head.append(Object.assign(document.createElement('meta'), { name: 'viewport', content: 'width=device-width, initial-scale=1' }))

const query = new URLSearchParams(location.search)
const nav = [
  menuItem('Dashboard', '/', navIcons.dashboard),
  menuItem('Things', '/things', navIcons.inventory),
]
const router = createRouter({ history: createWebHistory(), routes: [{ path: '/:rest(.*)*', component: { render: () => h('p', 'Page') } }] })
const workspaces = query.get('ws') === '1'
  ? { workspaces: [{ id: '1', name: 'Home' }, { id: '2', name: 'Work' }], activeWorkspace: '1' }
  : {}

createApp({
  render: () => h(AppScaffold, {
    authenticated: true,
    brandName: query.get('name') ?? 'Thing',
    ...(query.get('brand') === '1' ? { brandColors: { primary: '#5b8def', primaryHover: '#7aa3f2', primaryPressed: '#4673c9' } } : {}),
    ...workspaces,
    nav,
    ...(query.get('search') === '0' ? {} : { search: [navSearchSource(nav)] }),
    searchNamespace: 'home-height',
    account: { name: 'jordan' },
    persistSidebar: false,
  }, { default: () => h('p', 'Page') }),
}).use(router).mount('#app')
