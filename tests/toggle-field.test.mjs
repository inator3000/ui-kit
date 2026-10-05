import assert from 'node:assert/strict'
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
