// usePolling (kits audit 2026-10-12, X5): applications polled with a bare
// setInterval, so slow responses overlapped and could land out of order, and
// most kept polling in a hidden tab.
import assert from './support/assert.mjs'
import test, { mock } from 'node:test'

const { effectScope, nextTick, ref } = await import('vue')
const { usePolling } = await import('../dist/index.js')

// After the kit is loaded: a document whose visibility a test switches.
const page = Object.assign(new EventTarget(), { visibilityState: 'visible' })
globalThis.document = page
function setVisibility(state) {
  page.visibilityState = state
  page.dispatchEvent(new Event('visibilitychange'))
}

const flush = async () => {
  for (let i = 0; i < 5; i += 1) await Promise.resolve()
  await nextTick()
}

/** A task whose runs end when the test says so. */
function controlledTask() {
  const runs = []
  return {
    runs,
    task: () => new Promise(resolve => runs.push(resolve)),
    async finish() {
      runs.at(-1)()
      await flush()
    },
  }
}

function withPolling(task, options) {
  const scope = effectScope()
  const polling = scope.run(() => usePolling(task, options))
  return { polling, scope }
}

test('a run still in flight is not overlapped; the next interval starts when it ends', async () => {
  mock.timers.enable({ apis: ['setTimeout'] })
  try {
    const slow = controlledTask()
    const { polling, scope } = withPolling(slow.task, { intervalMs: 1000 })
    assert.equal(slow.runs.length, 1, 'runs at once')
    assert.equal(polling.running.value, true)
    mock.timers.tick(5000)
    await flush()
    assert.equal(slow.runs.length, 1, 'no second request while the first is pending')
    await polling.refresh()
    assert.equal(slow.runs.length, 1, 'a manual refresh waits for the run too')

    await slow.finish()
    assert.equal(polling.running.value, false)
    mock.timers.tick(999)
    await flush()
    assert.equal(slow.runs.length, 1)
    mock.timers.tick(1)
    await flush()
    assert.equal(slow.runs.length, 2)
    scope.stop()
  } finally {
    mock.timers.reset()
  }
})

test('a failing run does not stop polling', async () => {
  mock.timers.enable({ apis: ['setTimeout'] })
  try {
    let calls = 0
    const { scope } = withPolling(async () => {
      calls += 1
      throw new Error('503')
    }, { intervalMs: 100 })
    await flush()
    mock.timers.tick(100)
    await flush()
    assert.equal(calls, 2)
    scope.stop()
  } finally {
    mock.timers.reset()
  }
})

test('a hidden tab does not poll and catches up once it is shown', async () => {
  mock.timers.enable({ apis: ['setTimeout'] })
  try {
    let calls = 0
    const { scope } = withPolling(() => { calls += 1 }, { intervalMs: 100 })
    await flush()
    setVisibility('hidden')
    mock.timers.tick(1000)
    await flush()
    assert.equal(calls, 1)
    setVisibility('visible')
    await flush()
    assert.equal(calls, 2, 'runs as soon as the tab is visible')
    scope.stop()
  } finally {
    setVisibility('visible')
    mock.timers.reset()
  }
})

test('polling follows enabled, stop() and the end of its scope', async () => {
  mock.timers.enable({ apis: ['setTimeout'] })
  try {
    let calls = 0
    const enabled = ref(false)
    const { polling, scope } = withPolling(() => { calls += 1 }, { intervalMs: 100, enabled })
    await flush()
    mock.timers.tick(500)
    await flush()
    assert.equal(calls, 0, 'not while disabled')
    enabled.value = true
    await flush()
    assert.equal(calls, 1)
    polling.stop()
    mock.timers.tick(500)
    await flush()
    assert.equal(calls, 1, 'not after stop()')
    polling.start()
    await flush()
    assert.equal(calls, 2)
    scope.stop()
    mock.timers.tick(500)
    await flush()
    assert.equal(calls, 2, 'not after its scope ended')
  } finally {
    mock.timers.reset()
  }
})
