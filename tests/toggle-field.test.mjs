import assert from './support/assert.mjs'
import test, { after, afterEach } from 'node:test'
import { accessibleName, closeDom, loadModule, mount, settle } from './support/dom.mjs'

const { default: ToggleField } = await loadModule('/src/components/ToggleField.vue')
after(closeDom)

let mounted
afterEach(async () => {
  mounted?.unmount()
  mounted = undefined
  await settle()
})

function describedText(element) {
  return (element.getAttribute('aria-describedby') ?? '').split(/\s+/).filter(Boolean)
    .map(id => document.getElementById(id)?.textContent ?? '')
    .join(' ').replace(/\s+/g, ' ').trim()
}

test('a screen reader hears the label as the switch name and the description after it', async () => {
  mounted = mount(ToggleField, { label: 'Unknown date', description: 'Only the year is kept.' })
  await settle()

  const control = document.querySelector('[role="switch"]')
  assert.equal(accessibleName(control), 'Unknown date')
  assert.equal(describedText(control), 'Only the year is kept.')
})

test('without a description the switch is described by nothing', async () => {
  mounted = mount(ToggleField, { label: 'Unknown date' })
  await settle()

  const control = document.querySelector('[role="switch"]')
  assert.equal(accessibleName(control), 'Unknown date')
  assert.equal(control.hasAttribute('aria-describedby'), false)
})

const { h, ref, nextTick } = await import('vue')

function mountBound(props, initial) {
  const value = ref(initial)
  mounted = mount({
    render: () => h(ToggleField, {
      label: 'Keep photo locations',
      ...props,
      modelValue: value.value,
      'onUpdate:modelValue': (next) => { value.value = next },
    }),
  })
  return value
}

async function toggle() {
  document.querySelector('[role="switch"]').click()
  await settle()
  await nextTick()
}

const PER_STATE = {
  onDescription: 'photos in the ZIP keep where they were taken (GPS).',
  offDescription: "photos in the ZIP don't say where they were taken (GPS).",
}

test('a note per state shows the current one, prefixed with the state it describes', async () => {
  const value = mountBound(PER_STATE, false)
  await settle()
  const control = document.querySelector('[role="switch"]')
  assert.equal(describedText(control), "Off: photos in the ZIP don't say where they were taken (GPS).")

  await toggle()
  assert.equal(value.value, true)
  assert.equal(describedText(control), 'On: photos in the ZIP keep where they were taken (GPS).')
  assert.equal(accessibleName(control), 'Keep photo locations')

  await toggle()
  assert.equal(value.value, false)
  assert.equal(describedText(control), "Off: photos in the ZIP don't say where they were taken (GPS).")
})

test('one note for both states is shown as it is in either state', async () => {
  mountBound({ description: 'A stripe on each card.' }, false)
  await settle()
  const control = document.querySelector('[role="switch"]')
  assert.equal(describedText(control), 'A stripe on each card.')
  await toggle()
  assert.equal(control.getAttribute('aria-checked'), 'true')
  assert.equal(describedText(control), 'A stripe on each card.')
})

test('a state without its own note shows none and the switch is described by nothing', async () => {
  mountBound({ onDescription: 'each card shows its photo.' }, false)
  await settle()
  const control = document.querySelector('[role="switch"]')
  assert.equal(control.hasAttribute('aria-describedby'), false)
  await toggle()
  assert.equal(describedText(control), 'On: each card shows its photo.')
})

test('a disabled switch does not change and keeps the note of its state', async () => {
  const value = mountBound({ ...PER_STATE, disabled: true }, false)
  await settle()
  const control = document.querySelector('[role="switch"]')
  await toggle()
  assert.equal(value.value, false)
  assert.equal(describedText(control), "Off: photos in the ZIP don't say where they were taken (GPS).")
})

test('a description slot added or removed after mount describes the switch, or stops describing it', async () => {
  const shown = ref(false)
  mounted = mount({
    render: () => h(ToggleField, { label: 'Unknown date' }, shown.value ? { description: () => 'Only the year is kept.' } : {}),
  })
  await settle()
  const control = document.querySelector('[role="switch"]')
  assert.equal(control.hasAttribute('aria-describedby'), false)

  shown.value = true
  await settle()
  assert.equal(describedText(control), 'Only the year is kept.')

  shown.value = false
  await settle()
  assert.equal(control.hasAttribute('aria-describedby'), false)
})

test('per-state notes win over a description and a description slot', async () => {
  const value = ref(false)
  mounted = mount({
    render: () => h(ToggleField, {
      label: 'Photos',
      description: 'One note for both states.',
      onDescription: 'each card shows its photo.',
      modelValue: value.value,
      'onUpdate:modelValue': (next) => { value.value = next },
    }, { description: () => 'A slot note.' }),
  })
  await settle()
  const control = document.querySelector('[role="switch"]')
  assert.equal(control.hasAttribute('aria-describedby'), false)
  assert.equal(document.querySelector('.inator-toggle-field__description'), null)

  await toggle()
  assert.equal(describedText(control), 'On: each card shows its photo.')
})
