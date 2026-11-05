import assert from './support/assert.mjs'
import test, { after, afterEach } from 'node:test'
import { accessibleName, closeDom, loadModule, mount, settle } from './support/dom.mjs'

const { default: NumberStepper } = await loadModule('/src/components/NumberStepper.vue')
after(closeDom)

let mounted
afterEach(async () => {
  mounted?.unmount()
  mounted = undefined
  await settle()
})

// Mounts the stepper with fixed props and records every value it emits.
async function stepper(props) {
  const updates = []
  mounted = mount(NumberStepper, { ...props, 'onUpdate:modelValue': value => updates.push(value) })
  await settle()
  const group = document.querySelector('[role="group"]')
  const input = group.querySelector('input')
  const [decrease, increase] = group.querySelectorAll('button')
  return { group, input, decrease, increase, updates }
}

async function commit(input, value) {
  input.value = value
  input.dispatchEvent(new window.Event('change', { bubbles: true }))
  await settle()
}

test('the group, the field and both buttons are named', async () => {
  const { group, input, decrease, increase } = await stepper({
    modelValue: 4,
    ariaLabel: 'Servings',
    decreaseLabel: 'Fewer servings',
    increaseLabel: 'More servings',
  })

  assert.equal(accessibleName(group), 'Servings')
  assert.equal(accessibleName(input), 'Servings')
  assert.equal(accessibleName(decrease), 'Fewer servings')
  assert.equal(accessibleName(increase), 'More servings')
})

test('the buttons add and subtract the step', async () => {
  const { decrease, increase, updates } = await stepper({ modelValue: 4, min: 0, max: 10, step: 2 })

  increase.click()
  decrease.click()
  assert.deepEqual(updates, [6, 2])
})

test('a step past a bound stops at the bound', async () => {
  const { decrease, increase, updates } = await stepper({ modelValue: 4, min: 3, max: 5, step: 2 })

  // 4 + 2 stops at the maximum, 4 - 2 at the minimum.
  increase.click()
  decrease.click()
  assert.deepEqual(updates, [5, 3])
})

test('a button is disabled at its bound', async () => {
  const atMax = await stepper({ modelValue: 99, min: 1, max: 99 })
  assert.equal(atMax.increase.disabled, true)
  assert.equal(atMax.decrease.disabled, false)
  mounted.unmount()

  const atMin = await stepper({ modelValue: 1, min: 1, max: 99 })
  assert.equal(atMin.decrease.disabled, true)
  assert.equal(atMin.increase.disabled, false)
})

test('a typed value is clamped to the bounds and written back to the field', async () => {
  const { input, updates } = await stepper({ modelValue: 4, min: 1, max: 99 })

  await commit(input, '150')
  assert.equal(input.value, '99')
  await commit(input, '0')
  assert.equal(input.value, '1')
  await commit(input, '7')
  assert.deepEqual(updates, [99, 1, 7])
})

test('an emptied field commits zero, clamped to the bounds', async () => {
  const positive = await stepper({ modelValue: 4, min: 1, max: 99 })
  await commit(positive.input, '')
  assert.deepEqual(positive.updates, [1])
  assert.equal(positive.input.value, '1')
  mounted.unmount()

  const signed = await stepper({ modelValue: 4, min: -5, max: 5 })
  await commit(signed.input, '')
  assert.deepEqual(signed.updates, [0])
  assert.equal(signed.input.value, '0')
})

test('a null value shows an empty field and steps from the minimum', async () => {
  const { input, increase, decrease, updates } = await stepper({ modelValue: null, min: 1, max: 99 })

  assert.equal(input.value, '')
  assert.equal(decrease.disabled, true)
  increase.click()
  assert.deepEqual(updates, [2])
})

test('a disabled stepper disables the field and both buttons', async () => {
  const { input, decrease, increase } = await stepper({ modelValue: 4, disabled: true })

  assert.equal(input.disabled, true)
  assert.equal(decrease.disabled, true)
  assert.equal(increase.disabled, true)
})
