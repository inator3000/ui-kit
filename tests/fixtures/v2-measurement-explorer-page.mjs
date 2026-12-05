// A v2 MeasurementExplorer on a phone-sized page, for
// v2-measurement-explorer-browser.test.mjs: a body-composition panel of ten
// parameters, a blood-pressure group summarised as "113 mmHg / 77 mmHg / 60 bpm",
// and a few more groups. `window.show({ pinned, source })` renders it with the
// newest weigh-in pinned (a snapshot: "Back to latest", "Copy link") or not,
// that weigh-in coming from `source`; `bare: true` renders it with no
// measurements at all. The page is a padded grid, as an
// application's page shell is.
import { createApp, h, nextTick, reactive } from 'vue'
import { ConfirmHost } from '../../dist/v2.js'
import { MeasurementExplorer } from '../../dist/v2-measurements.js'

const quantity = (key, name, unit, decimals, shortName = null) => ({
  id: key, key, name, short_name: shortName, value_type: 'quantity', canonical_unit: unit, display_unit: unit,
  decimals, origin: 'system', hidden: false, editable: true,
})
const member = (definition, order, axis = 'left') => ({
  sort_order: order, is_primary: order === 0, required: order === 0, chart_axis: axis, definition,
})
const group = (id, name, chartMode, definitions, order) => ({
  id, key: id, name, kind: 'panel', chart_mode: chartMode, origin: 'system', sort_order: order,
  members: definitions.map((definition, index) => member(definition, index)),
})

const body = [
  quantity('weight', 'Weight', 'kg', 2), quantity('bmi', 'BMI', 'kg/m²', 1),
  quantity('body_fat', 'Body fat', '%', 1), quantity('body_water', 'Body water', '%', 1),
  quantity('muscle_mass', 'Muscle mass', 'kg', 2), quantity('bone_mass', 'Bone mass', 'kg', 2),
  quantity('visceral_fat', 'Visceral fat', 'level', 0), quantity('bmr', 'Basal metabolic rate', 'kcal', 0, 'BMR'),
  quantity('protein', 'Protein', '%', 1), quantity('metabolic_age', 'Metabolic age', 'years', 0),
]
const bodyValues = [63.35, 21.4, 18.2, 57.9, 49.12, 2.61, 5, 1482, 18.6, 27]
const pressure = [
  quantity('systolic', 'Systolic', 'mmHg', 0), quantity('diastolic', 'Diastolic', 'mmHg', 0),
  quantity('pulse', 'Pulse', 'bpm', 0),
]
const groups = [
  group('body', 'Weight & body composition', 'primary', body, 0),
  group('dimensions', 'Body dimensions', 'primary', [quantity('waist', 'Waist', 'cm', 1)], 1),
  group('pressure', 'Blood pressure', 'all', pressure, 2),
  group('resting_hr', 'Resting heart rate', 'primary', [quantity('resting_hr', 'Resting heart rate', 'bpm', 0)], 3),
  group('temperature', 'Temperature', 'primary', [quantity('temperature', 'Temperature', '°C', 1)], 4),
]

const event = (id, groupId, measuredAt, definitions, values, source) => ({
  id, group_id: groupId, measured_at: measuredAt, source,
  values: definitions.map((definition, index) => ({
    id: `${id}-${definition.key}`, definition_id: definition.id, key: definition.key,
    value: values[index], provenance: 'measured',
  })),
})

const state = reactive({ pinned: true, source: 'xiaomi-scale', bare: false, loading: false, deletingId: null, key: 0 })
// What it told the page, in order: [event name, payload].
window.emitted = []
const told = name => (...args) => { window.emitted.push([name, JSON.parse(JSON.stringify(args.length === 1 ? args[0] : args))]) }

function repository() {
  return {
    groups,
    events: state.bare ? [] : [
      event('body-1', 'body', '2026-06-30T07:02:00Z', body, bodyValues.map(value => value * 1.02), 'xiaomi-scale'),
      event('body-2', 'body', '2026-07-14T23:11:00Z', body, bodyValues, state.source),
      event('dimensions-1', 'dimensions', '2026-07-10T08:00:00Z', groups[1].members.map(m => m.definition), [71.5], 'manual'),
      event('pressure-1', 'pressure', '2026-07-13T08:00:00Z', pressure, [113, 77, 60], 'manual'),
      event('resting-1', 'resting_hr', '2026-07-13T08:00:00Z', groups[3].members.map(m => m.definition), [58], 'manual'),
      event('temperature-1', 'temperature', '2026-07-12T08:00:00Z', groups[4].members.map(m => m.definition), [36.6], 'manual'),
    ],
  }
}

createApp({
  render: () => h('div', { id: 'page', style: { padding: '16px', display: 'grid', gap: '16px' } }, [h(MeasurementExplorer, {
    key: state.key,
    repository: repository(),
    initialGroupId: 'body',
    initialEventId: state.pinned ? 'body-2' : null,
    timezone: 'UTC',
    loading: state.loading,
    deletingId: state.deletingId,
    onDelete: told('delete'),
    onCopyEvent: told('copyEvent'),
    onCopyView: told('copyView'),
    'onUpdate:dateRange': told('dateRange'),
    'onUpdate:activeGroupId': told('activeGroupId'),
    'onUpdate:pinnedEventId': told('pinnedEventId'),
  }), h(ConfirmHost)]),
}).mount('#app')

window.show = async (next) => {
  Object.assign(state, { pinned: true, source: 'xiaomi-scale', bare: false, loading: false, deletingId: null }, next)
  window.emitted = []
  state.key += 1
  await nextTick()
  await nextTick()
}
