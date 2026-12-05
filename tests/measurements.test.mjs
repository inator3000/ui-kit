import assert from './support/assert.mjs'
import { readFile } from 'node:fs/promises'
import test from 'node:test'
import ts from 'typescript'

const componentModule = name => readFile(
  new URL(`../src/v2/measurements/${name}.ts`, import.meta.url),
  'utf8',
)

async function measurementModel() {
  const source = await readFile(new URL('../src/v2/measurements/measurementModel.ts', import.meta.url), 'utf8')
  const { outputText } = ts.transpileModule(source, {
    compilerOptions: { module: ts.ModuleKind.ESNext, target: ts.ScriptTarget.ES2022 },
  })
  return import(`data:text/javascript;base64,${Buffer.from(outputText).toString('base64')}`)
}

async function measurementComparison() {
  const source = await componentModule('measurementComparison')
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

test('measurement metadata exposes only valid promoted optional fields', async () => {
  const model = await measurementModel()

  assert.deepEqual(
    model.measurementGroupVisibleOptionalKeys({ metadata: { entry_visible_optional_keys: ['resting_hr', '', 7] } }),
    ['resting_hr'],
  )
  assert.deepEqual(model.measurementGroupVisibleOptionalKeys({ metadata: {} }), [])
  assert.deepEqual(model.measurementGroupVisibleOptionalKeys({ metadata: { entry_visible_optional_keys: true } }), [])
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

test('measurement group events use the backend measured-at and id order', async () => {
  const model = await measurementModel()
  const weight = definition('weight', 'weight', 'kg')
  const group = {
    id: 'weight-group', key: 'weight', name: 'Weight', kind: 'metric', chart_mode: 'primary',
    origin: 'system', sort_order: 0, members: [member(weight, true)],
  }
  const measuredAt = '2026-07-22T10:00:00Z'
  const laterId = event('019f0000-0000-7000-9000-000000000002', group.id, measuredAt, [['weight', 72]])
  const earlierId = event('019f0000-0000-7000-9000-000000000001', group.id, measuredAt, [['weight', 71]])

  assert.deepEqual(
    model.measurementEventsForGroup([laterId, earlierId], group).map(row => row.id),
    [earlierId.id, laterId.id],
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

test('measurement comparison preserves previous, latest, target, and precision semantics', async () => {
  const comparison = await measurementComparison()
  const weight = {
    ...definition('weight', 'weight', 'kg'),
    decimals: 1,
    target_low: 70,
    target_high: 72,
  }
  const weightMember = member(weight, true)
  const older = event('older', 'weight', '2026-07-22T10:00:00Z', [['weight', 70]])
  const latest = event('latest', 'weight', '2026-07-22T11:00:00Z', [['weight', 71]])
  const at = row => ({ event: row, value: row.values[0] })

  assert.deepEqual(comparison.measurementMemberComparison({
    displayed: at(latest),
    events: [older, latest],
    latest: at(latest),
    member: weightMember,
    snapshotActive: false,
  }), { label: '+1.0 kg', tone: 'toward-target' })
  assert.deepEqual(comparison.measurementMemberComparison({
    displayed: at(older),
    events: [older, latest],
    latest: at(latest),
    member: weightMember,
    snapshotActive: true,
  }), { label: '−1.0 kg vs latest', tone: 'away-from-target' })
  assert.deepEqual(comparison.measurementMemberComparison({
    displayed: null,
    events: [older, latest],
    latest: at(latest),
    member: weightMember,
    snapshotActive: true,
  }), { label: 'Not measured', tone: 'neutral' })
})

test('date-only imports preserve calendar precision in measurement history', async () => {
  const model = await measurementModel()
  const imported = {
    ...event('date-only', 'weight', '2020-04-03T09:30:00+03:00', [['weight', 71.4]]),
    metadata: {
      measurement_import: {
        date_precision: 'date',
        measured_on: '2020-04-03',
        measured_at_raw: '03.04.2020',
      },
    },
  }

  assert.deepEqual(model.measurementImportDateOnlyMetadata(imported), {
    datePrecision: 'date',
    measuredOn: '2020-04-03',
    measuredAtRaw: '03.04.2020',
  })
  assert.equal(model.measurementImportDateOnlyMetadata({ ...imported, metadata: {} }), null)
  const impossibleDate = {
    ...imported,
    measured_at: '2023-03-01T00:30:00Z',
    metadata: {
      measurement_import: {
        date_precision: 'date',
        measured_on: '2023-02-29',
      },
    },
  }
  const validLeapDate = {
    ...impossibleDate,
    metadata: {
      measurement_import: {
        date_precision: 'date',
        measured_on: '2024-02-29',
      },
    },
  }
  assert.equal(model.measurementImportDateOnlyMetadata(impossibleDate), null)
  assert.equal(model.measurementEventChartTimestamp(impossibleDate, 'UTC'), Date.parse(impossibleDate.measured_at))
  assert.equal(model.measurementEventDateKey(impossibleDate, 'America/Los_Angeles'), '2023-02-28')
  assert.equal(model.measurementImportDateOnlyMetadata(validLeapDate)?.measuredOn, '2024-02-29')
  assert.equal(model.measurementEventChartTimestamp(imported), new Date(2020, 3, 3, 12).getTime())
  assert.equal(model.measurementEventChartTimestamp({
    ...imported,
    measured_at: '2020-04-03T23:59:59-10:00',
  }), new Date(2020, 3, 3, 12).getTime())
  const exact = event('exact-time', 'weight', '2020-04-03T09:30:00+03:00', [['weight', 71.4]])
  assert.equal(model.measurementEventChartTimestamp(exact), Date.parse(exact.measured_at))
  assert.deepEqual(model.measurementChartDateOptions(0, true), { day: 'numeric', month: 'short' })
  assert.deepEqual(model.measurementChartDateOptions(0, false), {
    day: 'numeric', month: 'short', hour: '2-digit', minute: '2-digit',
  })

})

test('measurement date ranges preserve explicit timezone and date-only calendar semantics', async () => {
  const model = await measurementModel()
  const exact = event('night', 'bp', '2023-08-03T00:02:00+03:00', [['sys', 120]])
  const dateOnly = {
    ...event('date-only', 'bp', '2023-08-03T09:30:00+03:00', [['sys', 118]]),
    metadata: {
      measurement_import: {
        date_precision: 'date',
        measured_on: '2023-08-03',
      },
    },
  }

  assert.equal(model.measurementEventDateKey(exact, 'Europe/Kyiv'), '2023-08-03')
  assert.equal(model.canonicalMeasurementTimeZone('Europe/Kiev'), 'Europe/Kyiv')
  assert.equal(model.canonicalMeasurementTimeZone('Europe/Kyiv'), 'Europe/Kyiv')
  assert.equal(model.canonicalMeasurementTimeZone('America/Los_Angeles'), 'America/Los_Angeles')
  assert.equal(model.measurementEventDateKey(exact, 'America/Los_Angeles'), '2023-08-02')
  assert.equal(model.measurementEventDateKey(dateOnly, 'America/Los_Angeles'), '2023-08-03')
  assert.deepEqual(
    model.measurementEventsInDateRange([exact, dateOnly], '2023-08-03', '2023-08-03', 'Europe/Kyiv').map(row => row.id),
    ['night', 'date-only'],
  )
  assert.deepEqual(
    model.measurementEventsInDateRange([exact, dateOnly], '2023-08-03', '2023-08-03', 'America/Los_Angeles').map(row => row.id),
    ['date-only'],
  )
  assert.equal(
    model.measurementDateKeyInTimeZone(new Date(model.measurementDateKeyTimestamp('2023-08-03', false, 'Europe/Kyiv')), 'Europe/Kyiv'),
    '2023-08-03',
  )
  assert.deepEqual(
    model.measurementPresetDateRange('7d', new Date('2024-01-01T00:30:00Z'), 'America/Los_Angeles'),
    { dateFrom: '2023-12-25', dateTo: '2023-12-31' },
  )
})
