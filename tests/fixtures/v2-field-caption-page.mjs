// A narrow v2 Modal holding a maintenance-style form, for
// v2-field-caption-browser.test.mjs: `window.fixture.done` swaps the date
// field's caption "Due on · optional" (empty) for "Done on" (filled), as
// thinginator's maintenance form does when its State changes.
import { createApp, h, ref } from 'vue'
import { Button, DateInput, Field, FormGrid, FormStack, Modal, ModalFooter, TextInput } from '../../dist/v2.js'

createApp({
  setup() {
    const open = ref(true)
    const done = ref(false)
    const due = ref(null)
    const doneOn = ref('2026-11-14')
    window.fixture = { done }
    return () => h(Modal, {
      show: open.value,
      'onUpdate:show': v => { open.value = v },
      title: 'Add maintenance',
      size: 'narrow',
    }, {
      default: () => h(FormStack, null, () => [
        h(Field, { label: 'What' }, () => h(TextInput, { placeholder: 'Oil change' })),
        done.value
          ? h(Field, { label: 'Done on' }, () => h(DateInput, { modelValue: doneOn.value, placeholder: 'Pick a date' }))
          : h(Field, { label: 'Due on', optional: true }, () => h(DateInput, { modelValue: due.value, clearable: true, placeholder: 'Pick a date' })),
        h(FormGrid, null, () => [
          h(Field, { label: 'Cost', optional: true }, () => h(TextInput, { id: 'cost', placeholder: '0.00' })),
          h(Field, { label: 'Currency' }, () => h(TextInput, { modelValue: 'EUR' })),
        ]),
      ]),
      footer: () => h(ModalFooter, null, () => [
        h(Button, { id: 'cancel' }, () => 'Cancel'),
        h(Button, { id: 'save', variant: 'primary' }, () => 'Save'),
      ]),
    })
  },
}).mount('#app')
