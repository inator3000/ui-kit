// v2 ColorInput for v2-color-input-browser.test.mjs: cheatinator's marker
// colour (clearable, in a Field) inside an open v2 Modal, where the root's
// naive picker was inert, and one outside without `clearable`.
import { createApp, h, reactive } from 'vue'
import { ColorInput, Field, Modal } from '../../dist/v2.js'

const values = reactive({ marker: '#3fa9f5', plain: '#112233' })
window.values = values

createApp({
  render: () => [
    h('div', { style: 'padding: 16px; width: 320px' }, h(Field, { label: 'Plain colour' }, () => h(ColorInput, {
      id: 'plain',
      modelValue: values.plain,
      'onUpdate:modelValue': (value) => { values.plain = value },
    }))),
    h(Modal, { show: true, title: 'Edit player' }, () => h(Field, { label: 'Marker color' }, () => h(ColorInput, {
      id: 'marker',
      modelValue: values.marker,
      'onUpdate:modelValue': (value) => { values.marker = value },
      clearable: true,
    }))),
  ],
}).mount('#app')
