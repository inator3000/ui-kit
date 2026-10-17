// A ModalCard holding the naive popovers an application puts in a dialog,
// for modal-popovers.test.mjs: a filterable select with ten options, a date
// picker, a dropdown, a popselect and a tooltip. `window.open()` shows the
// dialog, `window.state` holds what the user picked.
import { createApp, h, nextTick, reactive } from 'vue'
import { NButton, NDatePicker, NDropdown, NPopselect, NSelect, NTooltip } from 'naive-ui'
import { ModalCard, ModalFooter, SoftButton } from '../../dist/index.js'

const options = Array.from({ length: 10 }, (_, index) => ({
  label: `Marker ${String(index + 1).padStart(2, '0')}`,
  value: `m${index + 1}`,
}))

const state = reactive({ show: false, marker: null, date: null, action: null, unit: 'mg' })
window.state = state

createApp({
  render: () => h(ModalCard, {
    show: state.show,
    title: 'Merge into marker',
    size: 'medium',
    'onUpdate:show': (value) => { state.show = value },
  }, {
    default: () => [
      h('p', 'The current marker will be archived. Results, aliases and condition links move to the selected marker.'),
      h('div', { id: 'marker' }, h(NSelect, {
        filterable: true,
        options,
        value: state.marker,
        placeholder: 'Choose a marker',
        'onUpdate:value': (value) => { state.marker = value },
      })),
      h('div', { id: 'date', style: 'margin-top: 12px' }, h(NDatePicker, {
        type: 'date',
        value: state.date,
        defaultCalendarStartTime: Date.UTC(2026, 0, 15),
        'onUpdate:value': (value) => { state.date = value },
      })),
      h('div', { style: 'display: flex; gap: 8px; margin-top: 12px' }, [
        h(NDropdown, {
          trigger: 'click',
          options: options.map(({ label, value }) => ({ label, key: value })),
          onSelect: (key) => { state.action = key },
        }, { default: () => h(NButton, { id: 'dropdown' }, { default: () => 'More' }) }),
        h(NPopselect, {
          value: state.unit,
          options: ['mg', 'g', 'kg', 'mmol/L', 'µmol/L', 'IU', 'mIU/L', 'ng/mL', 'pg/mL', '%'].map((unit) => ({ label: unit, value: unit })),
          'onUpdate:value': (value) => { state.unit = value },
        }, { default: () => h(NButton, { id: 'popselect' }, { default: () => state.unit }) }),
        h(NTooltip, { trigger: 'click' }, {
          trigger: () => h(NButton, { id: 'tooltip' }, { default: () => 'Why?' }),
          default: () => 'Merging keeps every result of both markers.',
        }),
      ]),
    ],
    footer: () => h(ModalFooter, null, { default: () => h(SoftButton, null, { default: () => 'Cancel' }) }),
  }),
}).mount('#app')

window.open = async () => {
  state.show = true
  await nextTick()
}
