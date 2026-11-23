// A v2 AppScaffold with the phone tab bar and the global search, for
// v2-phone-bar-browser.test.mjs: a page as the apps build one (a PageShell,
// its PageHeader, a Card), so the bar's wordmark and search button can be
// measured against the page's edges. With More in the tab bar (Classes) the
// search is the bar's last button; `?more=0` leaves More out, so the
// account's avatar is; `?tabs=0` keeps the ☰ instead of the tab bar.
import { createApp, h } from 'vue'
import { createRouter, createWebHistory } from 'vue-router'
import { AppScaffold, Card, PageHeader, PageShell, menuItem, navIcons, navSearchSource } from '../../dist/v2.js'

// As the apps' index.html has it, so a phone lays the page out at its width.
document.head.append(Object.assign(document.createElement('meta'), { name: 'viewport', content: 'width=device-width, initial-scale=1' }))

const query = new URLSearchParams(location.search)
const tabs = query.get('tabs') !== '0'
const tab = { phoneTab: true }
const nav = [
  menuItem('Dashboard', '/', navIcons.dashboard, tab),
  menuItem('Things', '/things', navIcons.inventory, tab),
  menuItem('Lists', '/lists', navIcons.lists, tab),
  menuItem('Classes', '/classes', navIcons.categories),
]

const Page = {
  setup() {
    return () => h(PageShell, null, () => [
      h(PageHeader, { title: 'Dashboard' }),
      h(Card, { title: 'Due soon' }, () => h('p', 'Nothing is due.')),
    ])
  },
}

const router = createRouter({ history: createWebHistory(), routes: [{ path: '/:rest(.*)*', component: Page }] })

createApp({
  render: () => h(AppScaffold, {
    authenticated: true,
    brandName: 'Thing',
    nav,
    search: [navSearchSource(nav)],
    searchNamespace: 'phone-bar',
    account: { name: 'misaka' },
    persistSidebar: false,
    phoneTabs: tabs,
    phoneTabsMore: query.get('more') === '0' ? 'auto' : 'always',
  }, { default: () => h(Page) }),
}).use(router).mount('#app')
