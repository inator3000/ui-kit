// v2 TimeInput for v2-time-input-browser.test.mjs, inside an open v2 Modal
// (where naive's time panel was inert): todoinator's due time (clearable, in
// a Field), a quarter-hour one between 08:00 and 18:00, a disabled one, and a
// quarter-hour one whose latest time (17:58) is off the step.
import { createApp, h, reactive, ref } from 'vue'
import { Field, Modal, TimeInput } from '../../dist/v2.js'

const values = reactive({ due: '09:30', slot: null, off: '07:00', last: null, early: '07:00', night: null })
window.values = values
// `focus()`, as a dialog calls it on its first field.
const due = ref(null)
window.focusDue = () => due.value.focus()

createApp({
  render: () => h(Modal, { show: true, title: 'New task' }, () => [
    h(Field, { label: 'Due time', error: values.due === '23:59' ? 'Pick an earlier time' : '' }, () => h(TimeInput, {
      ref: due,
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
    // A read-only time before its earliest (a rule's, shown as it is).
    h(Field, { label: 'Early' }, () => h(TimeInput, { id: 'early', modelValue: values.early, 'onUpdate:modelValue': (value) => { values.early = value }, min: '08:00', readonly: true })),
    // An overnight range.
    h(Field, { label: 'Night shift' }, () => h(TimeInput, { id: 'night', modelValue: values.night, 'onUpdate:modelValue': (value) => { values.night = value }, min: '22:00', max: '02:00' })),
    // A latest time off the quarter step: the nearest quarter may pass it.
    h(Field, { label: 'Last call' }, () => h(TimeInput, {
      id: 'last',
      modelValue: values.last,
      'onUpdate:modelValue': (value) => { values.last = value },
      step: 15,
      min: '08:00',
      max: '17:58',
    })),
  ]),
}).mount('#app')
