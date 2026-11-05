import assert from './support/assert.mjs'
import test, { after, afterEach } from 'node:test'
import { accessibleName, closeDom, loadModule, mount, pressEnter, settle, tabStops } from './support/dom.mjs'

// After the harness: Vue must see its document when it is first evaluated.
const { h, ref, withDirectives } = await import('vue')
const { NDatePicker, NForm, NFormItem, NInput, NSelect, NSlider } = await loadModule('naive-ui')

const { default: FilterDateRange } = await loadModule('/src/components/FilterDateRange.vue')
after(closeDom)

let mounted
afterEach(async () => {
  mounted?.unmount()
  mounted = undefined
  await settle()
})

/** Tab to every stop in order and read what a screen reader announces. */
function namesOnTab() {
  return tabStops().map((stop) => {
    stop.focus()
    assert.equal(document.activeElement, stop)
    return accessibleName(document.activeElement)
  })
}

test('FilterDateRange: each date picker is announced by its label when Tab lands on it', async () => {
  mounted = mount(FilterDateRange, { startAriaLabel: 'From', endAriaLabel: 'To' })
  await settle()

  assert.deepEqual(namesOnTab(), ['From', 'To'])
})

test('FilterDateRange: Enter opens the text field inside the named field', async () => {
  mounted = mount(FilterDateRange)
  await settle()

  tabStops()[0].focus()
  pressEnter()
  await settle()

  const field = document.activeElement
  assert.equal(field.tagName, 'INPUT')
  assert.equal(accessibleName(field.closest('[role="group"][aria-label]')), 'Start date')
})

test('FilterDateRange: an application finds each picker by its label as one element holding the text field', async () => {
  // Applications locate the pickers with Playwright getByLabel(label), which
  // refuses to act when two elements carry the label.
  mounted = mount(FilterDateRange, { startAriaLabel: 'Conditions from date' })
  await settle()

  const labelled = document.querySelectorAll('[aria-label="Conditions from date"]')
  assert.equal(labelled.length, 1)
  assert.equal(labelled[0].querySelectorAll('input').length, 1)
})

const { vFocusLabel } = await loadModule('/src/directives/focusLabel.ts')

/** Render `component` with `props` and `v-focus-label="label"`. */
function labelled(component, props, label) {
  return { render: () => withDirectives(h(component, props), [[vFocusLabel, label]]) }
}

for (const type of ['date', 'datetime']) {
  test(`vFocusLabel names the Tab stop of a ${type} picker`, async () => {
    mounted = mount(labelled(NDatePicker, { type, value: null }, 'Watch date'))
    await settle()

    assert.deepEqual(namesOnTab(), ['Watch date'])
  })
}

test('vFocusLabel names a picker that is disabled when it mounts, once a form enables it', async () => {
  // The form re-renders the picker; the component that holds the directive
  // does not render again.
  const disabled = ref(true)
  const field = { render: () => h(NFormItem, { label: 'Due' }, () => withDirectives(h(NDatePicker, { type: 'date' }), [[vFocusLabel, 'Due date']])) }
  mounted = mount({ render: () => h(NForm, { disabled: disabled.value }, () => h(field)) })
  await settle()
  assert.deepEqual(namesOnTab(), [])

  disabled.value = false
  await settle()

  assert.deepEqual(namesOnTab(), ['Due date'])
  assert.equal(document.querySelectorAll('[aria-label="Due date"]').length, 1)
})

test('vFocusLabel names the handle of a slider, and both handles of a range', async () => {
  mounted = mount(labelled(NSlider, { value: 7, min: 1, max: 10 }, 'Rating'))
  await settle()
  assert.deepEqual(namesOnTab(), ['Rating'])
  mounted.unmount()

  mounted = mount(labelled(NSlider, { range: true, value: [2, 8], min: 1, max: 10 }, 'Price range'))
  await settle()
  assert.deepEqual(namesOnTab(), ['Price range', 'Price range'])
})

test('vFocusLabel follows a label that changes', async () => {
  const label = ref('Start date')
  mounted = mount({ render: () => withDirectives(h(NDatePicker, { type: 'date' }), [[vFocusLabel, label.value]]) })
  await settle()

  label.value = 'Watched on'
  await settle()

  assert.deepEqual(namesOnTab(), ['Watched on'])
})

test('vFocusLabel names the text field of a plain input', async () => {
  mounted = mount(labelled(NInput, { value: '' }, 'Notes'))
  await settle()

  assert.deepEqual(namesOnTab(), ['Notes'])
})

const FRUIT = [{ label: 'Apple', value: 'apple' }, { label: 'Pear', value: 'pear' }]

for (const [kind, props] of [
  ['a select', {}],
  ['a filterable select', { filterable: true }],
  ['a select of several values', { multiple: true, value: ['apple'] }],
  ['a filterable select of several values', { multiple: true, filterable: true, value: ['apple'] }],
]) {
  test(`vFocusLabel names where Tab lands in ${kind}, and every text field inside it`, async () => {
    mounted = mount({
      render: () => withDirectives(h(NSelect, { options: FRUIT, ...props }), [[vFocusLabel, 'Fruit']]),
    })
    await settle()

    const stops = tabStops()
    assert.ok(stops.length >= 1)
    assert.deepEqual(stops.map(accessibleName), stops.map(() => 'Fruit'))
    assert.deepEqual([...document.querySelectorAll('input')].map(accessibleName).filter(name => name !== 'Fruit'), [])
  })
}

for (const [kind, props] of [['a select', {}], ['a filterable select', { filterable: true }]]) {
  test(`vFocusLabel names ${kind} that is disabled when it mounts, once a form enables it`, async () => {
    // The form enables the select inside it; the select's root, which holds
    // the directive, does not render again.
    const disabled = ref(true)
    const field = { render: () => h(NFormItem, { label: 'Fruit' }, () => withDirectives(h(NSelect, { options: FRUIT, ...props }), [[vFocusLabel, 'Fruit']])) }
    mounted = mount({ render: () => h(NForm, { disabled: disabled.value }, () => h(field)) })
    await settle()
    assert.deepEqual(namesOnTab(), [])

    disabled.value = false
    await settle()

    assert.deepEqual(namesOnTab(), ['Fruit'])
  })
}

test('vFocusLabel names a select that becomes filterable, and plain again', async () => {
  const filterable = ref(false)
  mounted = mount({
    render: () => withDirectives(h(NSelect, { options: FRUIT, filterable: filterable.value }), [[vFocusLabel, 'Fruit']]),
  })
  await settle()

  for (const value of [true, false]) {
    filterable.value = value
    await settle()

    assert.deepEqual(namesOnTab(), ['Fruit'], `filterable: ${value}`)
  }
})
