// The v2 AppScaffold's global search with hints, as an application with a
// query language wires it: the remote source (things, lists) also suggests
// a toy language (keys class:, tag:, status:; class values), a source that
// answers the empty text (saved searches), and the menu's pages kept to
// their own scope while the field is empty, matched by the text's free words.
// Every remote request is in `window.calls` ({ text, scope }), every ask of
// the saved searches in `window.savedCalls`. `window.route()` is the
// router's path. `?scopes=2` gives the remote source a Lists scope beside
// Things, so the scope chips are shown. For global-search-hints-browser.test.mjs.
import { createApp, h } from 'vue'
import { RouterView, createRouter, createWebHashHistory } from 'vue-router'
import { AppScaffold, createApiSearchSource, menuItem, navSearchSource } from '../../dist/v2.js'

window.calls = []
window.savedCalls = []

const things = [
  { id: 'stand', title: 'Stand', subtitle: 'Desk', url: '/things/stand', icon: 'inventory' },
  { id: 'hulk', title: 'hulk', subtitle: 'Rack', url: '/things/hulk', icon: 'inventory' },
]
// The free words of the toy language: what is not `key:value`.
const words = (text) => text.split(/\s+/).filter(word => word && !word.includes(':')).join(' ')

function answer(text) {
  const free = words(text).toLowerCase()
  const hits = things.filter(one => free && one.title.toLowerCase().startsWith(free)).map(one => ({ ...one, score: 0.8 }))
  // A term the toy language can't read yet (`class:`, `zz:`): searched as plain text, as the backend says.
  const notice = /:$/.test(text) ? 'Read as plain text' : null
  return { query: text, groups: [{ key: 'things', label: 'Things', hits, total: hits.length, more_url: null, notice, error: null }] }
}

const request = (path, { query }) => {
  window.calls.push({ text: query.q, scope: query.providers ?? null })
  return new Promise(resolve => setTimeout(() => resolve(answer(query.q)), 20))
}

const KEYS = [
  { key: 'class', detail: 'Things of a class' },
  { key: 'tag', detail: 'Things with a tag' },
  { key: 'status', detail: 'owned, wanted or gone' },
]
const CLASSES = ['server', 'disk', 'network_switch']

function suggest(text, { caret, scope }) {
  if (scope && scope !== 'things') return {}
  if (!text) return { chips: KEYS.map(({ key, detail }) => ({ label: `${key}:`, detail, text: `${key}:`, caret: key.length + 1 })) }
  let start = caret
  while (start > 0 && text[start - 1] !== ' ') start -= 1
  const word = text.slice(start, caret)
  const swap = (insert, label, detail) => ({ label, detail, text: `${text.slice(0, start)}${insert}${text.slice(caret)}`, caret: start + insert.length })
  const value = /^class:(.*)$/.exec(word)
  if (value) {
    return { completions: CLASSES.filter(one => one.startsWith(value[1]) && one !== value[1]).map(one => swap(`class:${one} `, one, 'Class')) }
  }
  if (word.length < 2 || word.includes(':')) return {}
  return { completions: KEYS.filter(({ key }) => key.startsWith(word)).map(({ key, detail }) => swap(`${key}:`, `${key}:`, detail)) }
}

// The toy language's colours: `key` `:` `value` for each `key:value` word.
function highlight(text) {
  const spans = []
  for (const match of text.matchAll(/([a-z]+)(:)(\S*)/g)) {
    const start = match.index
    spans.push({ start, end: start + match[1].length, className: 'tok-key' })
    spans.push({ start: start + match[1].length, end: start + match[1].length + 1, className: 'tok-op' })
    if (match[3]) spans.push({ start: start + match[1].length + 1, end: start + match[0].length, className: 'tok-value' })
  }
  return spans
}
const style = document.createElement('style')
style.textContent = '.tok-key { color: rgb(80, 160, 255) } .tok-op { color: rgb(255, 140, 0) } .tok-value { color: rgb(60, 200, 120) }'
document.head.append(style)

const saved = {
  scopes: [],
  empty: true,
  async search(text, { scope }) {
    window.savedCalls.push({ text, scope })
    if (text || scope) return []
    return [{ key: 'saved', label: 'Saved searches', hits: [{ id: 's1', title: 'All servers', subtitle: 'class:server', url: '/things?list=s1', icon: 'lists' }] }]
  },
}

const nav = [
  menuItem('Dashboard', '/'),
  menuItem('Things', '/things'),
  menuItem('Lists', '/lists'),
  menuItem('Settings', '/settings'),
]
const sources = [
  {
    ...createApiSearchSource({
      request,
      scopes: [{ key: 'things', label: 'Things' }, ...(new URLSearchParams(location.search).get('scopes') === '2' ? [{ key: 'lists', label: 'Lists' }] : [])],
    }),
    suggest,
    highlight,
  },
  saved,
  navSearchSource(nav, { empty: 'scope', words }),
]

const Page = { setup: () => () => h('p', { style: 'padding: 16px' }, 'page') }
const router = createRouter({ history: createWebHashHistory(), routes: [{ path: '/:any(.*)*', component: Page }] })
window.route = () => router.currentRoute.value.fullPath

const App = {
  setup() {
    return () => h(AppScaffold, {
      authenticated: true,
      brandName: 'Thing',
      nav,
      search: sources,
      searchNamespace: 'hints',
      activeWorkspace: 'w1',
      workspaces: [{ id: 'w1', name: 'Home' }],
      account: { name: 'misaka' },
    }, { default: () => h(RouterView) })
  },
}
const app = createApp(App)
app.use(router)
window.ready = router.isReady().then(() => { app.mount('#app') })
