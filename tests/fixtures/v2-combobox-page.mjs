// A ComboBox on the page and one inside a Modal whose body scrolls, for
// v2-combobox-layout.test.mjs: the list lands under the control, as wide as
// it, on the top layer (not clipped by the body, over the dialog), and
// follows the control when the body scrolls.
import { createApp, h, ref } from 'vue'
import { Button, ComboBox, Field, FormStack, Modal, ModalFooter, TextInput } from '../../dist/v2.js'

const options = [
  { value: 1, label: 'Server' }, { value: 2, label: 'Phone' }, { value: 3, label: 'Display' },
  { value: 4, label: 'Printer' }, { value: 5, label: 'Router' }, { value: 6, label: 'Switch' },
  { value: 7, label: 'NAS' }, { value: 8, label: 'Camera' }, { value: 9, label: 'Lamp' },
]

createApp({
  setup() {
    const page = ref(null)
    const narrow = ref([7])
    const long = ref('long')
    const inModal = ref([])
    const open = ref(false)
    window.fixture = { open, page, inModal }
    return () => h('div', { style: { padding: '16px', width: '600px', boxSizing: 'border-box', background: 'var(--color-surface-0)', color: 'var(--color-text)', '--color-brand': '#ff7a1a' } }, [
      h(Field, { id: 'f-page', label: 'Class' }, () => h(ComboBox, { id: 'page-combo', modelValue: page.value, 'onUpdate:modelValue': v => { page.value = v }, options, placeholder: 'Pick a class' })),
      h('div', { style: { width: '240px' } }, h(Field, { id: 'f-narrow', label: 'Narrow' }, () => h(ComboBox, { id: 'narrow-combo', modelValue: narrow.value, 'onUpdate:modelValue': v => { narrow.value = v }, options, multiple: true }))),
      h('div', { style: { width: '200px' } }, h(Field, { id: 'f-long', label: 'Long' }, () => h(ComboBox, { id: 'long-combo', modelValue: long.value, 'onUpdate:modelValue': v => { long.value = v }, options: [{ value: 'long', label: 'A label far too long for a field two hundred pixels wide' }], clearable: true }))),
      h('div', { style: { width: '110px' } }, h(Field, { id: 'f-hint', label: 'Hint' }, () => h(ComboBox, { id: 'hint-combo', modelValue: [], options, multiple: true, placeholder: 'Any thing of any class' }))),
      h('button', { id: 'open', type: 'button', onClick: () => { open.value = true } }, 'Open'),
      h(Modal, { id: 'modal', show: open.value, 'onUpdate:show': v => { open.value = v }, title: 'Edit', size: 'compact' }, {
        default: () => h(FormStack, null, () => [
          ...Array.from({ length: 12 }, (_, i) => h(Field, { label: `Field ${i + 1}` }, () => h(TextInput, { id: `filler-${i + 1}` }))),
          h(Field, { id: 'f-modal', label: 'Classes' }, () => h(ComboBox, { id: 'modal-combo', modelValue: inModal.value, 'onUpdate:modelValue': v => { inModal.value = v }, options, multiple: true, placeholder: 'Server, Phone…' })),
          ...Array.from({ length: 6 }, (_, i) => h(Field, { label: `After ${i + 1}` }, () => h(TextInput, { id: `after-${i + 1}` }))),
        ]),
        footer: ({ requestClose }) => h(ModalFooter, null, () => [h(Button, { id: 'cancel', onClick: requestClose }, () => 'Cancel'), h(Button, { id: 'save', variant: 'primary' }, () => 'Save')]),
      }),
    ])
  },
}).mount('#app')
