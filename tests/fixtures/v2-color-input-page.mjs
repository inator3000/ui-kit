// v2 ColorInput for v2-color-input-browser.test.mjs, all inside an open v2
// Modal (where the root's naive picker was inert): cheatinator's marker
// colour (clearable, in a Field), one without `clearable` and a disabled one.
import { createApp, h, reactive } from 'vue'
import { ColorInput, Field, Modal } from '../../dist/v2.js'

const values = reactive({ marker: '#3fa9f5', plain: '#112233', off: '#445566' })
window.values = values

createApp({
  render: () => h(Modal, { show: true, title: 'Edit player' }, () => [
    h(Field, { label: 'Marker color' }, () => h(ColorInput, {
      id: 'marker',
      modelValue: values.marker,
      'onUpdate:modelValue': (value) => { values.marker = value },
      clearable: true,
    })),
    h(Field, { label: 'Plain colour' }, () => h(ColorInput, {
      id: 'plain',
      modelValue: values.plain,
      'onUpdate:modelValue': (value) => { values.plain = value },
    })),
    h(Field, { label: 'Locked colour' }, () => h(ColorInput, { id: 'off', modelValue: values.off, clearable: true, disabled: true })),
  ]),
}).mount('#app')
