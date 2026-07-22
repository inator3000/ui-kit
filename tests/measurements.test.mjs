import assert from 'node:assert/strict'
import { readFile } from 'node:fs/promises'
import test from 'node:test'
import ts from 'typescript'

const component = name => readFile(
  new URL(`../src/components/${name}.vue`, import.meta.url),
  'utf8',
)

async function measurementModel() {
  const source = await readFile(new URL('../src/components/measurementModel.ts', import.meta.url), 'utf8')
  const { outputText } = ts.transpileModule(source, {
    compilerOptions: { module: ts.ModuleKind.ESNext, target: ts.ScriptTarget.ES2022 },
  })
  return import(`data:text/javascript;base64,${Buffer.from(outputText).toString('base64')}`)
}

const definition = (id, key, unit = '') => ({
  id, key, name: key, value_type: 'number', canonical_unit: unit, display_unit: unit,
  decimals: 0, origin: 'system', hidden: false, editable: false,
})

const member = (definition, required, chart_axis = 'left') => ({
  sort_order: 0, is_primary: false, required, chart_axis, definition,
})

const event = (id, group_id, measured_at, values) => ({
  id, group_id, measured_at, source: 'manual',
  values: values.map(([definition_id, value], index) => ({
    id: `${id}-${index}`, definition_id, key: definition_id, value, provenance: 'manual',
  })),
})

test('measurement explorer reports its active group for contextual host actions', async () => {
  const explorer = await component('MeasurementExplorer')

  assert.match(explorer, /'update:activeGroupId': \[groupId: EntityId \| null\]/)
  assert.match(explorer, /\(groupId\) => emit\('update:activeGroupId', groupId\)/)
  assert.match(explorer, /\{ immediate: true, flush: 'sync' \}/)
})

test('measurement event modal prefers the host-provided group before fallbacks', async () => {
  const modal = await component('MeasurementEventModal')

  assert.match(modal, /groups\.value\.find\(\(item\) => item\.id === props\.initialGroupId\)/)
  assert.match(modal, /\?\? groups\.value\.find\(\(item\) => item\.key === 'weight'\)/)
})

test('measurement modal supports metadata-promoted optional fields without changing required validation', async () => {
  const modal = await component('MeasurementEventModal')
  const model = await measurementModel()

  assert.deepEqual(
    model.measurementGroupVisibleOptionalKeys({ metadata: { entry_visible_optional_keys: ['resting_hr', '', 7] } }),
    ['resting_hr'],
  )
  assert.deepEqual(model.measurementGroupVisibleOptionalKeys({ metadata: {} }), [])
  assert.deepEqual(model.measurementGroupVisibleOptionalKeys({ metadata: { entry_visible_optional_keys: true } }), [])
  assert.match(modal, /member\.required \|\| visibleOptionalKeys\.value\.has\(member\.definition\.key\)/)
  assert.match(modal, /expandedEntryLayout = computed\(\(\) => visibleOptionalKeys\.value\.size > 0\)/)
  assert.match(modal, /'ak-measurement-event-values--expanded-entry': expandedEntryLayout/)
  assert.match(modal, /requiredMembers\.value\.every/)
  assert.match(modal, /requiredMembers\.length && deferredOptionalMembers\.length/)
})

test('foreign composite events project only into groups whose required definitions they satisfy', async () => {
  const model = await measurementModel()
  const sys = definition('sys', 'systolic_bp', 'mmHg')
  const dia = definition('dia', 'diastolic_bp', 'mmHg')
  const pulse = definition('pulse', 'resting_hr', 'bpm')
  const bp = {
    id: 'bp', key: 'blood_pressure', name: 'Blood pressure', kind: 'panel', chart_mode: 'all',
    origin: 'system', sort_order: 0, members: [member(sys, true), member(dia, true), member(pulse, false, 'right')],
  }
  const hr = {
    id: 'hr', key: 'resting_heart_rate', name: 'Resting heart rate', kind: 'panel', chart_mode: 'primary',
    origin: 'system', sort_order: 1, members: [member(pulse, true)],
  }
  const bpCapture = event('bp-capture', 'bp', '2026-07-22T10:00:00Z', [['sys', 120], ['dia', 80], ['pulse', 68]])
  const hrCapture = event('hr-capture', 'hr', '2026-07-22T11:00:00Z', [['pulse', 70]])
  const incompleteForeign = event('incomplete', 'other', '2026-07-22T12:00:00Z', [['sys', 125]])

  assert.equal(model.measurementEventBelongsToGroup(bpCapture, hr), true)
  assert.equal(model.measurementEventBelongsToGroup(hrCapture, bp), false)
  assert.equal(model.measurementEventBelongsToGroup(incompleteForeign, bp), false)
  assert.deepEqual(
    model.measurementEventsForGroup([hrCapture, bpCapture, incompleteForeign], hr).map(row => row.id),
    ['bp-capture', 'hr-capture'],
  )
})

test('composite group summary uses one latest complete snapshot and never borrows an older optional value', async () => {
  const model = await measurementModel()
  const sys = definition('sys', 'systolic_bp', 'mmHg')
  const dia = definition('dia', 'diastolic_bp', 'mmHg')
  const pulse = definition('pulse', 'resting_hr', 'bpm')
  const bp = {
    id: 'bp', key: 'blood_pressure', name: 'Blood pressure', kind: 'panel', chart_mode: 'all',
    origin: 'system', sort_order: 0, members: [member(sys, true), member(dia, true), member(pulse, false, 'right')],
  }
  const olderWithPulse = event('older', 'bp', '2026-07-22T10:00:00Z', [['sys', 120], ['dia', 80], ['pulse', 68]])
  const latestWithoutPulse = event('latest', 'bp', '2026-07-22T11:00:00Z', [['sys', 118], ['dia', 78]])
  const newestIncomplete = event('incomplete', 'bp', '2026-07-22T12:00:00Z', [['sys', 110], ['pulse', 65]])

  const snapshot = model.latestMeasurementSnapshot(
    [olderWithPulse, latestWithoutPulse, newestIncomplete], bp, ['sys', 'dia', 'pulse'],
  )
  assert.equal(snapshot.id, 'latest')
  assert.deepEqual(snapshot.values.map(value => value.definition_id), ['sys', 'dia'])
})

test('left and right measurement chart axes build independent domains', async () => {
  const model = await measurementModel()
  const left = model.buildMeasurementAxisScale([80, 120], 20, 200)
  const right = model.buildMeasurementAxisScale([60, 72], 20, 200)
  const leftAgain = model.buildMeasurementAxisScale([80, 120], 20, 200)

  assert.ok(left && right)
  assert.equal(left.min, leftAgain.min)
  assert.equal(left.max, leftAgain.max)
  assert.ok(left.min <= 80 && left.max >= 120)
  assert.ok(right.min <= 60 && right.max >= 72)
  assert.ok(left.y(120) < left.y(80))
  assert.ok(right.y(72) < right.y(60))
})

test('measurement chart reserves a right axis for right-side data or targets', async () => {
  const explorer = await component('MeasurementExplorer')

  assert.match(explorer, /item\.axis === 'right' && \(/)
  assert.match(explorer, /item\.rows\.length/)
  assert.match(explorer, /finiteNumber\(item\.definition\.target_low\)/)
  assert.match(explorer, /finiteNumber\(item\.definition\.target_high\)/)
  assert.match(explorer, /rightTicks: rightAxis\?\.ticks \?\? \[\]/)
  assert.match(explorer, /rightAxisUnit && chart\.rightTicks\.length/)
})

test('projected event deletion names the complete origin-group event', async () => {
  const explorer = await component('MeasurementExplorer')

  assert.match(explorer, /`Delete this complete \$\{origin\.name\} event\?`/)
  assert.match(explorer, /\{\{ deleteConfirmation\(event\) \}\}/)
})
