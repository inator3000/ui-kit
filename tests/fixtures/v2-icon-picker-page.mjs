// v2 IconPicker for v2-icon-picker-browser.test.mjs: one on the page
// (#plain, a card's default the magnifier, its value in #value); one in an
// open kit Modal (#in-modal, the modal's open state in #modal-open); one at
// the foot of the screen, which has no room under it (#low); and card
// headers drawing a picked value in their 17px icon box: a name (#head-name),
// an emoji (#head-emoji), a name the registry lacks (#head-unknown); and a
// form line of an Icon field beside a Title field, as a card's edit dialog
// lays them out (`auto | 1fr`, bottoms aligned), at the medium size
// (#beside) and the small one (#beside-small).
import { createApp, h, ref } from 'vue'
import { Card, CardHeader, Field, IconGlyph, IconPicker, Modal, TextInput } from '../../dist/v2.js'

const value = ref(null)
const modalValue = ref('camera')
const lowValue = ref('🚗')
const modalOpen = ref(false)
const suggested = ['search', 'inventory', 'storage', 'maintenance', 'car']

const header = (id, picked, fallback) => h(Card, { id }, {
  default: () => h(CardHeader, { title: 'Bikes' }, { icon: () => h(IconGlyph, { value: picked, fallback }) }),
})

const beside = (id, size) => h('div', {
  id,
  style: 'display: grid; grid-template-columns: auto minmax(0, 1fr); gap: 12px; align-items: end; width: min(480px, 100%); margin-top: 16px',
}, [
  h(Field, { label: 'Icon' }, { default: () => h(IconPicker, { modelValue: 'price', size }) }),
  h(Field, { label: 'Title' }, { default: () => h(TextInput, { modelValue: 'What it cost', size, 'aria-label': 'Title' }) }),
])

const root = document.getElementById('app')
root.style.cssText = 'padding: 24px; min-height: 100vh; box-sizing: border-box; position: relative'
createApp({
  render: () => [
    h('div', { id: 'plain' }, [
      h(IconPicker, { modelValue: value.value, defaultIcon: 'search', suggested, 'onUpdate:modelValue': (v) => { value.value = v } }),
    ]),
    h('output', { id: 'value' }, JSON.stringify(value.value)),
    h('output', { id: 'modal-open' }, String(modalOpen.value)),
    h('div', { style: 'display: grid; gap: 12px; width: 320px; margin-top: 16px' }, [
      header('head-name', 'camera', 'search'),
      header('head-emoji', '🔧', 'search'),
      header('head-unknown', 'notAnIcon', 'search'),
    ]),
    beside('beside', undefined),
    beside('beside-small', 'small'),
    h('div', { id: 'low', style: 'position: absolute; left: 24px; bottom: 8px' }, [
      h(IconPicker, { modelValue: lowValue.value, defaultIcon: null, 'onUpdate:modelValue': (v) => { lowValue.value = v } }),
    ]),
    h(Modal, { show: modalOpen.value, title: 'Edit card', 'onUpdate:show': (v) => { modalOpen.value = v } }, {
      default: () => h('div', { id: 'in-modal' }, [
        h(IconPicker, { modelValue: modalValue.value, defaultIcon: 'search', 'onUpdate:modelValue': (v) => { modalValue.value = v } }),
      ]),
    }),
  ],
}).mount(root)
window.reopenModal = () => { modalOpen.value = true }
window.closeModal = () => { modalOpen.value = false }
window.resetPlain = () => { value.value = null }
window.setPlain = (v) => { value.value = v }
