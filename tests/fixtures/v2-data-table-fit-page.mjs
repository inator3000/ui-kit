// A `stickyHeader` DataTable, twelve columns wide and sixty rows long, in a
// Card under a block `state.above` px tall and over one `state.below` px tall,
// for v2-data-table-fit-browser.test.mjs. `window.show({ shell })` mounts it
// afresh: on a plain page that scrolls the window (`shell: false`), or as a
// page in the AppScaffold (its pane scrolls; on a phone its tab bar floats
// over the pane's foot). `state.above` and `state.below` change the blocks'
// heights in place, `state.tableStyle` is the table's own `style`.
// `state.aside` (px) sets the card in a row beside a side panel that tall;
// `state.modal` opens a Modal holding a stickyHeader table of
// `state.modalRows` rows (`#modal-table`). The card is in a box (`#wrap`)
// styled by `state.wrap` (also `show({ wrap })`, set before the table mounts)
// and classed by `state.wrapClass` (`wrap-668`: 668px tall, scrolling): `{ overflowX: 'hidden' }` clips it sideways only
// (its overflow-y computes to `auto`), `{ overflowY: 'scroll' }` makes it a
// scroll box. In the app the page has a header with its action (a
// floating button on a phone) and an idle load-more row after the card.
// `state.hang` (px) hangs an absolutely placed block that tall
// below the wrapper's foot inside it, as an open menu does.
import { createApp, h, reactive } from 'vue'
import { createRouter, createWebHashHistory } from 'vue-router'
import { NConfigProvider, darkTheme } from 'naive-ui'
import { createInatorTheme, inatorBrandCssVars } from '../../dist/index.js'
import { AppScaffold, AutoLoadMore, Card, DataTable, Modal, PageAction, PageHeader, PageShell, menuItem, navIcons } from '../../dist/v2.js'

const theme = createInatorTheme({ primary: '#ff7a1a', primaryHover: '#ff9a4d', primaryPressed: '#e85d04' })
const keys = ['name', 'class', 'place', 'status', 'maker', 'model', 'part', 'power', 'link', 'price', 'bought', 'warranty']
const columns = keys.map(key => ({ key, label: key[0].toUpperCase() + key.slice(1) }))
const rows = Array.from({ length: 60 }, (_, i) => ({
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
}))

// A class that gives the wrapper a height of its own (`state.wrapClass`).
const sheet = document.createElement('style')
sheet.textContent = '.wrap-668 { height: 668px; overflow-y: auto }'
document.head.append(sheet)

const state = reactive({ above: 200, below: 0, tableStyle: undefined, aside: 0, modal: false, modalRows: 14, wrap: null, wrapClass: '', hang: 0 })
window.state = state

const card = style => h(Card, { id: 'card', style }, () => h(DataTable, {
  id: 'table',
  ariaLabel: 'Things',
  columns,
  rows,
  rowKey: row => row.id,
  stickyHeader: true,
  style: state.tableStyle,
}))
const content = () => [
  h('div', { id: 'above', style: { height: `${state.above}px`, background: 'var(--color-surface-1)' } }),
  state.aside
    ? h('div', { style: { display: 'flex', gap: '16px', alignItems: 'flex-start' } }, [
      card({ flex: '1 1 auto', minWidth: 0 }),
      h('aside', { id: 'aside', style: { flex: 'none', width: '200px', height: `${state.aside}px`, background: 'var(--color-surface-1)' } }),
    ])
    : h('div', { id: 'wrap', class: state.wrapClass, style: { position: 'relative', ...state.wrap } }, [
      card(),
      state.hang ? h('div', { id: 'hang', style: { position: 'absolute', left: 0, top: '100%', width: '200px', height: `${state.hang}px` } }) : null,
    ]),
  state.below ? h('div', { id: 'below', style: { height: `${state.below}px` } }) : null,
  h(Modal, { show: state.modal, title: 'Pick a thing', 'onUpdate:show': (show) => { state.modal = show } }, () => h(DataTable, {
    id: 'modal-table',
    ariaLabel: 'Pick',
    columns: columns.slice(0, 4),
    rows: rows.slice(0, state.modalRows),
    rowKey: row => row.id,
    stickyHeader: true,
  })),
]

// In the app the page is laid out as thinginator's Things: a header with
// the page's one action (a floating button on a phone), the table's card,
// then the list's load-more row, idle past the last page.
const pager = { hasMore: false, canAppend: false, loadingMore: false, loadMoreError: '', append() {} }
const Page = {
  render: () => h(PageShell, null, {
    default: () => [
      h(PageHeader, { title: 'Things' }, { actions: () => h(PageAction, { label: 'Add thing' }) }),
      ...content(),
      h(AutoLoadMore, { pager }),
    ],
  }),
}
const router = createRouter({ history: createWebHashHistory(), routes: [{ path: '/:rest(.*)*', component: Page }] })
const nav = [
  menuItem('Dashboard', '/', navIcons.dashboard, { phoneTab: true }),
  menuItem('Things', '/things', navIcons.inventory, { phoneTab: true }),
  menuItem('Places', '/places', navIcons.home, { phoneTab: true }),
]

let app
window.show = async ({ shell = false, wrap = null, above = 200 } = {}) => {
  app?.unmount()
  state.above = above
  state.below = 0
  state.tableStyle = undefined
  state.aside = 0
  state.modal = false
  state.modalRows = 14
  state.wrap = wrap
  state.wrapClass = ''
  state.hang = 0
  window.scrollTo(0, 0)
  app = shell
    ? createApp({
      render: () => h(AppScaffold, {
        authenticated: true,
        brandName: 'Testinator',
        nav,
        persistSidebar: false,
        phoneTabs: true,
        phoneTabsStyle: 'floating',
        brandColors: { primary: '#ff7a1a' },
      }, { default: () => h(Page) }),
    }).use(router)
    : createApp({
      render: () => h(NConfigProvider, { theme: darkTheme, themeOverrides: theme }, () =>
        h('div', { style: { ...inatorBrandCssVars(theme), padding: '16px', background: 'var(--color-surface-0)' } }, content())),
    })
  app.mount('#app')
  if (shell) await router.isReady()
  await new Promise(resolve => setTimeout(resolve, 150))
  await new Promise(resolve => requestAnimationFrame(() => requestAnimationFrame(resolve)))
}
