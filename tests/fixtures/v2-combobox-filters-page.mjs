// A FilterToolbar whose first filter is a ComboBox (cookinator's Recipes:
// Tag, then Status), for v2-combobox-filters.test.mjs. `fixture.inCard`
// puts the toolbar in a v2 Card, which clips (`overflow: hidden`), with the
// toolbar's panel on the top layer below the card's bottom edge; without it
// the toolbar stands on the page. `fixture.tag` is the ComboBox's value.
import { createApp, h, reactive } from 'vue'
import { createInatorTheme, inatorBrandCssVars } from '../../dist/index.js'
import { Card, CardContent, ComboBox, FilterField, FilterToolbar, PageShell, Select } from '../../dist/v2.js'

const theme = createInatorTheme({ primary: '#ff7a1a', primaryHover: '#ff9a4d', primaryPressed: '#e85d04' })

const fixture = reactive({ inCard: true, search: '', showFilters: false, tag: null, status: null })
window.fixture = fixture

const tags = ['baking', 'breakfast', 'soup', 'vegan'].map(value => ({ value, label: value }))
const statuses = [{ value: 'draft', label: 'Draft' }, { value: 'done', label: 'Done' }]

const toolbar = () => h(FilterToolbar, {
  id: 'toolbar',
  search: fixture.search,
  'onUpdate:search': (value) => { fixture.search = value },
  showFilters: fixture.showFilters,
  'onUpdate:showFilters': (value) => { fixture.showFilters = value },
  searchAriaLabel: 'Search recipes',
  activeCount: [fixture.tag, fixture.status].filter(Boolean).length,
  onReset: () => { fixture.tag = null; fixture.status = null },
}, () => [
  h(FilterField, { label: 'Tag' }, () => h(ComboBox, { id: 'tag', modelValue: fixture.tag, options: tags, filterable: true, placeholder: 'Any tag', 'onUpdate:modelValue': (value) => { fixture.tag = value } })),
  h(FilterField, { label: 'Status' }, () => h(Select, { id: 'status', modelValue: fixture.status, options: statuses, placeholder: 'Any', 'onUpdate:modelValue': (value) => { fixture.status = value } })),
])

createApp({
  render: () => h('div', { style: { ...inatorBrandCssVars(theme), minHeight: '100vh', background: 'var(--color-surface-0)' } }, [
    h(PageShell, null, () => [
      fixture.inCard ? h(Card, { id: 'card' }, () => h(CardContent, null, toolbar)) : h('div', { id: 'bare' }, [toolbar()]),
    ]),
  ]),
}).mount('#app')

window.settle = () => new Promise(resolve => requestAnimationFrame(() => requestAnimationFrame(() => setTimeout(resolve, 300))))
