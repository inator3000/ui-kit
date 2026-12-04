// Helpers an application on v2 alone needs and used to reach only through the
// root entry (2.57.0): the single-flight `useAsyncAction`, the shared clock
// `useNowTick`, `timeAgo`'s words and a remembered range, `useRangePicker`.
// Read from the built `/v2` entry as an application imports it.
import assert from './support/assert.mjs'
import test, { mock } from 'node:test'

const { effectScope } = await import('vue')
const v2 = await import('../dist/v2.js')

test('/v2 useAsyncAction runs one action at a time and hands every caller its result', async () => {
  let calls = 0
  let release
  const gate = new Promise(resolve => { release = resolve })
  const action = v2.useAsyncAction(async (value) => {
    calls += 1
    await gate
    return value * 2
  })
  const first = action.run(21)
  const second = action.run(5)
  assert.equal(action.pending.value, true)
  assert.equal(first, second, 'a second press while pending joins the first run')
  release()
  assert.equal(await first, 42)
  assert.equal(calls, 1)
  assert.equal(action.pending.value, false)
  assert.equal(await action.run(1), 2, 'it runs again once settled')
})

test('/v2 timeAgo says how long ago or until, in a few letters', () => {
  mock.timers.enable({ apis: ['Date'], now: Date.parse('2026-12-04T12:00:00Z') })
  try {
    assert.equal(v2.timeAgo('2026-12-04T11:59:15Z'), '45s ago')
    assert.equal(v2.timeAgo('2026-12-04T09:00:00Z'), '3h ago')
    assert.equal(v2.timeAgo('2026-12-06T12:00:00Z'), 'in 2d')
    assert.equal(v2.timeAgo(null), '')
  } finally {
    mock.timers.reset()
  }
})

test('/v2 useNowTick moves every 10 seconds while a consumer is mounted', () => {
  mock.timers.enable({ apis: ['setInterval', 'Date'], now: 5_000_000 })
  const scope = effectScope()
  try {
    const now = scope.run(() => v2.useNowTick())
    assert.equal(now.value, 5_000_000)
    mock.timers.tick(10_000)
    assert.equal(now.value, 5_010_000)
  } finally {
    scope.stop()
    mock.timers.reset()
  }
})

test('/v2 useRangePicker names its ranges and changes only to an offered one', () => {
  const range = v2.useRangePicker(null, ['today', '7d', { value: 'all', label: 'All', disabled: true }], '7d')
  assert.deepEqual(range.options.map(option => [option.label, option.menuLabel]), [
    ['Today', 'Today'], ['7d', 'Last 7 days'], ['All', undefined],
  ])
  assert.equal(range.value.value, '7d')
  range.select('all')
  range.select('90d')
  assert.equal(range.value.value, '7d', 'a disabled or unknown range changes nothing')
  range.select('today')
  assert.equal(range.value.value, 'today')
  assert.deepEqual(v2.rangeOption('12h'), { value: '12h', label: '12h', menuLabel: 'Last 12 hours' })
})
