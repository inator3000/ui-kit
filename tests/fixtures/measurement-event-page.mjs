// A MeasurementEventModal over a one-group (weight) repository, for
// measurement-event-modal.test.mjs. `window.setShown(show, saving)` shows or hides it, saving or not;
// `window.submitted` lists the drafts it emitted.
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
const state = reactive({ show: false, saving: false })
window.submitted = []

createApp({
  render: () => h(MeasurementEventModal, {
    show: state.show,
    repository,
    saving: state.saving,
    'onUpdate:show': (value) => { state.show = value },
    onSubmit: (draft) => { window.submitted.push(draft) },
  }),
}).mount('#app')

window.setShown = async (show, saving = false) => {
  state.show = show
  state.saving = saving
  await nextTick()
}
window.isShown = () => state.show
