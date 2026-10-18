// The compact search card of steaminator's accounts and netruninator's
// inventory, built from kit parts only, for compact-search-card.test.mjs.
import { createApp, h, ref } from 'vue'
import { FilterField, FilterToolbar, PageCard, ToneChip } from '../../dist/index.js'

const search = ref('')
const count = () => h(ToneChip, { class: 'count', compact: true, tone: 'info' }, () => '12 / 40')

createApp({
  render: () => h('div', [
    h(PageCard, { compact: true, class: 'with-filters' }, () => h(FilterToolbar, {
      search: search.value, 'onUpdate:search': (value) => { search.value = value }, buttonSize: 'small',
    }, { default: () => h(FilterField, { label: 'Status' }, () => 'Any'), trailing: count })),
    h(PageCard, { compact: true, class: 'search-only' }, () => h(FilterToolbar, {
      search: search.value, 'onUpdate:search': (value) => { search.value = value },
    }, { trailing: count })),
    h(PageCard, { class: 'regular' }, () => 'Regular card'),
  ]),
}).mount('#app')
