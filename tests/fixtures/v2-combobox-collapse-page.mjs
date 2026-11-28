// Multi-select ComboBoxes for v2-combobox-collapse.test.mjs: one with
// `collapseChips` in a box whose width the test sets (`fixture.width`),
// beside a TextInput's field for the height of one line; one without the
// prop, whose chips still wrap.
import { createApp, h, ref } from 'vue'
import { ComboBox, Field, TextInput } from '../../dist/v2.js'

const options = [
  { value: 'server', label: 'Server' }, { value: 'ram', label: 'RAM' }, { value: 'board', label: 'Motherboard' },
  { value: 'gpu', label: 'GPU' }, { value: 'cpu', label: 'CPU' }, { value: 'hdd', label: 'HDD' },
  { value: 'ssd', label: 'SSD (this class)' }, { value: 'nic', label: 'Network card' },
]
const all = ['server', 'ram', 'board', 'gpu', 'cpu', 'hdd', 'ssd']

createApp({
  setup() {
    const width = ref(320)
    const value = ref([...all])
    const wrapped = ref([...all])
    window.fixture = { width, value, wrapped, all }
    return () => h('div', { style: { padding: '16px', background: 'var(--color-surface-0)', color: 'var(--color-text)' } }, [
      h('div', { id: 'box', style: { width: `${width.value}px`, display: 'flex', gap: '8px', alignItems: 'flex-start' } }, [
        h('div', { style: { flex: '1 1 0', minWidth: 0 } }, h(Field, { id: 'f-collapse', label: 'Accepts' }, () => h(ComboBox, { id: 'collapse-combo', modelValue: value.value, 'onUpdate:modelValue': v => { value.value = v }, options, multiple: true, collapseChips: true, placeholder: 'Any class' }))),
      ]),
      h('div', { style: { width: '320px', marginTop: '16px' } }, h(Field, { id: 'f-text', label: 'Name' }, () => h(TextInput, { id: 'text' }))),
      h('div', { style: { width: '320px', marginTop: '16px' } }, h(Field, { id: 'f-wrap', label: 'Wraps' }, () => h(ComboBox, { id: 'wrap-combo', modelValue: wrapped.value, 'onUpdate:modelValue': v => { wrapped.value = v }, options, multiple: true }))),
    ])
  },
}).mount('#app')
