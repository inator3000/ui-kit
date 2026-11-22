// For v2-focus-return-modality-browser.test.mjs: an IconPicker and a
// ColumnPicker (their panels open on a search), a SelectChip, and a Modal
// with a text field that Control+K opens, on a page that follows the input
// modality as the frames do (`installInputModality`), and a button before
// them to click and Tab from.
import { createApp, h, ref } from 'vue'
import { ColumnPicker, IconPicker, Modal, SelectChip, TextInput, installInputModality } from '../../dist/v2.js'

installInputModality()
const value = ref(null)
const finding = ref(false)
const query = ref('')
const sort = ref('name')
const columns = ref(['name'])
window.addEventListener('keydown', (event) => {
  if (event.ctrlKey && event.key === 'k') {
    event.preventDefault()
    finding.value = true
  }
})
createApp({
  render: () => h('div', { style: 'padding: 24px; display: flex; gap: 12px; align-items: center' }, [
    h('button', { id: 'before', type: 'button' }, 'Before'),
    h(IconPicker, { modelValue: value.value, 'onUpdate:modelValue': (next) => { value.value = next } }),
    h(SelectChip, {
      modelValue: sort.value,
      options: [{ value: 'name', label: 'Name' }, { value: 'added', label: 'Added' }],
      ariaLabel: 'Sort by',
      mobileSheet: false,
      'onUpdate:modelValue': (next) => { sort.value = next },
    }),
    h(ColumnPicker, {
      modelValue: columns.value,
      options: [{ key: 'name', label: 'Name' }, { key: 'place', label: 'Place' }, { key: 'price', label: 'Price' }],
      'onUpdate:modelValue': (next) => { columns.value = next },
    }),
    h(Modal, { show: finding.value, title: 'Find', 'onUpdate:show': (next) => { finding.value = next } }, {
      default: () => h(TextInput, { id: 'find', modelValue: query.value, 'onUpdate:modelValue': (next) => { query.value = next }, 'aria-label': 'Find' }),
    }),
  ]),
}).mount('#app')
window.ready = new Promise(resolve => requestAnimationFrame(() => requestAnimationFrame(resolve)))
