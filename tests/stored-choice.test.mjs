// A choice an application remembers between visits (a dashboard's range): what
// comes back from localStorage, and that a missing or denied storage never
// breaks the page that reads or writes it.
import assert from './support/assert.mjs'
import test, { afterEach } from 'node:test'

const { readStoredChoice, writeStoredChoice } = await import('../dist/runtime.js')
const { useStoredChoice } = await import('../dist/index.js')

function installStorage(storage) {
  Object.defineProperty(globalThis, 'localStorage', { value: storage, configurable: true, writable: true })
}

function memoryStorage(entries = {}) {
  const values = new Map(Object.entries(entries))
  return {
    values,
    getItem: key => values.get(key) ?? null,
    setItem: (key, value) => values.set(key, String(value)),
    removeItem: key => values.delete(key),
  }
}

const throwing = {
  getItem() { throw new Error('SecurityError: access denied') },
  setItem() { throw new Error('QuotaExceededError') },
  removeItem() { throw new Error('SecurityError: access denied') },
}

afterEach(() => {
  delete globalThis.localStorage
})

const PERIODS = ['today', '7d', '30d']

test('a stored choice is restored on the next visit', () => {
  installStorage(memoryStorage({ 'app.period': '7d' }))
  assert.equal(readStoredChoice('app.period', PERIODS, '30d'), '7d')
})

test('a missing or unknown stored value gives the default', () => {
  installStorage(memoryStorage({ 'app.garbage': 'last-week', 'app.case': '7D', 'app.blank': '' }))
  for (const key of ['app.missing', 'app.garbage', 'app.case', 'app.blank']) {
    assert.equal(readStoredChoice(key, PERIODS, '30d'), '30d', key)
  }
})

// A stored "365" is the number 365 again, so code comparing ranges with === and
// API calls sending a number keep working after a reload.
test('number choices come back as numbers', () => {
  const storage = memoryStorage()
  installStorage(storage)
  writeStoredChoice('todo.range', 365)
  assert.equal(storage.values.get('todo.range'), '365')
  assert.equal(readStoredChoice('todo.range', [1, 30, 365], 30), 365)
  storage.values.set('todo.range', '365.0')
  assert.equal(readStoredChoice('todo.range', [1, 30, 365], 30), 30)
})

test('the ref starts with the stored choice and stores every change', () => {
  const storage = memoryStorage({ 'app.period': 'today' })
  installStorage(storage)
  const period = useStoredChoice('app.period', PERIODS, '30d')
  assert.equal(period.value, 'today')
  period.value = '7d'
  assert.equal(period.value, '7d')
  assert.equal(storage.values.get('app.period'), '7d')
  assert.equal(useStoredChoice('app.period', PERIODS, '30d').value, '7d')

  // Setting the current choice again is no change: nothing is written.
  let writes = 0
  const setItem = storage.setItem
  storage.setItem = (key, value) => { writes += 1; setItem(key, value) }
  period.value = '7d'
  assert.equal(writes, 0)
  period.value = 'today'
  assert.equal(writes, 1)
})

// Sandboxed browsers expose localStorage and throw on every access; a full
// quota throws on write. The page keeps working with the default choice.
test('storage that throws gives the default and never throws', (t) => {
  installStorage(throwing)
  const errors = t.mock.method(console, 'error')
  const warnings = t.mock.method(console, 'warn')
  assert.equal(readStoredChoice('app.period', PERIODS, '30d'), '30d')
  assert.doesNotThrow(() => writeStoredChoice('app.period', '7d'))
  const period = useStoredChoice('app.period', PERIODS, '30d')
  assert.equal(period.value, '30d')
  assert.doesNotThrow(() => { period.value = 'today' })
  assert.equal(period.value, 'today')
  assert.equal(errors.mock.callCount() + warnings.mock.callCount(), 0)
})

test('a getter that throws on localStorage itself gives the default', () => {
  Object.defineProperty(globalThis, 'localStorage', {
    get() { throw new Error('SecurityError: access denied') },
    configurable: true,
  })
  assert.equal(readStoredChoice('app.period', PERIODS, '30d'), '30d')
  assert.doesNotThrow(() => writeStoredChoice('app.period', '7d'))
})

test('without localStorage (server rendering, node) the default is used', () => {
  assert.equal(typeof globalThis.localStorage, 'undefined')
  assert.equal(readStoredChoice('app.period', PERIODS, '30d'), '30d')
  assert.doesNotThrow(() => writeStoredChoice('app.period', '7d'))
  const period = useStoredChoice('app.period', PERIODS, '30d')
  period.value = '7d'
  assert.equal(period.value, '7d')
})
