import assert from 'node:assert/strict'
import { readFile } from 'node:fs/promises'
import test from 'node:test'
import ts from 'typescript'

async function dashboardHeaderModel() {
  const source = await readFile(
    new URL('../src/components/dashboardHeader.ts', import.meta.url),
    'utf8',
  )
  const { outputText } = ts.transpileModule(source, {
    compilerOptions: { module: ts.ModuleKind.ESNext, target: ts.ScriptTarget.ES2022 },
  })
  return import(`data:text/javascript;base64,${Buffer.from(outputText).toString('base64')}`)
}

test('dashboard greeting follows the canonical local-time day parts', async () => {
  const model = await dashboardHeaderModel()
  const at = (hour, minute) => new Date(2026, 6, 25, hour, minute)

  assert.equal(model.dashboardGreeting(at(4, 59)), 'Late night')
  assert.equal(model.dashboardGreeting(at(5, 0)), 'Good morning')
  assert.equal(model.dashboardGreeting(at(11, 59)), 'Good morning')
  assert.equal(model.dashboardGreeting(at(12, 0)), 'Good afternoon')
  assert.equal(model.dashboardGreeting(at(17, 59)), 'Good afternoon')
  assert.equal(model.dashboardGreeting(at(18, 0)), 'Good evening')
  assert.equal(model.dashboardGreeting(at(21, 59)), 'Good evening')
  assert.equal(model.dashboardGreeting(at(22, 0)), 'Late night')
})

test('dashboard date includes the canonical local date and ISO week', async () => {
  const model = await dashboardHeaderModel()

  assert.equal(
    model.dashboardDateLabel(new Date(2026, 6, 25, 13), 'en-US'),
    'Sat, July 25, 2026 · week 30',
  )
  assert.equal(model.dashboardIsoWeek(new Date(2024, 11, 30, 13)), 1)
  assert.equal(model.dashboardIsoWeek(new Date(2025, 0, 1, 13)), 1)
  assert.equal(model.dashboardIsoWeek(new Date(2021, 0, 1, 13)), 53)
})

test('dashboard header owns the shared greeting and forwards only contextual slots', async () => {
  const source = await readFile(
    new URL('../src/components/DashboardHeader.vue', import.meta.url),
    'utf8',
  )

  assert.match(source, /import \{ useNowTick \}/)
  assert.match(source, /<PageHeader collapse-actions-on-mobile>/)
  assert.match(source, /<slot name="meta"/)
  assert.match(source, /<slot name="actions"/)
  assert.match(source, /<slot name="mobile-actions"/)
  assert.match(source, /--color-brand/)
  assert.match(source, /font-family: 'JetBrains Mono'/)
  assert.doesNotMatch(source, /workspace|Personal|activeWorkspace/i)
})
