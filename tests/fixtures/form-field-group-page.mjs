// A plain FormField and a FormField group in one FormStack, both with an
// error, for form-field-layout.test.mjs. The group holds what familyinator3000's
// "Others" field holds: a role picker, a search and a Done button.
import { createApp, h } from 'vue'
import { FormField, FormStack, SegmentedPicker } from '../../dist/index.js'

const roles = [
  { label: 'Witness', value: 'witness' },
  { label: 'Godparent', value: 'godparent' },
  { label: 'Officiant', value: 'officiant' },
]

createApp({
  render: () => h('div', { id: 'frame', style: 'width: 520px; padding: 20px' }, h(FormStack, null, () => [
    h(FormField, { id: 'plain', label: 'Place', error: 'Pick a place from the list.' }, () => h('input', { id: 'plain-control' })),
    h(FormField, { id: 'group', label: 'Others', group: true, error: 'Choose a role first.' }, () => [
      h('div', { id: 'group-picker' }, h(SegmentedPicker, { modelValue: 'witness', options: roles, ariaLabel: 'Role' })),
      h('input', { id: 'group-search', placeholder: 'Find a person' }),
      h('button', { id: 'group-done', type: 'button' }, 'Done'),
    ]),
  ])),
}).mount('#app')
