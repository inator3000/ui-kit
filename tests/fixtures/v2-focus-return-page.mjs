// For v2-focus-return-modality-browser.test.mjs: an IconPicker (its panel
// opens on its search) and a Modal with a text field that Control+K opens,
// on a page that follows the input modality as the frames do
// (`installInputModality`), and a button before them to click and Tab from.
import { createApp, h, ref } from 'vue'
import { IconPicker, Modal, TextInput, installInputModality } from '../../dist/v2.js'

installInputModality()
const value = ref(null)
const finding = ref(false)
const query = ref('')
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
    h(Modal, { show: finding.value, title: 'Find', 'onUpdate:show': (next) => { finding.value = next } }, {
      default: () => h(TextInput, { id: 'find', modelValue: query.value, 'onUpdate:modelValue': (next) => { query.value = next }, 'aria-label': 'Find' }),
    }),
  ]),
}).mount('#app')
window.ready = new Promise(resolve => requestAnimationFrame(() => requestAnimationFrame(resolve)))
