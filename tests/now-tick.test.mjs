import assert from './support/assert.mjs'
import test, { after, mock } from 'node:test'
import { fileURLToPath } from 'node:url'
import { createServer } from 'vite'

const vite = await createServer({
  root: fileURLToPath(new URL('..', import.meta.url)),
  server: { middlewareMode: true },
  appType: 'custom',
  logLevel: 'silent',
})
const { effectScope } = await import('vue')
const { useNowTick } = await vite.ssrLoadModule('/src/v2/composables/useNowTick.ts')
after(() => vite.close())

/** Mounts one consumer of the shared clock; `stop()` unmounts it. */
function mountConsumer() {
  const scope = effectScope()
  const now = scope.run(() => useNowTick())
  return { now, stop: () => scope.stop() }
}

test('a page mounted after every consumer left reads the current time at once', () => {
  mock.timers.enable({ apis: ['setInterval', 'Date'], now: 1_000_000 })
  const first = mountConsumer()
  let second
  try {
    assert.equal(first.now.value, 1_000_000)
    first.stop()

    // A pause of 7 minutes with nothing on screen that renders relative time.
    mock.timers.tick(7 * 60_000)

    second = mountConsumer()
    assert.equal(second.now.value, 1_000_000 + 7 * 60_000)

    // The shared clock still ticks for the new consumer.
    mock.timers.tick(10_000)
    assert.equal(second.now.value, 1_000_000 + 7 * 60_000 + 10_000)
  } finally {
    first.stop()
    second?.stop()
    mock.timers.reset()
  }
})

test('consumers mounted together share one clock', () => {
  mock.timers.enable({ apis: ['setInterval', 'Date'], now: 2_000_000 })
  const first = mountConsumer()
  const second = mountConsumer()
  try {
    // One ref, one tick: relative timestamps on a page stay in step.
    assert.equal(second.now, first.now)
    mock.timers.tick(10_000)
    assert.equal(first.now.value, 2_010_000)
  } finally {
    first.stop()
    second.stop()
    mock.timers.reset()
  }
})
