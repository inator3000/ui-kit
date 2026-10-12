// A MeasurementEventModal over a one-group (weight) repository, for
// measurement-event-modal.test.mjs. `window.setShown(true|false)` shows or hides it.
import { createApp, h, nextTick, reactive } from 'vue'
import { MeasurementEventModal } from '../../dist/index.js'

const definition = {
  id: 'weight', key: 'weight', name: 'Weight', value_type: 'quantity', canonical_unit: 'kg', display_unit: 'kg',
  decimals: 1, origin: 'system', hidden: false, editable: true,
}
const repository = {
  groups: [{
    id: 'weight-group', key: 'weight', name: 'Weight', kind: 'panel', chart_mode: 'primary', origin: 'system',
    sort_order: 0, members: [{ sort_order: 0, is_primary: true, required: true, chart_axis: 'left', definition }],
  }],
  events: [],
}
const state = reactive({ show: false })

createApp({
  render: () => h(MeasurementEventModal, {
    show: state.show,
    repository,
    'onUpdate:show': (value) => { state.show = value },
  }),
}).mount('#app')

window.setShown = async (show) => {
  state.show = show
  await nextTick()
}
