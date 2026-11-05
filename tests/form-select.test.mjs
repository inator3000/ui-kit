import assert from './support/assert.mjs'
import test, { after, afterEach } from 'node:test'
import { closeDom, loadModule, mount, settle } from './support/dom.mjs'
import { useBuiltStyles } from './support/styles.mjs'

// The built package with its stylesheet, as an application receives it.
const { h } = await import('vue')
const { NConfigProvider, NInput, NSelect, darkTheme } = await loadModule('naive-ui')
const { FormField, FormSelect } = await loadModule('/dist/index.js')
useBuiltStyles()
after(closeDom)

let mounted
afterEach(async () => {
  mounted?.unmount()
  mounted = undefined
  await settle()
})

const options = [{ label: 'One', value: 'one' }]

function background(selector) {
  const element = document.querySelector(selector)
  assert.ok(element, `${selector} is rendered`)
  const color = getComputedStyle(element).backgroundColor
  // No background, "transparent" and a zero-alpha colour paint the same.
  return ['', 'transparent', 'rgba(0, 0, 0, 0)'].includes(color) ? 'none' : color
}

for (const surface of [false, true]) {
  test(`FormSelect fills like NSelect and NInput in the same form (surface: ${surface})`, async () => {
    mounted = mount({
      render: () => h(NConfigProvider, { theme: darkTheme }, () => [
        h(FormField, { label: 'Login', surface }, () => h(NInput, { class: 'text-field' })),
        h(FormField, { label: 'Plain', surface }, () => h(NSelect, { options, class: 'plain-select' })),
        h(FormField, { label: 'Kit', surface }, () => h(FormSelect, { options, class: 'kit-select' })),
      ]),
    })
    await settle()

    // naive-ui paints the field on the label layer and leaves the selection
    // itself transparent; an opaque layer under the label makes the select a
    // different colour from the inputs next to it.
    assert.equal(background('.kit-select .n-base-selection'), background('.plain-select .n-base-selection'))
    assert.equal(background('.kit-select .n-base-selection-label'), background('.text-field'))
  })
}
