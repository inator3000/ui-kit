// v2 ActionMenus for v2-action-menu-layout.test.mjs: one in a page header's
// actions at the right end of the page (the popover must stay inside the
// viewport), one at a row's end, one with a label, one near the bottom of
// the screen (the popover flips above it), and a long menu with a group, a
// divider and a danger row whose `onSelect` opens a ConfirmDialog (as a
// Delete in an application does), and thinginator's thing menu with its
// "Mark as…" submenu (`children`), whose submenu flies out beside it; the
// same menu drilled in (`submenu: 'drill'`), and again at the right edge
// of the page, where the flyout has no room on the right.
// `window.fixture.log` records the selections.
import { createApp, h, ref } from 'vue'
import { createMemoryHistory, createRouter } from 'vue-router'
import { createInatorTheme, inatorBrandCssVars } from '../../dist/index.js'
import { ActionMenu, Button, Card, CardRows, ConfirmDialog, PageHeader, Row } from '../../dist/v2.js'

const theme = createInatorTheme({ primary: '#ff7a1a', primaryHover: '#ff9a4d', primaryPressed: '#e85d04' })
const router = createRouter({ history: createMemoryHistory(), routes: [{ path: '/:any(.*)*', component: { render: () => null } }] })
const glyph = () => h('svg', { viewBox: '0 0 16 16', fill: 'currentColor' }, [h('circle', { cx: 8, cy: 8, r: 7 })])

const short = [
  { key: 'import', label: 'Import…' },
  { key: 'export', label: 'Export…' },
]
const long = [
  { key: 'edit', label: 'Edit', icon: glyph },
  { key: 'duplicate', label: 'Duplicate' },
  { key: 'move', label: 'Move to…', disabled: true },
  { type: 'group', key: 'status', label: 'Mark as', children: [
    { key: 'status:owned', label: 'Owned' },
    { key: 'status:wanted', label: 'Wanted' },
    { key: 'status:gone', label: 'Gone' },
  ] },
  { type: 'divider', key: 'd1' },
  { key: 'open', label: 'Open its class', to: '/classes/camera' },
  { key: 'delete', label: 'Delete', tone: 'danger', icon: glyph },
]
// thinginator's ⋯ on a thing: eight rows, "Mark as…" holding two.
const thing = [
  { key: 'edit', label: 'Edit' },
  { key: 'duplicate', label: 'Duplicate' },
  { key: 'move', label: 'Move to…' },
  { key: 'mark', label: 'Mark as…', children: [
    { key: 'wanted', label: 'Wanted' },
    { key: 'gone', label: 'Gone' },
  ] },
  { key: 'print', label: 'Print label' },
  { key: 'photos', label: 'Add photos' },
  { type: 'divider', key: 'd1' },
  { key: 'delete', label: 'Delete', tone: 'danger' },
]

createApp({
  setup() {
    const log = ref([])
    const tall = ref(false)
    const confirm = ref(false)
    window.fixture = { log, tall, confirm }
    const note = (key) => { log.value = [...log.value, key] }
    const menu = long.map(option => (option.key === 'delete' ? { ...option, onSelect: () => { confirm.value = true } } : option))
    return () => h('div', { style: { ...inatorBrandCssVars(theme), minHeight: '100vh', padding: '16px', boxSizing: 'border-box', background: 'var(--color-surface-0)', color: 'var(--color-text)' } }, [
      h(PageHeader, { id: 'header', title: 'Things' }, {
        actions: () => [
          h(Button, { id: 'other' }, () => 'Other'),
          h(ActionMenu, { id: 'header-menu', options: short, ariaLabel: 'More actions', onSelect: note }),
        ],
      }),
      h(Card, { id: 'card', style: { marginTop: '16px' } }, () => h(CardRows, null, () => [
        h(Row, { id: 'row' }, {
          default: () => 'Nikon D750',
          actions: () => h(ActionMenu, { id: 'row-menu', options: menu, ariaLabel: 'Nikon D750 actions', variant: 'quiet', size: 'small', onSelect: note }),
        }),
      ])),
      h('div', { style: { marginTop: '16px' } }, [
        h(ActionMenu, { id: 'labelled', options: short, label: 'Export', onSelect: note }, { icon: glyph }),
        h(ActionMenu, { id: 'thing-menu', options: thing, ariaLabel: 'Leica M6 actions', variant: 'quiet', onSelect: note }),
        h(ActionMenu, { id: 'drill-menu', options: thing, ariaLabel: 'Leica M6 drill actions', variant: 'quiet', submenu: 'drill', onSelect: note }),
        h('span', { style: { position: 'absolute', right: '16px' } }, h(ActionMenu, { id: 'edge-menu', options: thing, ariaLabel: 'Edge actions', variant: 'quiet', onSelect: note })),
      ]),
      h('div', { id: 'filler', style: { height: tall.value ? '2000px' : 'calc(100vh - 300px)' } }),
      h(ActionMenu, { id: 'bottom-menu', options: long, ariaLabel: 'Bottom actions', onSelect: note }),
      h(ConfirmDialog, { id: 'confirm', show: confirm.value, 'onUpdate:show': value => { confirm.value = value }, title: 'Delete Nikon D750?', content: 'It cannot be brought back.', confirmLabel: 'Delete', tone: 'danger' }),
    ])
  },
}).use(router).mount('#app')
