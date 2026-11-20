// v2 IconPicker for v2-icon-picker-browser.test.mjs: one on the page
// (#plain, a card's default the magnifier, its value in #value); one in an
// open kit Modal (#in-modal, the modal's open state in #modal-open); one at
// the foot of the screen, which has no room under it (#low); and card
// headers drawing a picked value in their 17px icon box: a name (#head-name),
// an emoji (#head-emoji), a name the registry lacks (#head-unknown).
import { createApp, h, ref } from 'vue'
import { Card, CardHeader, IconGlyph, IconPicker, Modal } from '../../dist/v2.js'

const value = ref(null)
const modalValue = ref('camera')
const lowValue = ref('🚗')
const modalOpen = ref(false)
const suggested = ['search', 'inventory', 'storage', 'maintenance', 'car']

const header = (id, picked, fallback) => h(Card, { id }, {
  default: () => h(CardHeader, { title: 'Bikes' }, { icon: () => h(IconGlyph, { value: picked, fallback }) }),
})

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
