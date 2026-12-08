import assert from './support/assert.mjs'
import test, { after } from 'node:test'
import { closeDom, loadModule } from './support/dom.mjs'

after(closeDom)

// The header's date and greeting helpers (they import the kit's date
// formatter, so Vite resolves the module as the build does).
const dashboardHeaderModel = () => loadModule('/src/v2/components/dashboardHeader.ts')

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
    'Sat, July 25, 2026\u00a0·\u00a0week\u00a030',
  )
  assert.equal(model.dashboardIsoWeek(new Date(2024, 11, 30, 13)), 1)
  assert.equal(model.dashboardIsoWeek(new Date(2025, 0, 1, 13)), 1)
  assert.equal(model.dashboardIsoWeek(new Date(2021, 0, 1, 13)), 53)
})

test('the dashboard date follows the page date format', async () => {
  const model = await dashboardHeaderModel()
  const { useDateTimePreferences: useDateTimeFormat } = await loadModule('/src/v2/datetime/preferences.ts')
  const { date } = useDateTimeFormat()
  try {
    date.value = 'dotted'
    assert.equal(model.dashboardDateLabel(new Date(2026, 6, 25, 13), 'en-US'), 'Sat, 25.07.2026\u00a0·\u00a0week\u00a030')
    date.value = 'named'
    assert.equal(model.dashboardDateLabel(new Date(2026, 6, 25, 13), 'en-US'), 'Sat, 25 Jul 2026\u00a0·\u00a0week\u00a030')
  } finally {
    date.value = 'auto'
  }
})
