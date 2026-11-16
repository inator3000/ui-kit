// The v2 filter layer for v2-filters-layout.test.mjs: a PageShell with a
// Card holding a FilterToolbar (a search, three FilterFields in its panel,
// a SelectChip and a button in #trailing), a Card of Rows with an InfoTip
// at a row's trailing end (where the row's actions are `pointer-events:
// none` until hovered), a list of `window.fixture.count` items 100px tall
// and an AutoLoadMore on a pager the test drives: `fixture.hasMore`,
// `fixture.loading`, `fixture.error`, `fixture.appends` (how many times the
// pager was asked), `fixture.sort` (the chip's value), `fixture.resets`.
// A second InfoTip (#tip-left) stands in a line of prose at the left of the
// page, where its tip has room to hang from its trigger's left end; a third
// (#modal-tip) inside a Modal (`fixture.modal`) before a Button
// (#modal-button), for Escape on the tip under a native dialog.
import { createApp, h, nextTick, reactive } from 'vue'
import { createMemoryHistory, createRouter } from 'vue-router'
import { createInatorTheme, inatorBrandCssVars } from '../../dist/index.js'
import {
  AutoLoadMore, Card, CardContent, CardRows, FilterField, FilterToolbar, InfoTip, Modal, PageHeader, PageShell, Row, Select, SelectChip, ToneChip, Button,
} from '../../dist/v2.js'

const theme = createInatorTheme({ primary: '#ff7a1a', primaryHover: '#ff9a4d', primaryPressed: '#e85d04' })
const router = createRouter({ history: createMemoryHistory(), routes: [{ path: '/:any(.*)*', component: { render: () => null } }] })

const fixture = reactive({
  search: '',
  showFilters: false,
  status: null,
  place: null,
  tag: null,
  sort: 'name',
  resets: 0,
  count: 3,
  hasMore: true,
  loading: false,
  error: null,
  appends: 0,
  tipText: 'Parts and slots €80',
  modal: false,
  modalClosed: 0,
  // More in #trailing than a phone's line holds: a second chip and a view toggle (thinginator's Things).
  wideTrailing: false,
  // The application's own search control in #search (thinginator's query field).
  ownSearch: false,
  // A count the application states outright (two digits, say), over the three fields'.
  activeCount: null,
})
window.fixture = fixture

const pager = {
  hasMore: () => fixture.hasMore,
  canAppend: () => fixture.hasMore && !fixture.loading,
  loadingMore: () => fixture.loading,
  loadMoreError: () => fixture.error,
  items: () => Array.from({ length: fixture.count }),
  append() {
    fixture.appends += 1
    fixture.loading = true
  },
}
window.pager = pager

const statusOptions = [{ value: 'owned', label: 'Owned' }, { value: 'wanted', label: 'Wanted' }, { value: 'gone', label: 'Gone' }]
const sortOptions = [
  { value: 'name', label: 'Name' },
  { value: 'added', label: 'Added', menuLabel: 'Recently added' },
  { value: 'price', label: 'Price', disabled: true },
  { value: 'warranty', label: 'Warranty', menuLabel: 'Warranty ends' },
]

const activeCount = () => fixture.activeCount ?? [fixture.status, fixture.place, fixture.tag].filter(value => value !== null && value !== '').length

createApp({
  render: () => h('div', { id: 'frame', style: { ...inatorBrandCssVars(theme), minHeight: '100vh', background: 'var(--color-surface-0)' } }, [
    h(PageShell, { id: 'page' }, () => [
      h(PageHeader, { id: 'header', title: 'Things' }),
      h('p', { id: 'prose', style: 'margin: 0; font-size: 14px' }, [
        'A warranty\'s ',
        h(InfoTip, { id: 'tip-left' }, { trigger: () => h('span', { id: 'tip-left-term' }, 'grace period'), default: () => h('span', { id: 'tip-left-text' }, 'The days after it ends in which a claim is still answered.') }),
        ' counts from the day of purchase.',
      ]),
      h(Card, { id: 'toolbar-card' }, () => h(CardContent, null, () => h(FilterToolbar, {
        id: 'toolbar',
        search: fixture.search,
        'onUpdate:search': (value) => { fixture.search = value },
        showFilters: fixture.showFilters,
        'onUpdate:showFilters': (value) => { fixture.showFilters = value },
        searchPlaceholder: 'Search things…',
        searchAriaLabel: 'Search things',
        activeCount: activeCount(),
        onReset: () => { fixture.resets += 1; fixture.status = null; fixture.place = null; fixture.tag = null },
      }, {
        ...(fixture.ownSearch ? { search: () => h('input', { id: 'own-search', 'aria-label': 'Query', style: 'box-sizing: border-box; height: 36px' }) } : {}),
        default: () => [
          h(FilterField, { label: 'Status' }, () => h(Select, { id: 'status', modelValue: fixture.status, options: statusOptions, placeholder: 'Any', clearable: true, 'onUpdate:modelValue': (value) => { fixture.status = value } })),
          h(FilterField, { label: 'Place' }, () => h(Select, { id: 'place', modelValue: fixture.place, options: statusOptions, placeholder: 'Anywhere', clearable: true, 'onUpdate:modelValue': (value) => { fixture.place = value } })),
          h(FilterField, { label: 'Tag' }, () => h(Select, { id: 'tag', modelValue: fixture.tag, options: statusOptions, placeholder: 'Any tag', clearable: true, 'onUpdate:modelValue': (value) => { fixture.tag = value } })),
        ],
        trailing: () => [
          h('span', { id: 'sort-caption', style: 'font-size: 12px; color: var(--color-text-muted)' }, 'Sort'),
          h(SelectChip, { id: 'sort', modelValue: fixture.sort, options: sortOptions, ariaLabel: 'Sort by', 'onUpdate:modelValue': (value) => { fixture.sort = value } }),
          h(Button, { id: 'view', size: 'small' }, () => 'Tiles'),
          ...(fixture.wideTrailing ? [
            h('span', { id: 'group-caption', style: 'font-size: 12px; color: var(--color-text-muted)' }, 'Group'),
            h(SelectChip, { id: 'group', modelValue: 'place', options: [{ value: 'place', label: 'By place' }, { value: 'class', label: 'By class' }], ariaLabel: 'Group by' }),
            h('span', { id: 'view-toggle', style: 'display: inline-flex; gap: 2px' }, ['Rows', 'Map'].map(name => h(Button, { size: 'small' }, () => name))),
          ] : []),
        ],
      }))),
      h(Card, { id: 'rows' }, () => h(CardRows, null, () => [
        h(Row, { id: 'row-1' }, {
          default: () => 'Camera bag',
          trailing: () => h(InfoTip, { id: 'tip' }, {
            trigger: () => h(ToneChip, { id: 'tip-chip', compact: true }, () => '€120 inside'),
            default: () => h('p', { id: 'tip-text' }, fixture.tipText),
          }),
        }),
        h(Row, { id: 'row-2' }, () => 'Lens case'),
      ])),
      h('div', { id: 'list', style: 'display: grid; gap: 0' }, Array.from({ length: fixture.count }, (_, index) => h('div', { class: 'item', style: 'height: 100px; box-sizing: border-box; border-bottom: 1px solid var(--color-border)' }, `Item ${index + 1}`))),
      h(AutoLoadMore, { id: 'more', pager }),
      h('button', { id: 'elsewhere', type: 'button', style: 'margin-top: 16px' }, 'Elsewhere'),
      h(Modal, { id: 'modal', show: fixture.modal, title: 'Edit thing', 'onUpdate:show': (value) => { fixture.modal = value; if (!value) fixture.modalClosed += 1 } }, () => [
        h('p', { style: 'margin: 0 0 12px' }, [
          'Worth ',
          h(InfoTip, { id: 'modal-tip' }, { trigger: () => h('span', { id: 'modal-tip-term' }, '€40 inside'), default: () => 'Inside €40' }),
          ' today.',
        ]),
        h(Button, { id: 'modal-button' }, () => 'Save'),
      ]),
    ]),
  ]),
}).use(router).mount('#app')

const frames = () => new Promise(resolve => requestAnimationFrame(() => requestAnimationFrame(resolve)))
window.settle = async () => {
  await nextTick()
  await frames()
}
/** The page in flight arrives: `n` more items, or an error. */
window.pageArrives = async (n, error = null) => {
  fixture.loading = false
  if (error) fixture.error = error
  else fixture.count += n
  await window.settle()
}
