import assert from './support/assert.mjs'
import test, { after, afterEach } from 'node:test'
import { accessibleName, closeDom, loadModule, mount, settle, tabStops } from './support/dom.mjs'

// After the harness: Vue must see its document when it is first evaluated.
const { h, ref } = await import('vue')

const { default: FormSelect } = await loadModule('/src/components/FormSelect.vue')
after(closeDom)

let mounted
afterEach(async () => {
  mounted?.unmount()
  mounted = undefined
  await settle()
})

const CURRENCIES = [{ label: 'US dollar', value: 'usd' }, { label: 'Euro', value: 'eur' }]

/** Tab to every stop in order and read what a screen reader announces. */
function namesOnTab() {
  return tabStops().map((stop) => {
    stop.focus()
    assert.equal(document.activeElement, stop)
    return accessibleName(document.activeElement)
  })
}

/** What Playwright's `getByLabel(label, { exact: true })` matches here. */
const byLabel = label => [...document.querySelectorAll('[aria-label]')]
  .filter(element => element.getAttribute('aria-label') === label)

for (const [kind, props] of [
  ['plain', {}],
  ['with a value', { value: 'usd' }],
  ['filterable', { filterable: true }],
  ['clearable with a value', { clearable: true, value: 'eur' }],
]) {
  test(`FormSelect is announced by its ariaLabel when Tab lands on it (${kind})`, async () => {
    mounted = mount({ render: () => h(FormSelect, { options: CURRENCIES, ariaLabel: 'Currency', ...props }) })
    await settle()

    assert.deepEqual(namesOnTab(), ['Currency'])
  })
}

test('a disabled FormSelect says so, and is named when it is enabled', async () => {
  const disabled = ref(true)
  mounted = mount({ render: () => h(FormSelect, { options: CURRENCIES, ariaLabel: 'Currency', disabled: disabled.value }) })
  await settle()
  assert.deepEqual(namesOnTab(), [])
  assert.deepEqual(byLabel('Currency').map(element => element.getAttribute('aria-disabled')), ['true'])

  disabled.value = false
  await settle()

  assert.deepEqual(namesOnTab(), ['Currency'])
  assert.deepEqual(byLabel('Currency').map(element => element.getAttribute('aria-disabled')), ['false'])
})

test('an application finds a FormSelect by its label as one combobox', async () => {
  mounted = mount({ render: () => h(FormSelect, { options: CURRENCIES, value: 'usd', ariaLabel: 'Currency' }) })
  await settle()

  const found = byLabel('Currency')
  assert.deepEqual(found.map(element => element.getAttribute('role')), ['combobox'])
  assert.equal(found[0], tabStops()[0], 'it is the element Tab lands on')
  assert.match(found[0].textContent, /US dollar/, 'and the one that shows the choice')
})

test('the filter field of a filterable FormSelect, which takes focus once it opens, has the name too', async () => {
  mounted = mount({ render: () => h(FormSelect, { options: CURRENCIES, filterable: true, ariaLabel: 'Currency' }) })
  await settle()

  assert.deepEqual(byLabel('Currency').map(element => element.getAttribute('role') ?? element.tagName), ['combobox', 'INPUT'])
})

test('a FormSelect says whether its list is open', async () => {
  mounted = mount({ render: () => h(FormSelect, { options: CURRENCIES, ariaLabel: 'Currency' }) })
  await settle()
  const [select] = byLabel('Currency')
  assert.equal(select.getAttribute('aria-expanded'), 'false')

  select.click()
  await settle()
  assert.equal(select.getAttribute('aria-expanded'), 'true')

  select.click()
  await settle()
  assert.equal(select.getAttribute('aria-expanded'), 'false')
})

test('a FormSelect without ariaLabel is left as naive-ui renders it', async () => {
  mounted = mount({ render: () => h(FormSelect, { options: CURRENCIES }) })
  await settle()

  assert.deepEqual(namesOnTab(), [''])
  assert.equal(document.querySelectorAll('[role="combobox"]').length, 0)
})
