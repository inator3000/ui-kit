// A v2 AppScaffold with the global search and a NotificationBell in
// `#actions`, for v2-notification-panel-browser.test.mjs: three unread
// notifications (one of another workspace) and one read, served from
// memory as backend-kit's routes would. `?bell=0` leaves the bell out, so
// the account block can be measured without it; `?settings=1` listens for
// the bell's `settings`, counted on `window.settingsOpened`; `?title=` is
// the panel's translated title; `?withdrawn=1` one withdrawn row with a long body. Read state is kept as the server would;
// `window.arrive(title)` adds a newest row, `window.listGets` counts the list's fetches.
import { createApp, h } from 'vue'
import { createRouter, createWebHistory } from 'vue-router'
import { AppScaffold, Card, NotificationBell, PageHeader, PageShell, menuItem, navIcons, navSearchSource, useNotificationInbox } from '../../dist/v2.js'

document.head.append(Object.assign(document.createElement('meta'), { name: 'viewport', content: 'width=device-width, initial-scale=1' }))

const query = new URLSearchParams(location.search)
const nav = [
  menuItem('Dashboard', '/', navIcons.dashboard, { phoneTab: true }),
  menuItem('Things', '/things', navIcons.inventory, { phoneTab: true }),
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

const ago = minutes => new Date(Date.now() - minutes * 60_000).toISOString()
let rows = [
  { id: 'a', event: 'maintenance.due', title: 'Boiler service is due', body: 'Every year.', url: '/things/a', workspace_id: '1', created_at: ago(12), read_at: null },
  { id: 'b', event: 'maintenance.due', title: 'Ladder check is overdue', body: 'Every month.', url: '/things/b', workspace_id: '2', created_at: ago(120), read_at: null },
  { id: 'c', event: 'maintenance.due', title: 'Filter change', body: '', url: '/things/c', workspace_id: '1', created_at: ago(180), read_at: null },
  { id: 'd', event: 'maintenance.done', title: 'Gutters cleaned', body: 'By Sam.', url: '/things/d', workspace_id: '1', created_at: ago(60 * 30), read_at: ago(60 * 29) },
]
// `?empty=1`: an inbox with no notifications at all.
if (query.get('empty') === '1') rows = []
// `?withdrawn=1`: a read, withdrawn row whose body (another workspace's) is too long for the line.
if (query.get('withdrawn') === '1') {
  rows = [{ id: 'w', event: 'maintenance.due', title: 'Descaling is due', body: 'Scale is building up in the boiler of the kitchen machine.', url: '/things/w', workspace_id: '2', created_at: ago(5), read_at: ago(4), withdrawn_at: ago(4) }]
}
window.listGets = 0
// A notification arriving: the newest row (the count poll is `window.inbox.refreshCount()`).
window.arrive = (title) => {
  rows = [{ id: `n${rows.length}`, event: 'maintenance.due', title, body: '', url: '/things', workspace_id: '1', created_at: new Date().toISOString(), read_at: null }, ...rows]
}
const api = {
  get: async (path) => {
    if (path.endsWith('/unread-count')) return { unread: rows.filter(row => !row.read_at).length }
    window.listGets += 1
    return { items: rows, next_cursor: null }
  },
  // Read state kept as the server would, so a reopened panel sees it.
  post: async (path, body) => {
    const now = new Date().toISOString()
    if (path.endsWith('/read-all')) {
      const upTo = rows.findIndex(row => row.id === body.up_to)
      rows = rows.map((row, at) => at >= upTo && !row.read_at ? { ...row, read_at: now } : row)
      return { updated: 1 }
    }
    const [, id, change] = path.match(/\/([^/]+)\/(read|unread)$/)
    rows = rows.map(row => row.id === id ? { ...row, read_at: change === 'read' ? now : null } : row)
    return undefined
  },
}
window.settingsOpened = 0

createApp({
  setup() {
    const inbox = query.get('bell') === '0' ? null : useNotificationInbox({ api, pollMs: 3_600_000 })
    window.inbox = inbox
    return { inbox }
  },
  render: ({ inbox }) => h(AppScaffold, {
    authenticated: true,
    brandName: 'Thing',
    // As Thinginator's: the badge is measured on its orange.
    brandColors: { primary: '#ff7a1a' },
    nav,
    search: [navSearchSource(nav)],
    searchNamespace: 'notification-panel',
    account: { name: 'jordan' },
    workspaces: [{ id: '1', name: 'Home' }, { id: '2', name: 'Office' }],
    activeWorkspace: '1',
    persistSidebar: false,
    phoneTabs: true,
  }, {
    default: () => h(Page),
    ...(inbox
      ? {
          actions: () => h(NotificationBell, {
            inbox,
            workspaces: { 1: 'Home', 2: 'Office' },
            currentWorkspace: '1',
            ...(query.get('title') ? { labels: { title: query.get('title') } } : {}),
            ...(query.get('settings') === '1' ? { onSettings: () => { window.settingsOpened += 1 } } : {}),
          }),
        }
      : {}),
  }),
}).use(router).mount('#app')
