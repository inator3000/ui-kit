import assert from './support/assert.mjs'
import test, { after, afterEach } from 'node:test'
import { closeDom, loadModule, mount, settle } from './support/dom.mjs'

// The v2 controls are native elements with a model: what a person types or
// picks comes out typed and settled (a number parsed as typed, clamped and
// rounded when the field is left; a select's value as it was given; a date
// as yyyy-MM-dd or null), and each is named and operated as its role says.
const { Checkbox, DateInput, Field, NumberInput, Radio, RadioGroup, SegmentedPicker, Select, TextInput, Toggle, ToggleField, parseNumber } = await loadModule('/dist/v2.js')
const { h, ref, nextTick } = await import('vue')
after(closeDom)

let mounted
afterEach(async () => {
  mounted?.unmount()
  mounted = undefined
  await settle()
})

function type(input, value) {
  input.value = value
  input.dispatchEvent(new window.Event('input', { bubbles: true }))
}

test('parseNumber reads what a person types', () => {
  assert.equal(parseNumber('1 234,5'), 1234.5)
  assert.equal(parseNumber('12.50'), 12.5)
  assert.equal(parseNumber('-3'), -3)
  assert.equal(parseNumber(''), null)
  assert.equal(parseNumber('-'), null)
  assert.equal(parseNumber('abc'), null)
})

test('TextInput: the model follows typing; clearable empties it; the prefix sits inside the control; class on the control, the rest on the input', async () => {
  const value = ref('a')
  mounted = mount({ render: () => h(TextInput, { modelValue: value.value, 'onUpdate:modelValue': v => { value.value = v }, clearable: true, 'aria-label': 'Name', class: 'mine', style: 'width: 10px', id: 'the-input' }, { prefix: () => '€' }) })
  await settle()
  const control = document.querySelector('.ik-input')
  assert.equal(control.classList.contains('mine'), true, 'a class lands on the control')
  assert.equal(control.style.width, '10px', 'a style too')
  const input = document.querySelector('.ik-input input')
  assert.equal(input.getAttribute('aria-label'), 'Name', 'attributes land on the input')
  assert.equal(input.id, 'the-input', 'the id too')
  assert.equal(input.classList.contains('mine'), false, 'not the class')
  assert.equal(document.querySelector('.ik-input .ik-control__affix--prefix').textContent, '€')
  type(input, 'Sony')
  assert.equal(value.value, 'Sony')
  await nextTick()
  document.querySelector('.ik-input .ik-control__button').click()
  assert.equal(value.value, '')
})

test('TextInput in a Field: named by the caption, described and marked invalid by the field\'s error while it has one', async () => {
  const error = ref('Too far')
  mounted = mount({ render: () => h(Field, { label: 'City', error: error.value }, () => h(TextInput, { modelValue: 'Lyon', clearable: true, 'aria-describedby': 'own' })) })
  await settle()
  const input = document.querySelector('.ik-field input')
  const text = ids => ids.split(/\s+/).map(id => document.getElementById(id)?.textContent.trim() ?? `#${id}`).join(' | ')
  assert.equal(text(input.getAttribute('aria-labelledby')), 'City', 'the caption alone, not the × or the error')
  assert.equal(text(input.getAttribute('aria-describedby')), '#own | Too far', 'its own description first, then the error')
  assert.equal(input.getAttribute('aria-invalid'), 'true')
  error.value = ''
  await settle()
  assert.equal(input.getAttribute('aria-describedby'), 'own', 'the error goes with it')
  assert.equal(input.getAttribute('aria-invalid'), null)
})

test('NumberInput: null while empty, the typed number as typed, settled to min, max and precision on blur; arrows step', async () => {
  const value = ref(null)
  mounted = mount({ render: () => h(NumberInput, { modelValue: value.value, 'onUpdate:modelValue': v => { value.value = v }, min: 1, max: 10, precision: 1, 'aria-label': 'Quantity' }) })
  await settle()
  const input = document.querySelector('.ik-number input')
  assert.equal(input.getAttribute('inputmode'), 'decimal', 'a decimal: a keyboard with the point')
  type(input, '2,7')
  assert.equal(value.value, 2.7, 'as typed while typing')
  await nextTick()
  input.dispatchEvent(new window.Event('blur'))
  assert.equal(value.value, 2.7, 'within the bounds and the precision: kept')
  await nextTick()
  assert.equal(input.value, '2.7', 'the text shows the settled number')
  type(input, '0')
  await nextTick()
  input.dispatchEvent(new window.Event('blur'))
  assert.equal(value.value, 1, 'clamped to min')
  await nextTick()
  type(input, '40')
  await nextTick()
  input.dispatchEvent(new window.Event('blur'))
  assert.equal(value.value, 10, 'clamped to max')
  await nextTick()
  type(input, '')
  assert.equal(value.value, null, 'empty is null')
  await nextTick()
  input.dispatchEvent(new window.Event('blur'))
  assert.equal(value.value, null, 'and stays null')
  await nextTick()
  input.dispatchEvent(new window.KeyboardEvent('keydown', { key: 'ArrowUp', bubbles: true, cancelable: true }))
  assert.equal(value.value, 1, 'ArrowUp from empty starts at min')
  await nextTick()
  input.dispatchEvent(new window.KeyboardEvent('keydown', { key: 'ArrowUp', bubbles: true, cancelable: true }))
  assert.equal(value.value, 2)
})

test('NumberInput: what cannot become a number between min and max is not taken while typing; a deletion always is', async () => {
  const value = ref(12)
  mounted = mount({ render: () => h(NumberInput, { modelValue: value.value, 'onUpdate:modelValue': v => { value.value = v }, min: 1, max: 500, precision: 0, 'aria-label': 'How many' }) })
  await settle()
  const input = document.querySelector('.ik-number input')
  assert.equal(input.getAttribute('inputmode'), 'numeric', 'whole numbers: a numeric keyboard')
  for (const refused of ['12a', '1.2', '12,', '-12', '1e3', '1200', '+12']) {
    type(input, refused)
    assert.equal(input.value, '12', `${refused}: the text stays as it was`)
    assert.equal(value.value, 12, `${refused}: the number too`)
  }
  type(input, '123')
  assert.equal(value.value, 123, 'a third digit: max has three')
  await nextTick()
  type(input, '999')
  assert.equal(value.value, 999, 'three digits past max are typed, for the form to say so')
  await nextTick()
  type(input, '1 2')
  assert.equal(value.value, 12, 'a space between digits, as before')
  await nextTick()

  // Shown past the limits (the application set it): deleting still works.
  value.value = 123456
  await nextTick()
  assert.equal(input.value, '123456')
  input.value = '12345'
  input.dispatchEvent(new window.InputEvent('input', { bubbles: true, inputType: 'deleteContentBackward' }))
  assert.equal(value.value, 12345, 'a deletion is taken')
})

test('NumberInput: a refused key or paste leaves the text and the selection where they were', async () => {
  const value = ref(123)
  mounted = mount({ render: () => h(NumberInput, { modelValue: value.value, 'onUpdate:modelValue': v => { value.value = v }, min: 1, max: 500, precision: 0, 'aria-label': 'How many' }) })
  await settle()
  const input = document.querySelector('.ik-number input')
  input.focus()
  const before = (data, inputType = 'insertText', cancelable = true) => {
    const event = new window.InputEvent('beforeinput', { bubbles: true, cancelable, inputType, data })
    // happy-dom reads a null `data` as '': a browser's paste from dataTransfer has null.
    if (data === null) Object.defineProperty(event, 'data', { value: null })
    input.dispatchEvent(event)
    return event
  }
  input.setSelectionRange(1, 1)
  assert.equal(before('a').defaultPrevented, true, 'a letter is refused before it lands (the browser keeps its undo)')
  input.setSelectionRange(0, 3)
  assert.equal(before('4').defaultPrevented, false, 'a digit over the selection is taken')
  input.setSelectionRange(0, 2)
  assert.equal(before('x', 'insertFromPaste').defaultPrevented, true, 'a paste over a selection too')

  // No say before (autofill, a drop): refused after the fact, the selection back where it was.
  input.setSelectionRange(1, 1)
  before('a', 'insertText', false)
  input.value = '1a23'
  input.setSelectionRange(2, 2)
  input.dispatchEvent(new window.InputEvent('input', { bubbles: true, inputType: 'insertText', data: 'a' }))
  assert.deepEqual([input.value, input.selectionStart, input.selectionEnd], ['123', 1, 1], 'the caret where the key was')
  input.setSelectionRange(0, 2)
  before('x', 'insertFromPaste', false)
  input.value = 'x3'
  input.setSelectionRange(1, 1)
  input.dispatchEvent(new window.InputEvent('input', { bubbles: true, inputType: 'insertFromPaste', data: 'x' }))
  assert.deepEqual([input.value, input.selectionStart, input.selectionEnd], ['123', 0, 2], 'the selection pasted over')
  assert.equal(value.value, 123)

  // A paste whose text is in dataTransfer only is judged once it lands, not refused unread.
  input.setSelectionRange(3, 3)
  assert.equal(before(null, 'insertFromPaste').defaultPrevented, false)
  input.value = '1234'
  input.dispatchEvent(new window.InputEvent('input', { bubbles: true, inputType: 'insertFromPaste' }))
  assert.equal(input.value, '123', 'a fourth digit pasted is refused after the fact')

  // A key refused before it lands leaves nothing for the next change: an
  // autofill after it (no beforeinput of its own) puts the caret at the end.
  input.setSelectionRange(1, 1)
  assert.equal(before('a').defaultPrevented, true)
  input.setSelectionRange(3, 3)
  input.value = 'abc'
  input.dispatchEvent(new window.Event('input', { bubbles: true }))
  assert.deepEqual([input.value, input.selectionStart, input.selectionEnd], ['123', 3, 3], 'not the refused key\'s caret')

  // Nor does a key taken: its input uses up what was kept before it.
  type(input, '12')
  input.setSelectionRange(1, 1)
  assert.equal(before('3').defaultPrevented, false)
  input.value = '132'
  input.setSelectionRange(2, 2)
  input.dispatchEvent(new window.InputEvent('input', { bubbles: true, inputType: 'insertText', data: '3' }))
  assert.equal(value.value, 132)
  input.setSelectionRange(3, 3)
  input.value = 'abc'
  input.dispatchEvent(new window.Event('input', { bubbles: true }))
  assert.deepEqual([input.value, input.selectionStart, input.selectionEnd], ['132', 3, 3], 'not the taken key\'s caret')
})

test('NumberInput: a minus where min is below zero; decimals up to the precision', async () => {
  const value = ref(null)
  mounted = mount({ render: () => h(NumberInput, { modelValue: value.value, 'onUpdate:modelValue': v => { value.value = v }, min: -40, max: 60, precision: 1, 'aria-label': 'Temperature' }) })
  await settle()
  const input = document.querySelector('.ik-number input')
  type(input, '-12,5')
  assert.equal(value.value, -12.5)
  await nextTick()
  type(input, '-12,55')
  assert.equal(input.value, '-12,5', 'a second decimal is not taken')
  assert.equal(value.value, -12.5)
})

test('NumberInput with clamp false: leaving keeps a number past max as typed; steps still stop at the bounds', async () => {
  const value = ref(null)
  mounted = mount({ render: () => h(NumberInput, { modelValue: value.value, 'onUpdate:modelValue': v => { value.value = v }, min: 1, max: 500, precision: 0, clamp: false, stepper: true, 'aria-label': 'How many' }) })
  await settle()
  const input = document.querySelector('.ik-number input')
  type(input, '843')
  await nextTick()
  input.dispatchEvent(new window.Event('blur'))
  await nextTick()
  assert.equal(value.value, 843, 'not brought back to 500 behind the person\'s back')
  assert.equal(input.value, '843')
  type(input, '0')
  await nextTick()
  input.dispatchEvent(new window.Event('blur'))
  assert.equal(value.value, 0, 'nor up to min')
  await nextTick()
  type(input, '500')
  await nextTick()
  input.dispatchEvent(new window.KeyboardEvent('keydown', { key: 'ArrowUp', bubbles: true, cancelable: true }))
  assert.equal(value.value, 500, 'ArrowUp at max stays at max')
  await nextTick()
  const [minus, plus] = document.querySelectorAll('.ik-number .ik-control__button')
  assert.equal(plus.disabled, true, 'at max, + is disabled')
  minus.click()
  assert.equal(value.value, 499)
})

test('NumberInput in a Field: named by the caption, described by the error and invalid while there is one', async () => {
  const error = ref('At most 500')
  mounted = mount({ render: () => h(Field, { label: 'How many', error: error.value }, () => h(NumberInput, { modelValue: 843, max: 500 })) })
  await settle()
  const input = document.querySelector('.ik-number input')
  const text = (ids) => ids.split(' ').map(id => document.getElementById(id)?.textContent.trim() ?? `#${id}`).join(' | ')
  assert.equal(text(input.getAttribute('aria-labelledby')), 'How many')
  assert.equal(text(input.getAttribute('aria-describedby')), 'At most 500')
  assert.equal(input.getAttribute('aria-invalid'), 'true')
  error.value = ''
  await settle()
  assert.equal(input.getAttribute('aria-describedby'), null, 'the error goes with it')
  assert.equal(input.getAttribute('aria-invalid'), null)
})

test('NumberInput in a Field: a name and a description of its own stay, the error after its own', async () => {
  mounted = mount({ render: () => h('div', [h('p', { id: 'own' }, 'Per sheet'), h(Field, { label: 'How many', error: 'At most 500' }, () => h(NumberInput, { modelValue: 843, max: 500, 'aria-label': 'Blank labels', 'aria-describedby': 'own' }))]) })
  await settle()
  const input = document.querySelector('.ik-number input')
  assert.equal(input.getAttribute('aria-label'), 'Blank labels')
  assert.equal(input.getAttribute('aria-labelledby'), null, 'named by its own label, not the caption')
  const text = (ids) => ids.split(' ').map(id => document.getElementById(id)?.textContent.trim() ?? `#${id}`).join(' | ')
  assert.equal(text(input.getAttribute('aria-describedby')), 'Per sheet | At most 500')
})

test('NumberInput without a precision: a step keeps the decimals of the step, not float noise', async () => {
  const value = ref(null)
  mounted = mount({ render: () => h(NumberInput, { modelValue: value.value, 'onUpdate:modelValue': v => { value.value = v }, step: 0.1, 'aria-label': 'Weight' }) })
  await settle()
  const input = document.querySelector('input')
  for (let i = 0; i < 3; i += 1) {
    input.dispatchEvent(new window.KeyboardEvent('keydown', { key: 'ArrowUp', bubbles: true, cancelable: true }))
    await nextTick()
  }
  assert.equal(value.value, 0.3, 'three steps of 0.1')
  assert.equal(input.value, '0.3', 'shown as such')
  type(input, '1.25')
  await nextTick()
  input.dispatchEvent(new window.KeyboardEvent('keydown', { key: 'ArrowDown', bubbles: true, cancelable: true }))
  assert.equal(value.value, 1.15, 'the decimals of where it started stay')
})

test('NumberInput without a precision: from empty, steps from a fractional min stay clean', async () => {
  const value = ref(null)
  mounted = mount({ render: () => h(NumberInput, { modelValue: value.value, 'onUpdate:modelValue': v => { value.value = v }, min: 0.9, step: 0.3, 'aria-label': 'Dose' }) })
  await settle()
  const input = document.querySelector('input')
  const seen = []
  for (let i = 0; i < 3; i += 1) {
    input.dispatchEvent(new window.KeyboardEvent('keydown', { key: 'ArrowUp', bubbles: true, cancelable: true }))
    await nextTick()
    seen.push([value.value, input.value])
  }
  assert.deepEqual(seen, [[0.9, '0.9'], [1.2, '1.2'], [1.5, '1.5']], 'min, then min plus the step, without the noise of min minus step')
})

test('NumberInput with a stepper: − and + step within the bounds and are disabled at them', async () => {
  const value = ref(10)
  mounted = mount({ render: () => h(NumberInput, { modelValue: value.value, 'onUpdate:modelValue': v => { value.value = v }, min: 1, max: 10, stepper: true, 'aria-label': 'Count' }) })
  await settle()
  const [minus, plus] = document.querySelectorAll('.ik-number .ik-control__button')
  assert.equal(plus.disabled, true, 'at max, + is disabled')
  assert.equal(minus.disabled, false)
  minus.click()
  assert.equal(value.value, 9)
  await nextTick()
  assert.equal(plus.disabled, false)
})

test('Select: a native select; the value comes back as given (a number stays a number); the placeholder is null', async () => {
  const value = ref(null)
  const options = [{ value: 1, label: 'One' }, { value: 2, label: 'Two', group: 'More' }, { value: 3, label: 'Three', group: 'More', disabled: true }]
  mounted = mount({ render: () => h(Select, { modelValue: value.value, 'onUpdate:modelValue': v => { value.value = v }, options, placeholder: 'Pick', clearable: true, 'aria-label': 'Count' }) })
  await settle()
  const select = document.querySelector('select.ik-select__input')
  assert.equal(select.getAttribute('aria-label'), 'Count')
  assert.equal(document.querySelector('.ik-select').classList.contains('ik-select--empty'), true, 'nothing picked: placeholder look')
  assert.deepEqual([...select.querySelectorAll('optgroup')].map(g => g.label), ['More'])
  assert.equal([...select.options].find(o => o.textContent === 'Three').disabled, true)
  select.value = '0'
  select.dispatchEvent(new window.Event('change', { bubbles: true }))
  assert.equal(value.value, 1, 'a number, not "1" (the option\'s value, not its index)')
  await nextTick()
  select.value = '-1'
  select.dispatchEvent(new window.Event('change', { bubbles: true }))
  assert.equal(value.value, null, 'the placeholder again is null when clearable')
  mounted.unmount()
  // Clearable without a placeholder text: the row stays after a choice, else there is no way back to null.
  value.value = 2
  mounted = mount({ render: () => h(Select, { modelValue: value.value, 'onUpdate:modelValue': v => { value.value = v }, options, clearable: true, 'aria-label': 'Count' }) })
  await settle()
  const bare = document.querySelector('select.ik-select__input')
  assert.equal(bare.querySelector('option[value="-1"]')?.hidden, false, 'the empty row is in the list with a value chosen')
  bare.value = '-1'
  bare.dispatchEvent(new window.Event('change', { bubbles: true }))
  assert.equal(value.value, null, 'and picking it clears')
})

test('DateInput: yyyy-MM-dd in and out, null when cleared', async () => {
  const value = ref('2026-11-04')
  mounted = mount({ render: () => h(DateInput, { modelValue: value.value, 'onUpdate:modelValue': v => { value.value = v }, clearable: true, 'aria-label': 'Bought on' }) })
  await settle()
  const input = document.querySelector('input[type="date"]')
  assert.equal(input.value, '2026-11-04')
  type(input, '2026-12-01')
  assert.equal(value.value, '2026-12-01')
  await nextTick()
  document.querySelector('.ik-date .ik-control__button').click()
  assert.equal(value.value, null)
})

test('Toggle is a switch; ToggleField names it by its label and says which state a note is for', async () => {
  const on = ref(false)
  mounted = mount({ render: () => h(ToggleField, { modelValue: on.value, 'onUpdate:modelValue': v => { on.value = v }, label: 'It is a place', onDescription: 'shows under Places', offDescription: 'a thing like any other' }) })
  await settle()
  const toggle = document.querySelector('.ik-toggle')
  assert.equal(toggle.getAttribute('role'), 'switch')
  assert.equal(document.getElementById(toggle.getAttribute('aria-labelledby')).textContent, 'It is a place')
  assert.equal(document.querySelector('.ik-toggle-field__description').textContent, 'Off: a thing like any other')
  toggle.click()
  assert.equal(on.value, true)
  await nextTick()
  assert.equal(document.querySelector('.ik-toggle-field__description').textContent, 'On: shows under Places')
  mounted.unmount()
  mounted = mount({ render: () => h(Toggle, { modelValue: true, 'aria-label': 'Dark' }) })
  await settle()
  assert.equal(document.querySelector('.ik-toggle').getAttribute('aria-label'), 'Dark')
})

test('Checkbox: a label click checks it; indeterminate shows as such', async () => {
  const on = ref(false)
  mounted = mount({ render: () => h(Checkbox, { modelValue: on.value, 'onUpdate:modelValue': v => { on.value = v }, description: 'the note' }, () => 'Keep me') })
  await settle()
  const label = document.querySelector('label.ik-check')
  assert.equal(label.textContent.trim().startsWith('Keep me'), true)
  label.querySelector('input').click()
  assert.equal(on.value, true)
  mounted.unmount()
  mounted = mount({ render: () => h(Checkbox, { modelValue: false, indeterminate: true, 'aria-label': 'All' }) })
  await settle()
  assert.equal(document.querySelector('.ik-check input').indeterminate, true)
})

test('RadioGroup: one name for its radios, the chosen value typed; a disabled group takes no choice', async () => {
  const picked = ref('move')
  mounted = mount({ render: () => h(RadioGroup, { modelValue: picked.value, 'onUpdate:modelValue': v => { picked.value = v }, 'aria-label': 'What happens' }, () => [
    h(Radio, { value: 'move' }, () => 'Move them'),
    h(Radio, { value: 'delete', description: 'no undo' }, () => 'Delete them too'),
  ]) })
  await settle()
  const radios = [...document.querySelectorAll('input[type="radio"]')]
  assert.equal(radios.length, 2)
  assert.equal(new Set(radios.map(r => r.name)).size, 1, 'one name')
  assert.equal(radios[0].checked, true)
  assert.equal(document.querySelector('.ik-radios').getAttribute('role'), 'radiogroup')
  radios[1].click()
  assert.equal(picked.value, 'delete')
  mounted.unmount()
  mounted = mount({ render: () => h(RadioGroup, { modelValue: 1, disabled: true }, () => [h(Radio, { value: 1 }, () => 'A'), h(Radio, { value: 2 }, () => 'B')]) })
  await settle()
  assert.equal([...document.querySelectorAll('input[type="radio"]')].every(r => r.disabled), true)
})

test('SegmentedPicker: radios for the keyboard; arrows move the choice past a disabled segment', async () => {
  const value = ref('owned')
  const options = [{ value: 'owned', label: 'Owned' }, { value: 'wanted', label: 'Wanted', disabled: true }, { value: 'gone', label: 'Gone', tone: '#f00' }]
  mounted = mount({ render: () => h(SegmentedPicker, { modelValue: value.value, 'onUpdate:modelValue': v => { value.value = v }, options, ariaLabel: 'Status' }) })
  await settle()
  const buttons = [...document.querySelectorAll('.ik-segments__option')]
  assert.deepEqual(buttons.map(b => b.getAttribute('aria-checked')), ['true', 'false', 'false'])
  assert.deepEqual(buttons.map(b => b.tabIndex), [0, -1, -1], 'only the chosen one is in the tab order')
  buttons[0].dispatchEvent(new window.KeyboardEvent('keydown', { key: 'ArrowRight', bubbles: true, cancelable: true }))
  assert.equal(value.value, 'gone', 'skips the disabled one')
  await nextTick()
  buttons[2].click()
  buttons[1].click()
  assert.equal(value.value, 'gone', 'a disabled segment takes no click')
  assert.ok(document.querySelector('.ik-segments__option:last-child .ik-segments__dot'), 'a tone draws a dot')
})

// ui-kit#233 (fitnessinator's Default rest, healthinator's optional
// Intensity: naive NInputNumber `clearable`): an × back to empty in one press.
test('NumberInput clearable: an × while there is a number (0 too), one press back to null, focus kept; none while empty, disabled or read-only', async () => {
  const value = ref(0)
  const disabled = ref(false)
  const readonly = ref(false)
  mounted = mount({ render: () => h(NumberInput, { modelValue: value.value, 'onUpdate:modelValue': v => { value.value = v }, min: 0, max: 10, precision: 0, clearable: true, clearLabel: 'Clear intensity', disabled: disabled.value, readonly: readonly.value, 'aria-label': 'Intensity' }) })
  await settle()
  const input = document.querySelector('.ik-number input')
  const clear = () => document.querySelector('.ik-number button[aria-label="Clear intensity"]')
  assert.ok(clear(), 'an × for 0')
  assert.equal(clear().getAttribute('tabindex'), '-1', 'out of the tab order, as the steppers')
  clear().click()
  await nextTick()
  assert.equal(value.value, null)
  assert.equal(input.value, '')
  assert.equal(document.activeElement, input, 'the focus in the field')
  assert.equal(clear(), null, 'no × while empty')
  input.dispatchEvent(new window.Event('blur'))
  await nextTick()
  assert.equal(value.value, null, 'left empty: still null, not min')
  value.value = 7
  await nextTick()
  assert.ok(clear(), 'an × for a number set by the page')
  disabled.value = true
  await nextTick()
  assert.equal(clear(), null, 'none while disabled')
  disabled.value = false
  readonly.value = true
  await nextTick()
  assert.equal(clear(), null, 'none while read-only')
})

test('NumberInput without clearable has no ×', async () => {
  const value = ref(3)
  mounted = mount({ render: () => h(NumberInput, { modelValue: value.value, 'onUpdate:modelValue': v => { value.value = v }, 'aria-label': 'Rest' }) })
  await settle()
  assert.equal(document.querySelectorAll('.ik-number button').length, 0)
})
