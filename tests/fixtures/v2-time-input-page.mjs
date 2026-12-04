// v2 TimeInput for v2-time-input-browser.test.mjs, inside an open v2 Modal
// (where naive's time panel was inert): todoinator's due time (clearable, in
// a Field), a quarter-hour one between 08:00 and 18:00, and a disabled one.
import { createApp, h, reactive } from 'vue'
import { Field, Modal, TimeInput } from '../../dist/v2.js'

const values = reactive({ due: '09:30', slot: null, off: '07:00' })
window.values = values

createApp({
  render: () => h(Modal, { show: true, title: 'New task' }, () => [
    h(Field, { label: 'Due time', error: values.due === '23:59' ? 'Pick an earlier time' : '' }, () => h(TimeInput, {
      id: 'due',
      modelValue: values.due,
      'onUpdate:modelValue': (value) => { values.due = value },
      clearable: true,
    })),
    h(Field, { label: 'Slot' }, () => h(TimeInput, {
      id: 'slot',
      modelValue: values.slot,
      'onUpdate:modelValue': (value) => { values.slot = value },
      step: 15,
      min: '08:00',
      max: '18:00',
    })),
    h(Field, { label: 'Locked' }, () => h(TimeInput, { id: 'off', modelValue: values.off, clearable: true, disabled: true })),
  ]),
}).mount('#app')
