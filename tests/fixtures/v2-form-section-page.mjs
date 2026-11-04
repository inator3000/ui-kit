// A FormSection (and a folded one) and a ListSection of selectable rows, for
// v2-form-section-layout.test.mjs: the band's height, the body's inset, the
// strip as tall as the band, the frame's radius and the rows' inset.
import { createApp, h, ref } from 'vue'
import { Field, FormGrid, FormSection, ListSection, Row, RowTile, SearchInput, TextInput } from '../../dist/v2.js'

createApp({
  setup() {
    const removed = ref(false)
    const picked = ref('b')
    const query = ref('')
    window.fixture = { removed, picked }
    return () => h('div', { style: { padding: '16px', width: '560px', boxSizing: 'border-box', background: 'var(--color-surface-0)', color: 'var(--color-text)', display: 'grid', gap: '16px', '--color-brand': '#ff7a1a' } }, [
      h(FormSection, { id: 'open', title: 'Details', removed: removed.value, cleared: '2 values cleared', onRemove: () => { removed.value = true }, onUndo: () => { removed.value = false } }, {
        default: () => h(FormGrid, null, () => [
          h(Field, { id: 'f1', label: 'Manufacturer' }, () => h(TextInput, { id: 'i1' })),
          h(Field, { label: 'Model' }, () => h(TextInput, {})),
        ]),
        actions: () => h('button', { id: 'limits', type: 'button', style: { height: '28px' } }, 'Limits'),
      }),
      h(FormSection, { id: 'folded', title: 'Purchase', removed: true, cleared: '4 values cleared' }, () => 'never seen'),
      h(SearchInput, { id: 'search', modelValue: query.value, 'onUpdate:modelValue': v => { query.value = v } }),
      h(ListSection, { id: 'list', title: 'Things', count: 3, note: 'allowed' }, {
        default: () => ['a', 'b', 'c'].map(id => h(Row, { id: `row-${id}`, selected: picked.value === id, onActivate: () => { picked.value = id } }, {
          leading: () => h(RowTile, null, () => id.toUpperCase()),
          default: () => h('span', { id: `row-${id}-text` }, `Thing ${id}`),
        })),
      }),
      h(ListSection, { id: 'empty', title: 'Others', count: 0 }, { empty: () => 'Nothing else matches.' }),
    ])
  },
}).mount('#app')
