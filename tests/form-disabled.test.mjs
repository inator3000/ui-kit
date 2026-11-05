import assert from './support/assert.mjs'
import test, { after, afterEach } from 'node:test'
import { closeDom, loadModule, mount, settle } from './support/dom.mjs'

// The kit's wrappers around naive-ui form controls follow a disabled NForm
// the way the bare naive-ui controls do (#72).
const { h } = await import('vue')
const { NForm, NFormItem, NInput, NSelect, NSwitch } = await loadModule('naive-ui')
const { FormSelect, SearchInput, ToggleField } = await loadModule('/dist/index.js')
after(closeDom)

let mounted
afterEach(async () => {
  mounted?.unmount()
  mounted = undefined
  await settle()
})

const options = [{ label: 'Euro', value: 'eur' }]

const controls = {
  FormSelect: {
    kit: (props) => h(FormSelect, { options, 'aria-label': 'Currency', ...props }),
    bare: (props) => h(NSelect, { options, ...props }),
    disabled: (root) => root.querySelector('.n-base-selection')?.classList.contains('n-base-selection--disabled'),
  },
  SearchInput: {
    kit: (props) => h(SearchInput, { 'aria-label': 'Search', ...props }),
    bare: (props) => h(NInput, props),
    disabled: (root) => root.querySelector('input')?.disabled,
  },
  ToggleField: {
    kit: (props) => h(ToggleField, { label: 'Notify', ...props }),
    bare: (props) => h(NSwitch, props),
    disabled: (root) => root.querySelector('.n-switch')?.classList.contains('n-switch--disabled'),
  },
}

function render(formDisabled, child) {
  mounted = mount({
    render: () => h(NForm, { disabled: formDisabled }, () => h(NFormItem, { label: 'Field', showFeedback: false }, () => h('div', { class: 'probe' }, [child()]))),
  })
}

for (const [name, control] of Object.entries(controls)) {
  test(`${name} is disabled inside a disabled NForm, like the bare naive-ui control`, async () => {
    render(true, () => control.bare())
    await settle()
    assert.equal(control.disabled(document.querySelector('.probe')), true, 'the bare control follows the form')
    mounted.unmount()

    render(true, () => control.kit({}))
    await settle()
    assert.equal(control.disabled(document.querySelector('.probe')), true)
  })

  test(`${name} stays enabled in an enabled NForm and follows its own disabled prop`, async () => {
    render(false, () => control.kit({}))
    await settle()
    assert.equal(control.disabled(document.querySelector('.probe')), false)
    mounted.unmount()

    render(false, () => control.kit({ disabled: true }))
    await settle()
    assert.equal(control.disabled(document.querySelector('.probe')), true)
  })

  test(`${name} with an explicit disabled=false stays enabled inside a disabled NForm, like the bare naive-ui control`, async () => {
    render(true, () => control.bare({ disabled: false }))
    await settle()
    assert.equal(control.disabled(document.querySelector('.probe')), false, 'the bare control keeps its own false')
    mounted.unmount()

    render(true, () => control.kit({ disabled: false }))
    await settle()
    assert.equal(control.disabled(document.querySelector('.probe')), false)
  })
}
