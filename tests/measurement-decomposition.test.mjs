import assert from 'node:assert/strict'
import { createHash } from 'node:crypto'
import { readFile } from 'node:fs/promises'
import test from 'node:test'
import ts from 'typescript'

const source = name => readFile(
  new URL(`../src/components/${name}`, import.meta.url),
  'utf8',
)

function moduleImports(contents, fileName, scriptKind = ts.ScriptKind.TS) {
  const file = ts.createSourceFile(
    fileName,
    contents,
    ts.ScriptTarget.Latest,
    true,
    scriptKind,
  )
  return file.statements
    .filter(ts.isImportDeclaration)
    .map(statement => statement.moduleSpecifier.text)
    .sort()
}

const sha256 = contents => createHash('sha256').update(contents).digest('hex')

test('measurement explorer delegates charting, comparison, layout, history, and ranges to bounded internals', async () => {
  const [
    explorer,
    style,
    chart,
    interaction,
    comparison,
    layout,
    history,
    range,
    publicIndex,
  ] = await Promise.all([
    source('MeasurementExplorer.vue'),
    source('measurementExplorer.css'),
    source('measurementChart.ts'),
    source('measurementChartInteraction.ts'),
    source('measurementComparison.ts'),
    source('measurementExplorerLayout.ts'),
    source('measurementHistory.ts'),
    source('measurementRange.ts'),
    readFile(new URL('../src/index.ts', import.meta.url), 'utf8'),
  ])

  const script = explorer.match(/<script setup lang="ts">\n([\s\S]*?)\n<\/script>/)?.[1]
  assert.ok(script, 'MeasurementExplorer.vue must keep a TypeScript setup script')
  assert.deepEqual(moduleImports(script, 'MeasurementExplorer.vue'), [
    '../types',
    './measurementChart',
    './measurementChartInteraction',
    './measurementComparison',
    './measurementExplorerLayout',
    './measurementHistory',
    './measurementModel',
    './measurementRange',
    './measurementTypes',
    '@vicons/ionicons5',
    'naive-ui',
    'vue',
  ])
  assert.deepEqual(moduleImports(comparison, 'measurementComparison.ts'), [
    '../types',
    './measurementTypes',
  ])
  assert.deepEqual(moduleImports(layout, 'measurementExplorerLayout.ts'), ['vue'])

  assert.doesNotMatch(explorer, /function comparisonTone/)
  assert.doesNotMatch(explorer, /new ResizeObserver/)
  assert.doesNotMatch(explorer, /\.measurement-explorer \{ display:/)
  assert.match(explorer, /from '\.\/measurementComparison'/)
  assert.match(explorer, /from '\.\/measurementExplorerLayout'/)
  assert.match(explorer, /<style scoped src="\.\/measurementExplorer\.css"><\/style>/)

  assert.ok(explorer.split('\n').length <= 875, 'MeasurementExplorer.vue must remain at or below 875 lines')
  assert.ok(style.split('\n').length <= 140, 'measurementExplorer.css must remain at or below 140 lines')
  assert.ok(chart.split('\n').length <= 240, 'measurementChart.ts must remain at or below 240 lines')
  assert.ok(interaction.split('\n').length <= 170, 'measurementChartInteraction.ts must remain at or below 170 lines')
  assert.ok(comparison.split('\n').length <= 110, 'measurementComparison.ts must remain at or below 110 lines')
  assert.ok(layout.split('\n').length <= 75, 'measurementExplorerLayout.ts must remain at or below 75 lines')
  assert.ok(history.split('\n').length <= 180, 'measurementHistory.ts must remain at or below 180 lines')
  assert.ok(range.split('\n').length <= 160, 'measurementRange.ts must remain at or below 160 lines')

  assert.match(publicIndex, /MeasurementExplorer/)
  assert.doesNotMatch(
    publicIndex,
    /measurementComparison|measurementExplorerLayout|measurementExplorer\.css/,
  )
})

test('measurement decomposition preserves the exact rendered template and style rule bytes', async () => {
  const [explorer, style] = await Promise.all([
    source('MeasurementExplorer.vue'),
    source('measurementExplorer.css'),
  ])
  const template = explorer.match(/<template>[\s\S]*<\/template>/)?.[0]
  assert.ok(template, 'MeasurementExplorer.vue must keep its template')

  assert.equal(
    sha256(template),
    '06c8cf0c3a50f35f788a143769e812b0b841e480874d44aa08b843041788755b',
  )
  assert.equal(
    sha256(style),
    '4b3c8fce8c62370fa1c8d824b67057be65b18a00f23d99acca4a50620dc34d8f',
  )
})
