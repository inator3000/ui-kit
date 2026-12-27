// A v2 MeasurementEventModal over a weight group and a blood-pressure group (two
// required parameters, an optional pulse), for v2-measurement-event-modal-browser.test.mjs.
// `window.setShown(show, saving, groupId)` shows or hides it, saving or not, on
// a group (weight by default); `window.submitted` lists the drafts it emitted.
import { createApp, h, nextTick, reactive } from 'vue'
import { useDateTimePreferences } from '../../dist/v2.js'
import { MeasurementEventModal } from '../../dist/v2-measurements.js'

const definition = {
  id: 'weight', key: 'weight', name: 'Weight', value_type: 'quantity', canonical_unit: 'kg', display_unit: 'kg',
  decimals: 1, origin: 'system', hidden: false, editable: true,
}
const repository = reactive({
  groups: [{
    id: 'weight-group', key: 'weight', name: 'Weight', kind: 'panel', chart_mode: 'primary', origin: 'system',
    sort_order: 0, members: [{ sort_order: 0, is_primary: true, required: true, chart_axis: 'left', definition }],
  }],
  events: [],
})
const bloodPressure = (key, name, required, order) => ({
  sort_order: order, is_primary: order === 0, required, chart_axis: 'left',
  definition: {
    id: key, key, name, value_type: 'quantity', canonical_unit: key === 'pulse' ? 'bpm' : 'mmHg',
    display_unit: key === 'pulse' ? 'bpm' : 'mmHg', decimals: 0, origin: 'system', hidden: false, editable: true,
  },
})
repository.groups.push({
  id: 'bp-group', key: 'blood_pressure', name: 'Blood pressure', kind: 'panel', chart_mode: 'primary',
  origin: 'system', sort_order: 1,
  members: [bloodPressure('systolic', 'Systolic', true, 0), bloodPressure('diastolic', 'Diastolic', true, 1),
    bloodPressure('pulse', 'Pulse', false, 2)],
})
// `window.addGroups(n)`: n more one-field groups (once each), so a phone's group row scrolls.
window.addGroups = (count) => {
  for (let index = 1; index <= count; index += 1) {
    if (repository.groups.some(group => group.id === `extra-${index}`)) continue
    repository.groups.push({
      id: `extra-${index}`, key: `extra_${index}`, name: `Extra group ${index}`, kind: 'panel', chart_mode: 'primary',
      origin: 'system', sort_order: 1 + index,
      members: [{ sort_order: 0, is_primary: true, required: true, chart_axis: 'left', definition: { ...definition, id: `extra-${index}-value`, key: `extra_${index}_value`, name: `Extra ${index}` } }],
    })
  }
}
const state = reactive({ show: false, saving: false, groupId: null })
window.submitted = []

createApp({
  render: () => h(MeasurementEventModal, {
    show: state.show,
    repository,
    saving: state.saving,
    initialGroupId: state.groupId,
    'onUpdate:show': (value) => { state.show = value },
    onSubmit: (draft) => { window.submitted.push(draft) },
  }),
}).mount('#app')

window.setShown = async (show, saving = false, groupId = null) => {
  state.show = show
  state.saving = saving
  state.groupId = groupId
  await nextTick()
}
window.isShown = () => state.show
window.setTimeZone = (zone) => { useDateTimePreferences().timeZone.value = zone }
