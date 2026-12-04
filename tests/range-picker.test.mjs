// A page's range in one line: `useRangePicker` names the ranges (labels from
// tokens like '7d'), remembers the choice in localStorage, and `RangePicker`
// shows it as segments on a desktop and as a chip with a sheet on a phone.
// steaminator3000's reporting period and todoinator3000's timeline use it.
import assert from './support/assert.mjs'
import test, { after, afterEach, beforeEach } from 'node:test'
import { accessibleName, button, closeDom, dialog, loadModule, mount, settle } from './support/dom.mjs'
import { useBuiltStyles } from './support/styles.mjs'

const { RangePicker, useRangePicker } = await loadModule('/dist/index.js')
// v2's RangePicker (2.58.0) shows and selects as the root's; each is checked.
const PICKERS = [
  { name: 'root', RangePicker },
  { name: 'v2', RangePicker: (await loadModule('/dist/v2.js')).RangePicker },
]
const { reactive } = await import('vue')
useBuiltStyles()
after(closeDom)

const PHONE = { width: 390, height: 844 }
const DESKTOP = { width: 1280, height: 900 }

const original = Object.getOwnPropertyDescriptor(globalThis, 'localStorage')

function installStorage(storage) {
  Object.defineProperty(globalThis, 'localStorage', { value: storage, configurable: true, writable: true })
}

function memoryStorage(entries = {}) {
  const values = new Map(Object.entries(entries))
  const writes = []
  return {
    values,
    writes,
    getItem: key => values.get(key) ?? null,
    setItem: (key, value) => { writes.push([key, String(value)]); values.set(key, String(value)) },
    removeItem: key => values.delete(key),
  }
}

let mounted
beforeEach(() => window.happyDOM.setViewport(DESKTOP))
afterEach(async () => {
  mounted?.unmount()
  mounted = undefined
  if (original) Object.defineProperty(globalThis, 'localStorage', original)
  else delete globalThis.localStorage
  await settle()
  await new Promise(resolve => setTimeout(resolve, 350))
})

// The chip shows `label`, the sheet `menuLabel`: an application lists its
// ranges as tokens and gets the words a person reads.
test('range tokens name themselves on the chip and in the menu', () => {
  const quarter = { value: 'q', label: 'Quarter', menuLabel: 'This quarter', disabled: true }
  const { options } = useRangePicker(null, ['today', '1h', '6h', '1d', '30d', '1w', '2w', 'all', quarter, 7], 'today')
  assert.deepEqual(options.map(({ value, label, menuLabel }) => [value, label, menuLabel]), [
    ['today', 'Today', 'Today'],
    ['1h', '1h', 'Last hour'],
    ['6h', '6h', 'Last 6 hours'],
    ['1d', '1d', 'Last day'],
    ['30d', '30d', 'Last 30 days'],
    ['1w', '1w', 'Last week'],
    ['2w', '2w', 'Last 2 weeks'],
    ['all', 'all', undefined],
    ['q', 'Quarter', 'This quarter'],
    [7, '7', undefined],
  ])
  assert.equal(options[8], quarter, 'an option object is taken as it is')
})

// The page's first request reads `value` before anything mounts, so the
// stored range must be there at once, and a stale or foreign value must not
// reach the API.
test('the stored range is restored at once, and anything else gives the fallback', () => {
  installStorage(memoryStorage({ 'app.period': '7d', 'app.old': '90d' }))
  assert.equal(useRangePicker('app.period', ['today', '7d', '30d'], '30d').value.value, '7d')
  assert.equal(useRangePicker('app.old', ['today', '7d', '30d'], '30d').value.value, '30d')
  assert.equal(useRangePicker('app.none', ['today', '7d', '30d'], '30d').value.value, '30d')
  installStorage(memoryStorage({ 'todo.days': '365' }))
  assert.equal(useRangePicker('todo.days', [{ value: 1, label: 'Today' }, { value: 365, label: '365d' }], 1).value.value, 365)
})

test('select changes and stores the range; the current, a disabled or an unknown range change nothing', () => {
  const storage = memoryStorage()
  installStorage(storage)
  const period = useRangePicker('app.period', ['today', '7d', { value: '90d', label: '90d', disabled: true }, '30d'], '30d')
  period.select('7d')
  assert.equal(period.value.value, '7d')
  assert.deepEqual(storage.writes, [['app.period', '7d']])
  period.select('7d')
  period.select('90d')
  period.select('1y')
  assert.equal(period.value.value, '7d')
  assert.deepEqual(storage.writes, [['app.period', '7d']])
  assert.equal(useRangePicker('app.period', ['today', '7d', '30d'], '30d').value.value, '7d', 'the next visit gets it')
})

// No storage (the server, a node test) or one that throws on every access (a
// sandboxed browser, a full quota): the range still works for this page.
test('without a working storage, or without a key, the range still works', () => {
  for (const storage of [undefined, {
    getItem() { throw new Error('SecurityError') },
    setItem() { throw new Error('QuotaExceededError') },
  }]) {
    installStorage(storage)
    const period = useRangePicker('app.period', ['today', '7d', '30d'], '30d')
    assert.equal(period.value.value, '30d')
    period.select('today')
    assert.equal(period.value.value, 'today')
  }
  const storage = memoryStorage()
  installStorage(storage)
  const unstored = useRangePicker(null, ['today', '7d', '30d'], '30d')
  unstored.select('7d')
  assert.equal(unstored.value.value, '7d')
  assert.deepEqual(storage.writes, [], 'no key, nothing stored')
})

for (const picker of PICKERS) {
  function renderPicker(props = {}) {
    const { RangePicker } = picker
    const ranges = []
    const state = useRangePicker(null, ['today', '7d', '30d'], '30d')
    mounted = mount(RangePicker, {
      range: { ...state, select: value => { ranges.push(value); state.select(value) } },
      ariaLabel: 'Reporting period',
      ...props,
    })
    return ranges
  }

  const radiogroup = () => document.querySelector('[role="radiogroup"]')
  const chip = () => [...document.querySelectorAll('button')].find(b => accessibleName(b).startsWith('Reporting period:'))

  test(`${picker.name}: in auto mode a desktop gets segments and a click selects the range`, async () => {
    const ranges = renderPicker()
    await settle()
    assert.ok(radiogroup(), 'segments on a desktop')
    assert.equal(chip(), undefined)
    assert.equal(accessibleName(radiogroup()), 'Reporting period')
    button('30d', radiogroup()).click()
    await settle()
    assert.deepEqual(ranges, [], 'the checked segment again selects nothing')
    button('Today', radiogroup()).click()
    await settle()
    assert.deepEqual(ranges, ['today'])
    assert.equal(radiogroup().querySelector('[aria-checked="true"]').textContent.trim(), 'Today')
  })

  test(`${picker.name}: in auto mode a phone gets the chip, and its sheet selects the range`, async () => {
    window.happyDOM.setViewport(PHONE)
    const ranges = renderPicker()
    await settle()
    assert.equal(radiogroup(), null, 'no segments on a phone')
    const trigger = chip()
    assert.equal(accessibleName(trigger), 'Reporting period: 30d')
    trigger.click()
    await settle()
    await new Promise(resolve => setTimeout(resolve, 350))
    // The root's sheet is a naive dialog (role="dialog"), v2's a native <dialog>.
    const sheet = dialog() ?? document.querySelector('dialog[open]')
    assert.equal(accessibleName(sheet), 'Reporting period')
    assert.deepEqual([...sheet.querySelectorAll('button')].map(b => b.textContent.trim()), ['Today', 'Last 7 days', 'Last 30 days', 'Cancel'])
    button('Last 7 days', sheet).click()
    await settle()
    assert.deepEqual(ranges, ['7d'])
    assert.equal(chip().textContent.trim(), '7d')
  })

  test(`${picker.name}: a fixed mode keeps its form at every width`, async () => {
    renderPicker({ mode: 'chip' })
    await settle()
    assert.ok(chip(), 'a chip on a desktop')
    mounted.unmount()
    window.happyDOM.setViewport(PHONE)
    renderPicker({ mode: 'segmented' })
    await settle()
    assert.ok(radiogroup(), 'segments on a phone')
  })

  // A store keeps the state in its reactive state, which unwraps the refs
  // inside it: the picker still reads the range and selects through it.
  test(`${picker.name}: a range kept in a store's reactive state still shows and selects`, async () => {
    const store = reactive({ period: useRangePicker(null, ['today', '7d', '30d'], '7d') })
    mounted = mount(picker.RangePicker, { range: store.period, ariaLabel: 'Reporting period' })
    await settle()
    assert.equal(radiogroup().querySelector('[aria-checked="true"]').textContent.trim(), '7d')
    button('30d', radiogroup()).click()
    await settle()
    assert.equal(radiogroup().querySelector('[aria-checked="true"]').textContent.trim(), '30d')
  })
}
