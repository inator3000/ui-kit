// Every v2 control in a Field inside a FormStack, for v2-inputs-layout.test.mjs:
// their height and their width in a field, the focus ring, what a hover does
// (nothing), the invalid colour; a clearable Select reaching null by
// keyboard; a TextArea with preset text and a SegmentedPicker inside a
// Modal opened later; a small SearchInput beside a small SegmentedPicker
// and a toolbar Button, a toolbar's row.
import { createApp, h, ref } from 'vue'
import { Button, Checkbox, DateInput, Field, FormGrid, FormStack, Modal, NumberInput, Radio, RadioGroup, SearchInput, SegmentedPicker, Select, TextArea, TextInput, Toggle, ToggleField } from '../../dist/v2.js'

createApp({
  setup() {
    const text = ref('')
    const number = ref(null)
    const date = ref(null)
    const choice = ref(null)
    const on = ref(false)
    const checked = ref(false)
    const radio = ref('a')
    const segment = ref('owned')
    const hidden = ref('wanted')
    const notes = ref('')
    const cleared = ref('EUR')
    const open = ref(false)
    window.fixture = { text, date, cleared, open }
    return () => h('div', { style: { padding: '16px', width: '372px', boxSizing: 'border-box', background: 'var(--color-surface-0)', color: 'var(--color-text)', '--color-brand': '#ff7a1a' } }, [
      h(FormStack, { id: 'stack' }, () => [
        h(Field, { id: 'f-text', label: 'Name' }, () => h(TextInput, { id: 'text', modelValue: text.value, 'onUpdate:modelValue': v => { text.value = v }, placeholder: 'Sony' })),
        h(Field, { id: 'f-invalid', label: 'Serial', error: 'Too long' }, () => h(TextInput, { id: 'invalid', modelValue: 'x' })),
        h(FormGrid, null, () => [
          h(Field, { id: 'f-number', label: 'Price' }, () => h(NumberInput, { id: 'number', modelValue: number.value, 'onUpdate:modelValue': v => { number.value = v }, prefix: '€', precision: 2 })),
          h(Field, { id: 'f-date', label: 'Bought on' }, () => h(DateInput, { id: 'date', modelValue: date.value, 'onUpdate:modelValue': v => { date.value = v }, placeholder: 'Pick a date', clearable: true })),
        ]),
        h(Field, { id: 'f-select', label: 'Currency' }, () => h(Select, { id: 'select', modelValue: choice.value, 'onUpdate:modelValue': v => { choice.value = v }, options: [{ value: 'EUR', label: 'Euro' }, { value: 'UAH', label: 'Hryvnia' }], placeholder: 'Pick' })),
        h(Field, { id: 'f-notes', label: 'Notes' }, () => h(TextArea, { id: 'notes', modelValue: notes.value, 'onUpdate:modelValue': v => { notes.value = v }, minRows: 2, maxRows: 4 })),
        h(Field, { id: 'f-segments', label: 'Status', group: true }, () => h(SegmentedPicker, { id: 'segments', modelValue: segment.value, 'onUpdate:modelValue': v => { segment.value = v }, options: [{ value: 'owned', label: 'Owned' }, { value: 'wanted', label: 'Wanted' }, { value: 'gone', label: 'Gone' }], ariaLabel: 'Status' })),
        h(ToggleField, { id: 'toggle-field', modelValue: on.value, 'onUpdate:modelValue': v => { on.value = v }, label: 'It is a place', description: 'A room, shelf or box.' }),
        h(Checkbox, { id: 'check', modelValue: checked.value, 'onUpdate:modelValue': v => { checked.value = v } }, () => 'Keep the photos'),
        h(RadioGroup, { id: 'radios', modelValue: radio.value, 'onUpdate:modelValue': v => { radio.value = v }, 'aria-label': 'Where' }, () => [
          h(Radio, { id: 'radio-a', value: 'a' }, () => 'Move them to the top level'),
          h(Radio, { id: 'radio-b', value: 'b', description: 'no undo' }, () => 'Delete them too'),
        ]),
        h('div', null, h(Toggle, { id: 'toggle', modelValue: true, 'aria-label': 'Bare' })),
        h(Field, { id: 'f-clear', label: 'Currency, clearable' }, () => h(Select, { id: 'select-clear', modelValue: cleared.value, 'onUpdate:modelValue': v => { cleared.value = v }, options: [{ value: 'EUR', label: 'Euro' }, { value: 'UAH', label: 'Hryvnia' }], placeholder: 'Pick', clearable: true })),
        h(Button, { id: 'open-modal', onClick: () => { open.value = true } }, () => 'Open'),
        // A picker under a later overlay with no z-index (a sheet's sticky footer): the overlay covers all of it, labels included.
        h('div', { style: { position: 'relative' } }, [
          h(SegmentedPicker, { id: 'covered-segments', modelValue: 'wanted', options: [{ value: 'owned', label: 'Owned' }, { value: 'wanted', label: 'Wanted' }, { value: 'gone', label: 'Gone' }], ariaLabel: 'Covered' }),
          h('div', { id: 'cover', style: { position: 'absolute', inset: '0', background: 'rgba(0, 0, 0, .5)' } }),
        ]),
      ]),
      // Beside the column, so the page grows no taller.
      h('div', { id: 'toolbar', style: { position: 'absolute', top: '16px', left: '420px', width: '420px', display: 'flex', alignItems: 'center', gap: '8px' } }, [
        h(SearchInput, { id: 'small-search', modelValue: 'tok', size: 'small', style: { flex: '1 1 160px' } }),
        h(SegmentedPicker, { id: 'small-segments', modelValue: 'owned', options: [{ value: 'owned', label: 'Owned' }, { value: 'gone', label: 'Gone' }], ariaLabel: 'Small', size: 'small', fit: 'content' }),
        h(Button, { id: 'toolbar-button', size: 'toolbar' }, () => 'Done'),
      ]),
      h(Modal, { id: 'modal', show: open.value, 'onUpdate:show': v => { open.value = v }, title: 'Edit', size: 'compact' }, () => h(FormStack, null, () => [
        h(Field, { id: 'f-preset', label: 'Preset' }, () => h(TextArea, { id: 'preset', modelValue: 'a\nb\nc\nd\ne\nf', minRows: 2, maxRows: 4 })),
        h(Field, { id: 'f-modal-segments', label: 'Status', group: true }, () => h(SegmentedPicker, { id: 'modal-segments', modelValue: hidden.value, 'onUpdate:modelValue': v => { hidden.value = v }, options: [{ value: 'owned', label: 'Owned' }, { value: 'wanted', label: 'Wanted' }, { value: 'gone', label: 'Gone' }], ariaLabel: 'Status' })),
      ])),
    ])
  },
}).mount('#app')
