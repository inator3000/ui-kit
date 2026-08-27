import assert from 'node:assert/strict'
import { readFile } from 'node:fs/promises'
import test from 'node:test'

const source = name => readFile(
  new URL(`../src/components/${name}`, import.meta.url),
  'utf8',
)

test('measurement explorer delegates geometry, pointer state, history, and ranges to bounded internals', async () => {
  const [explorer, chart, interaction, history, range, publicIndex] = await Promise.all([
    source('MeasurementExplorer.vue'),
    source('measurementChart.ts'),
    source('measurementChartInteraction.ts'),
    source('measurementHistory.ts'),
    source('measurementRange.ts'),
    readFile(new URL('../src/index.ts', import.meta.url), 'utf8'),
  ])

  assert.match(explorer, /from '\.\/measurementChart'/)
  assert.match(explorer, /from '\.\/measurementChartInteraction'/)
  assert.match(explorer, /from '\.\/measurementHistory'/)
  assert.match(explorer, /from '\.\/measurementRange'/)
  assert.doesNotMatch(explorer, /buildMeasurementAxisScale/)
  assert.doesNotMatch(explorer, /const brushPointerId =/)
  assert.doesNotMatch(explorer, /const months = new Map/)
  assert.doesNotMatch(explorer, /function normalizeInitialRange/)

  assert.ok(explorer.split('\n').length <= 1_100, 'MeasurementExplorer.vue must remain below 1,100 lines')
  assert.ok(chart.split('\n').length <= 240, 'measurementChart.ts must remain below 240 lines')
  assert.ok(interaction.split('\n').length <= 170, 'measurementChartInteraction.ts must remain below 170 lines')
  assert.ok(history.split('\n').length <= 180, 'measurementHistory.ts must remain below 180 lines')
  assert.ok(range.split('\n').length <= 160, 'measurementRange.ts must remain below 160 lines')

  assert.match(publicIndex, /MeasurementExplorer/)
  assert.doesNotMatch(publicIndex, /buildMeasurementChart|useMeasurementChartInteraction|useMeasurementRange/)
})
