// A `stickyHeader` DataTable with a `pager`, laid out as thinginator's
// Things page in the AppScaffold (a header with its action, the table's
// card), for v2-data-table-load-more-browser.test.mjs. `window.show({ rows,
// pages, sticky })` mounts it afresh with `rows` rows a page (50) and
// `pages` pages in all (3); `sticky: false` leaves the table in the page's
// scroll; `hidden: true` mounts its card hidden (`display: none`) until
// `state.hidden = false`; `loadMore` is the table's `loadMore`. The pager counts its requests (`window.pager.requests`); a page
// asked for stays loading until `window.finish()` adds its rows, or
// `window.fail()` fails it ("Could not be loaded"). Twelve columns: the
// table scrolls sideways at any width.
import { createApp, h, reactive } from 'vue'
import { createRouter, createWebHashHistory } from 'vue-router'
import { AppScaffold, Card, DataTable, PageAction, PageHeader, PageShell, menuItem, navIcons } from '../../dist/v2.js'

const keys = ['name', 'class', 'place', 'status', 'maker', 'model', 'part', 'power', 'link', 'price', 'bought', 'warranty']
const columns = keys.map(key => ({ key, label: key[0].toUpperCase() + key.slice(1) }))
const row = i => ({
  id: String(i),
  name: `Thing with a long name ${i}`,
  class: 'Electronics',
  place: 'Garage › Rack',
  status: 'owned',
  maker: 'Supermicro',
  model: `X13SAE-F rev ${i}`,
  part: `PN-${1000 + i}`,
  power: '65 W',
  link: 'Ethernet 2×1G, Wi-Fi 7, Bluetooth 5.3, Zigbee and Thread',
  price: `${100 + i} €`,
  bought: '2026-01-02',
  warranty: '2028-01-02',
})

const state = reactive({ rows: [], size: 50, pages: 3, sticky: true, hidden: false, loadMore: undefined })
const pager = reactive({
  requests: 0,
  loaded: 1,
  loadingMore: false,
  loadMoreError: '',
  get hasMore() { return this.loaded < state.pages },
  get canAppend() { return this.hasMore && !this.loadingMore },
  append() {
    if (this.loadingMore || !this.hasMore) return
    this.requests += 1
    this.loadMoreError = ''
    this.loadingMore = true
  },
})
window.pager = pager
window.state = state
window.finish = () => {
  const from = state.rows.length
  state.rows = [...state.rows, ...Array.from({ length: state.size }, (_, i) => row(from + i))]
  pager.loaded += 1
  pager.loadingMore = false
}
window.fail = () => {
  pager.loadingMore = false
  pager.loadMoreError = 'Could not be loaded'
}

const Page = {
  render: () => h(PageShell, null, {
    default: () => [
      h(PageHeader, { title: 'Things' }, { actions: () => h(PageAction, { label: 'Add thing' }) }),
      h(Card, { id: 'card', style: state.hidden ? { display: 'none' } : undefined }, () => h(DataTable, {
        id: 'table',
        ariaLabel: 'Things',
        columns,
        rows: state.rows,
        rowKey: one => one.id,
        stickyHeader: state.sticky,
        pager,
        loadMore: state.loadMore,
      })),
    ],
  }),
}
const router = createRouter({ history: createWebHashHistory(), routes: [{ path: '/:rest(.*)*', component: Page }] })
const nav = [
  menuItem('Dashboard', '/', navIcons.dashboard, { phoneTab: true }),
  menuItem('Things', '/things', navIcons.inventory, { phoneTab: true }),
]

let app
window.show = async ({ rows = 50, pages = 3, sticky = true, hidden = false, loadMore = undefined } = {}) => {
  app?.unmount()
  state.size = rows
  state.pages = pages
  state.sticky = sticky
  state.hidden = hidden
  state.loadMore = loadMore
  state.rows = Array.from({ length: rows }, (_, i) => row(i))
  Object.assign(pager, { requests: 0, loaded: 1, loadingMore: false, loadMoreError: '' })
  app = createApp({
    render: () => h(AppScaffold, {
      authenticated: true,
      brandName: 'Testinator',
      nav,
      persistSidebar: false,
      phoneTabs: true,
      brandColors: { primary: '#ff7a1a' },
    }, { default: () => h(Page) }),
  }).use(router)
  app.mount('#app')
  await router.isReady()
  await new Promise(resolve => setTimeout(resolve, 300))
  await new Promise(resolve => requestAnimationFrame(() => requestAnimationFrame(resolve)))
}
