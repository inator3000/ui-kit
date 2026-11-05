import assert from './support/assert.mjs'
import test from 'node:test'

import { createMemoryHistory, createRouter } from 'vue-router'

import { installInatorRouterLifecycle } from '../dist/runtime.js'

// After a deploy the server no longer has the previous build's chunks: an
// open tab that navigates to a route it has not loaded yet gets a rejected
// dynamic import, and without recovery the click does nothing.
const staleChunk = () => new TypeError(
  'Failed to fetch dynamically imported module: https://app.test/assets/HistoryView-OLDHASH.js',
)

/** A browser window: one tab's location, its session storage and its events. */
function fakeWindow(href, storage = new Map()) {
  const listeners = new Map()
  const loads = []
  const window = {
    loads,
    storage,
    location: {
      href,
      assign(url) { loads.push(['assign', url]) },
      reload() { loads.push(['reload', window.location.href]) },
    },
    sessionStorage: {
      getItem: key => storage.get(key) ?? null,
      setItem: (key, value) => { storage.set(key, String(value)) },
    },
    addEventListener(type, listener) { listeners.set(type, listener) },
    removeEventListener(type, listener) {
      if (listeners.get(type) === listener) listeners.delete(type)
    },
    dispatch(type, payload) {
      const event = { type, payload, defaultPrevented: false, preventDefault() { this.defaultPrevented = true } }
      listeners.get(type)?.(event)
      return event
    },
    listening: type => listeners.has(type),
  }
  return window
}

/** One page load of the application: a router with a lazy History route. */
async function openApp(window, { buildId = 'build-1', history = async () => { throw staleChunk() } } = {}) {
  const router = createRouter({
    history: createMemoryHistory(),
    routes: [
      { path: '/', component: { render: () => null } },
      { path: '/history', component: history },
    ],
  })
  const lifecycle = installInatorRouterLifecycle({
    router,
    bootstrap: () => {},
    isAuthenticated: () => true,
    appTitle: 'Testinator3000',
    document: null,
    window,
    buildId,
  })
  await router.push('/')
  return { router, lifecycle }
}

test('a route whose chunk is gone after a deploy is opened with one full page load', async () => {
  const window = fakeWindow('https://app.test/')
  const { router } = await openApp(window)

  await assert.rejects(router.push('/history?range=week'), /dynamically imported module/)

  assert.deepEqual(window.loads, [['assign', 'https://app.test/history?range=week']])
})

test('a chunk that is missing in the current build reloads its route at most once', async () => {
  const storage = new Map()
  const first = fakeWindow('https://app.test/', storage)
  await assert.rejects((await openApp(first)).router.push('/history'))
  assert.equal(first.loads.length, 1)

  // The reload lands on the same build and the chunk is still missing:
  // the error reaches the application instead of reloading in a loop.
  const reloaded = fakeWindow('https://app.test/history', storage)
  const { router } = await openApp(reloaded)
  await assert.rejects(router.push('/history'), /dynamically imported module/)
  reloaded.dispatch('vite:preloadError', staleChunk())

  assert.deepEqual(reloaded.loads, [])
})

test('the next deploy may recover the same route again', async () => {
  const storage = new Map()
  const before = fakeWindow('https://app.test/', storage)
  await assert.rejects((await openApp(before, { buildId: 'build-1' })).router.push('/history'))

  const after = fakeWindow('https://app.test/', storage)
  await assert.rejects((await openApp(after, { buildId: 'build-2' })).router.push('/history'))

  assert.deepEqual(after.loads, [['assign', 'https://app.test/history']])
})

test('an error that is not a chunk load is left to the application', async () => {
  const window = fakeWindow('https://app.test/')
  const { router } = await openApp(window, {
    history: async () => { throw new Error('view failed to initialise') },
  })

  await assert.rejects(router.push('/history'), /view failed to initialise/)

  assert.deepEqual(window.loads, [])
})

test('a failed preload outside a navigation reloads the current page once', async () => {
  const window = fakeWindow('https://app.test/settings')
  await openApp(window)

  // Vite reports a lazy component (a dialog, a chart) whose chunk is gone.
  const event = window.dispatch('vite:preloadError', staleChunk())
  window.dispatch('vite:preloadError', staleChunk())

  assert.deepEqual(window.loads, [['reload', 'https://app.test/settings']])
  assert.equal(event.defaultPrevented, false)
})

test('a failed preload during a navigation loads the target, not the page being left', async () => {
  const window = fakeWindow('https://app.test/')
  let rejectHistory
  const { router } = await openApp(window, {
    history: () => new Promise((_, reject) => { rejectHistory = reject }),
  })

  const navigation = router.push('/history')
  await new Promise(resolve => setTimeout(resolve, 0))
  window.dispatch('vite:preloadError', staleChunk())
  rejectHistory(staleChunk())
  await assert.rejects(navigation)

  assert.deepEqual(window.loads, [['assign', 'https://app.test/history']])
})

test('without session storage there is no loop guard, so nothing reloads', async () => {
  const window = fakeWindow('https://app.test/')
  window.sessionStorage.setItem = () => { throw new DOMException('denied', 'SecurityError') }
  const { router } = await openApp(window)

  await assert.rejects(router.push('/history'))

  assert.deepEqual(window.loads, [])
})

test('dispose stops the recovery', async () => {
  const window = fakeWindow('https://app.test/')
  const { router, lifecycle } = await openApp(window)
  assert.equal(window.listening('vite:preloadError'), true)

  lifecycle.dispose()
  await assert.rejects(router.push('/history'))

  assert.equal(window.listening('vite:preloadError'), false)
  assert.deepEqual(window.loads, [])
})

test('after a failed navigation a later failed preload reloads the page the tab is on', async () => {
  const window = fakeWindow('https://app.test/')
  const { router } = await openApp(window, {
    history: async () => { throw new Error('view failed to initialise') },
  })
  await assert.rejects(router.push('/history'))

  window.dispatch('vite:preloadError', staleChunk())

  assert.deepEqual(window.loads, [['reload', 'https://app.test/']])
})

/** console.error calls while `run` executes. */
async function errorsDuring(run) {
  const errors = []
  const original = console.error
  console.error = (...args) => { errors.push(args) }
  try {
    await run()
  } finally {
    console.error = original
  }
  return errors
}

// vue-router prints a navigation error only while no onError listener is
// registered, and a RouterLink swallows the rejection. With the kit's listener
// installed, what the kit does not recover must still leave its console line.
test('an error the kit does not recover is still reported on the console', async () => {
  const window = fakeWindow('https://app.test/')
  const failure = new Error('view failed to initialise')
  const { router } = await openApp(window, { history: async () => { throw failure } })

  const errors = await errorsDuring(() => router.push('/history').catch(() => {}))

  assert.deepEqual(errors, [[failure]])
})

test('a chunk error whose one reload is used up is reported on the console', async () => {
  const storage = new Map()
  await (await openApp(fakeWindow('https://app.test/', storage))).router.push('/history').catch(() => {})
  const { router } = await openApp(fakeWindow('https://app.test/history', storage))

  const errors = await errorsDuring(() => router.push('/history').catch(() => {}))

  assert.equal(errors.length, 1)
  assert.match(String(errors[0][0]), /dynamically imported module/)
})

test('a chunk error that starts a full page load is not reported', async () => {
  const window = fakeWindow('https://app.test/')
  const { router } = await openApp(window)

  const errors = await errorsDuring(() => router.push('/history').catch(() => {}))

  assert.deepEqual(errors, [])
  assert.equal(window.loads.length, 1)
})

// Vite fires vite:preloadError for any rejected dynamic import, a module
// that throws while it evaluates included: that is a bug, not a deploy, and
// reloading would only lose the page's unsaved state.
test('a lazy module that throws while it evaluates does not reload the page', async () => {
  const window = fakeWindow('https://app.test/settings')
  await openApp(window)

  window.dispatch('vite:preloadError', new TypeError("Cannot read properties of undefined (reading 'map')"))

  assert.deepEqual(window.loads, [])
})
