// The v2 AppScaffold with the global search: a remote source standing in for
// the backend kit's /api/search (things and lists, answering after
// `window.delays[text]` ms, 20 by default; `window.refuse = true` answers
// 429 with Retry-After 7) and the menu's pages. Every request it gets is in
// `window.calls` ({ text, scope, aborted }). The page has a text field
// (#page-field) and a button opening a kit Modal (#open-modal). With
// `window.dirty = true` it has unsaved changes: leaving it for another path
// asks "Discard changes?" first (`useDiscardGuard`).
// `window.route()` is the router's path, `window.go(path)` goes there,
// `window.workspace(id)` switches, `window.signOut()` signs out. For
// global-search-browser.test.mjs.
import { createApp, h, ref } from 'vue'
import { RouterView, createRouter, createWebHashHistory } from 'vue-router'
import { AppScaffold, Button, Modal, createApiSearchSource, menuItem, navSearchSource, searchShortcut, titleScore, useDiscardGuard, useListKeys } from '../../dist/v2.js'
import { ApiError } from '../../dist/api.js'

window.calls = []
window.titleScore = titleScore
window.searchShortcut = searchShortcut
// What window.open was asked to open (Ctrl/⌘ Enter).
window.opened = []
window.open = (url) => { window.opened.push(url); return null }
window.delays = {}
window.refuse = false

const things = [
  { id: 't1', title: 'SSD 1TB', subtitle: 'Rack › hulk', url: '/things/t1', icon: 'inventory' },
  { id: 't2', title: 'Spare SSD', subtitle: 'Closet', url: '/things/t2', icon: 'inventory' },
  { id: 't3', title: 'Rack', subtitle: 'Basement', url: '/things/t3', icon: 'storage' },
  { id: 't4', title: 'Rack 2', subtitle: 'Basement', url: '/things/t4', icon: 'storage' },
  // A Thing named as a page is: two exact titles for "classes", no top hit.
  { id: 't5', title: 'Classes', subtitle: 'Shelf', url: '/things/t5', icon: 'inventory' },
  // Hits leading off the application, as a browser reads them.
  { id: 'e1', title: 'Evil backslash', subtitle: null, url: '/\\evil.example/x', icon: null },
  { id: 'e2', title: 'Evil tab', subtitle: null, url: '/\t/evil.example/y', icon: null },
]
const lists = [{ id: 'l1', title: 'SSD upgrades', subtitle: '3 things', url: '/lists/l1', icon: 'lists' }]

function score(text, title) {
  const a = text.toLowerCase()
  const b = title.toLowerCase()
  return b === a ? 1 : b.startsWith(a) ? 0.8 : b.split(' ').some(word => word.startsWith(a)) ? 0.6 : b.includes(a) ? 0.4 : 0
}

function answer(text, scope) {
  const group = (key, label, rows) => {
    const hits = rows.map(row => ({ ...row, score: score(text, row.title) })).filter(hit => hit.score > 0).sort((x, y) => y.score - x.score)
    return { key, label, hits: hits.slice(0, 2), total: hits.length, more_url: `/${key}?q=${encodeURIComponent(text)}`, notice: null, error: null }
  }
  const groups = [group('things', 'Things', things), group('lists', 'Lists', lists)]
  return { query: text, groups: scope ? groups.filter(one => one.key === scope) : groups }
}

const request = (path, { query, signal }) => new Promise((resolve, reject) => {
  const call = { text: query.q, scope: query.providers ?? null, aborted: false }
  window.calls.push(call)
  const timer = setTimeout(() => {
    if (window.refuse) {
      reject(new ApiError(new Response('{}', { status: 429, headers: { 'Retry-After': '7' } }), 'Too many', {}, 'GET'))
      return
    }
    resolve(answer(query.q, query.providers))
  }, window.delays[query.q] ?? 20)
  signal.addEventListener('abort', () => {
    call.aborted = true
    clearTimeout(timer)
    reject(new DOMException('Aborted', 'AbortError'))
  })
})

const nav = [
  menuItem('Dashboard', '/'),
  menuItem('Things', '/things'),
  menuItem('Lists', '/lists'),
  menuItem('Classes', '/classes'),
]
const sources = [
  createApiSearchSource({ request, scopes: [{ key: 'things', label: 'Things' }, { key: 'lists', label: 'Lists' }] }),
  // The empty field's page list is what several tests here read.
  navSearchSource(nav, { empty: 'all' }),
]

const modal = ref(false)
window.dirty = false
const Page = {
  setup() {
    useDiscardGuard({ dirty: () => window.dirty, route: true, warnOnUnload: false })
    return () => h('div', { style: 'padding: 16px; display: grid; gap: 16px' }, [
      h('input', { id: 'page-field', 'aria-label': 'Page field' }),
      h(Button, { id: 'open-modal', onClick: () => { modal.value = true } }, () => 'Edit'),
      h(Modal, { show: modal.value, title: 'Edit', 'onUpdate:show': (v) => { modal.value = v } }, () => h('input', { id: 'modal-field', 'aria-label': 'Name' })),
    ])
  },
}
// A list's page with a search of its own (`useListKeys`'s `page.search`): "/" is still the shell's.
const ListPage = {
  setup() {
    const root = ref(null)
    useListKeys(root, { page: { search: '#list-search' } })
    return () => h('div', { style: 'padding: 16px; display: grid; gap: 8px; width: 300px' }, [
      h('input', { id: 'list-search', type: 'search', 'aria-label': 'Search things' }),
      h('ul', { id: 'list', ref: root }, ['a', 'b', 'c'].map(key => h('li', { key }, h('a', { href: `#/list/${key}`, 'data-list-item': '', 'data-key': key }, key)))),
    ])
  },
}
const router = createRouter({ history: createWebHashHistory(), routes: [{ path: '/list', component: ListPage }, { path: '/:any(.*)*', component: Page }] })
window.route = () => router.currentRoute.value.fullPath
window.go = path => router.push(path)

const authenticated = ref(true)
const workspace = ref('w1')
window.workspace = (id) => { workspace.value = id }
window.signOut = () => { authenticated.value = false }

const App = {
  setup() {
    return () => h(AppScaffold, {
      authenticated: authenticated.value,
      brandName: 'Thing',
      nav,
      search: sources,
      searchNamespace: 'fixture',
      activeWorkspace: workspace.value,
      workspaces: [{ id: 'w1', name: 'Home' }, { id: 'w2', name: 'Work' }],
      account: { name: 'jordan' },
    }, { default: () => h(RouterView), public: () => h('p', 'signed out') })
  },
}
const app = createApp(App)
app.use(router)
window.ready = router.isReady().then(() => { app.mount('#app') })
