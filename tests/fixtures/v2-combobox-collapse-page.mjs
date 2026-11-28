// Multi-select ComboBoxes for v2-combobox-collapse.test.mjs: one as it
// comes (its chips on one line) in a box whose width the test sets
// (`fixture.width`), beside a TextInput's field for the height of one line;
// one with `wrapChips`, whose chips wrap.
import { createApp, h, ref } from 'vue'
import { ComboBox, Field, TextInput } from '../../dist/v2.js'

const options = [
  { value: 'server', label: 'Server' }, { value: 'ram', label: 'RAM' }, { value: 'board', label: 'Motherboard' },
  { value: 'gpu', label: 'GPU' }, { value: 'cpu', label: 'CPU' }, { value: 'hdd', label: 'HDD' },
  { value: 'ssd', label: 'SSD (this class)' }, { value: 'nic', label: 'Q&A $& card' },
]
const all = ['server', 'ram', 'board', 'gpu', 'cpu', 'hdd', 'ssd']

createApp({
  setup() {
    const width = ref(320)
    const value = ref([...all])
    const wrapped = ref([...all])
    const gridWidth = ref(420)
    const inGrid = ref([...all])
    window.errors = []
    window.addEventListener('error', event => window.errors.push(event.message))
    window.fixture = { width, value, wrapped, all, gridWidth, inGrid }
    return () => h('div', { style: { padding: '16px', background: 'var(--color-surface-0)', color: 'var(--color-text)' } }, [
      h('div', { id: 'box', style: { width: `${width.value}px`, display: 'flex', gap: '8px', alignItems: 'flex-start' } }, [
        h('div', { style: { flex: '1 1 0', minWidth: 0 } }, h(Field, { id: 'f-collapse', label: 'Accepts' }, () => h(ComboBox, { id: 'collapse-combo', modelValue: value.value, 'onUpdate:modelValue': v => { value.value = v }, options, multiple: true, placeholder: 'Any class' }))),
      ]),
      h('div', { style: { width: '320px', marginTop: '16px' } }, h(Field, { id: 'f-text', label: 'Name' }, () => h(TextInput, { id: 'text' }))),
      // A row whose field takes its content's width first (`flex: 1 1
      // auto`), as an application's toolbar or form row may: the chips
      // must not size the control.
      h('div', { id: 'row', style: { display: 'flex', gap: '8px', width: `${gridWidth.value}px`, marginTop: '16px' } }, [
        h(Field, { id: 'f-row', label: 'In a row', style: { flex: '1 1 auto' } }, () => h(ComboBox, { id: 'row-combo', modelValue: inGrid.value, 'onUpdate:modelValue': v => { inGrid.value = v }, options, multiple: true })),
        h('div', { style: { flex: '1 1 auto' } }, 'beside'),
      ]),
      h('div', { style: { width: '320px', marginTop: '16px' } }, h(Field, { id: 'f-wrap', label: 'Wraps' }, () => h(ComboBox, { id: 'wrap-combo', modelValue: wrapped.value, 'onUpdate:modelValue': v => { wrapped.value = v }, options, multiple: true, wrapChips: true }))),
    ])
  },
}).mount('#app')
