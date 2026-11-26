// A list page the keyboard works from anywhere on it (`useListKeys` with
// `page`), for v2-list-page-keys-browser.test.mjs, under a history router:
// a head with the page's search (`#search`), another field (`#other`), a
// select, a contenteditable and a button; then `/grid` (60 link tiles, 4
// columns of 200px, 120px tall, picked with the kit's selection model and
// its keys; selecting, each a button instead), `/table` (40 table rows) or `/tree` (a tree: A holds A1 and A2,
// B holds B1, C holds nothing), or `/held` (a `stickyHeader` DataTable of 40 rows, a link in each Name cell the item). A tile opens `/item/<key>`. `state.popup`
// draws a menu or an open dialog over the page. `state.picked`,
// `state.selecting` and `state.opened` record what the keys did.
import { computed, createApp, defineComponent, h, reactive, ref, watch } from 'vue'
import { createRouter, createWebHistory, RouterView } from 'vue-router'
import { DataTable, installInputModality, useListKeys, useRowSelection, useSelectionMode } from '../../dist/v2.js'

installInputModality()
const state = reactive({ popup: '', picked: [], selecting: false, opened: [], open: { A: false, B: false } })
window.state = state

let router
const page = { search: '#search', remember: 'fixture-list' }

const Grid = defineComponent({
  setup() {
    const root = ref(null)
    const rows = Array.from({ length: 60 }, (_, index) => ({ id: `t${index}` }))
    const found = computed(() => rows)
    const sel = useRowSelection(found, found)
    const open = row => { state.opened.push(row.id); void router.push(`/item/${row.id}`) }
    const mode = useSelectionMode(sel, ref(false), open)
    watch(() => [...sel.picked.value], now => { state.picked = rows.map(row => row.id).filter(id => now.includes(id)) })
    watch(mode.selecting, now => { state.selecting = now }, { immediate: true })
    const byItem = item => rows.find(row => row.id === item.dataset.key)
    useListKeys(root, {
      layout: 'grid',
      page,
      open: item => open(byItem(item)),
      ...(mode.listKeys?.(byItem) ?? { selecting: mode.selecting }),
    })
    return () => h('div', { id: 'grid', ref: root, style: 'display: grid; grid-template-columns: repeat(4, 200px); gap: 8px; padding: 0 16px' },
      // Selecting, a tile is a button that picks, no longer a link (drawn anew under the focus).
      rows.map(row => h(mode.selecting.value ? 'button' : 'a', {
        key: row.id,
        ...(mode.selecting.value ? { type: 'button' } : { href: `/item/${row.id}` }),
        'data-list-item': '',
        'data-key': row.id,
        'aria-pressed': mode.selecting.value ? String(sel.picked.value.has(row.id)) : undefined,
        style: 'display: block; height: 120px; border: 1px solid #444; color: inherit',
        onClick: (event) => { event.preventDefault(); mode.onRow(event, row) },
      }, row.id)))
  },
})

const Table = defineComponent({
  setup() {
    const root = ref(null)
    useListKeys(root, { page, open: item => state.opened.push(item.dataset.key) })
    return () => h('table', { id: 'table', ref: root, style: 'border-collapse: collapse; width: 600px; margin: 0 16px' }, [
      h('tbody', Array.from({ length: 40 }, (_, index) => h('tr', {
        key: `r${index}`,
        'data-list-item': '',
        'data-key': `r${index}`,
        style: 'height: 40px',
      }, [h('td', `Row ${index}`)]))),
    ])
  },
})

const HELD_COLUMNS = [{ key: 'name', label: 'Name' }, { key: 'note', label: 'Note' }]
const HELD_ROWS = Array.from({ length: 40 }, (_, index) => ({ id: `h${index}`, name: `Row ${index}`, note: 'A note' }))
const Held = defineComponent({
  setup() {
    const root = ref(null)
    useListKeys(root, { page })
    return () => h('div', { ref: root, style: 'margin: 0 16px' }, [
      h(DataTable, { columns: HELD_COLUMNS, rows: HELD_ROWS, stickyHeader: true, ariaLabel: 'Held' }, {
        cell: ({ row, column }) => column.key === 'name'
          ? h('a', { href: `#${row.id}`, 'data-list-item': '', 'data-key': row.id }, row.name)
          : row.note,
      }),
    ])
  },
})

const NODES = [
  { key: 'A', children: ['A1', 'A2'] },
  { key: 'B', children: ['B1'] },
  { key: 'C', children: [] },
]
const Tree = defineComponent({
  setup() {
    const root = ref(null)
    useListKeys(root, {
      layout: 'tree',
      page,
      expand: (item, open) => { state.open[item.dataset.key] = open },
      open: item => state.opened.push(item.dataset.key),
    })
    const row = (key, level, expanded) => h('li', {
      key,
      role: 'treeitem',
      'data-list-item': '',
      'data-key': key,
      'aria-level': level,
      'aria-expanded': expanded === undefined ? undefined : String(expanded),
      style: `height: 36px; padding-left: ${level * 20}px`,
    }, key)
    return () => h('ul', { id: 'tree', ref: root, role: 'tree', style: 'list-style: none; margin: 0 16px; padding: 0' },
      NODES.flatMap(node => [
        row(node.key, 1, node.children.length ? state.open[node.key] : undefined),
        ...(state.open[node.key] ? node.children.map(child => row(child, 2)) : []),
      ]))
  },
})

const Item = defineComponent({
  props: { id: { type: String, required: true } },
  setup: props => () => h('h1', { id: 'item' }, `Item ${props.id}`),
})

router = createRouter({
  history: createWebHistory(),
  routes: [
    { path: '/grid', component: Grid },
    { path: '/table', component: Table },
    { path: '/tree', component: Tree },
    { path: '/held', component: Held },
    { path: '/item/:id', component: Item, props: true },
  ],
})

createApp({
  render: () => h('main', { style: 'background: #0f1012; color: #eee; min-height: 100vh' }, [
    h('header', { style: 'display: flex; gap: 8px; padding: 16px' }, [
      h('input', { id: 'search', type: 'search', 'aria-label': 'Search' }),
      h('input', { id: 'other', type: 'text', 'aria-label': 'Other' }),
      h('select', { id: 'pick', 'aria-label': 'Pick' }, ['one', 'two', 'three'].map(one => h('option', one))),
      h('div', { id: 'editor', contenteditable: 'true', style: 'min-width: 80px; border: 1px solid #444' }),
      h('button', { id: 'before', type: 'button' }, 'Before'),
    ]),
    state.popup === 'menu' ? h('div', { id: 'menu', role: 'menu', style: 'position: fixed; top: 60px; left: 300px; background: #222' }, [h('button', { role: 'menuitem', type: 'button' }, 'Rename')]) : null,
    state.popup === 'dialog' ? h('dialog', { id: 'dialog', open: true, style: 'position: fixed; top: 60px' }, [h('p', 'A dialog')]) : null,
    h(RouterView),
  ]),
}).use(router).mount('#app')
