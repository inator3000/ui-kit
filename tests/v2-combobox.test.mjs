import assert from './support/assert.mjs'
import test, { after, afterEach } from 'node:test'
import { closeDom, loadModule, mount, settle } from './support/dom.mjs'

// A ComboBox is a combobox: typing filters the list by label, arrows move
// the active option, Enter picks it (or creates what was typed), Escape
// closes; one value or several as chips with an × each; the value as the
// option gave it. happy-dom has no Popover API, so here the list is only
// `open` by class and ARIA; where it lands on screen is the browser test.
const { ComboBox } = await loadModule('/dist/v2.js')
const { h, ref, nextTick } = await import('vue')
after(closeDom)

let mounted
afterEach(async () => {
  mounted?.unmount()
  mounted = undefined
  await settle()
})

const options = [
  { value: 1, label: 'Server' },
  { value: 2, label: 'Phone' },
  { value: 3, label: 'Display', group: 'Screens' },
  { value: 4, label: 'Projector', group: 'Screens', disabled: true },
]
const input = () => document.querySelector('.ik-combo input')
const shown = () => [...document.querySelectorAll('.ik-combo__option')].map(o => o.textContent.trim())
const type = (value) => { input().value = value; input().dispatchEvent(new window.Event('input', { bubbles: true })) }
const key = (k) => input().dispatchEvent(new window.KeyboardEvent('keydown', { key: k, bubbles: true, cancelable: true }))

test('single: a combobox that filters by label; Enter picks the active option, typed as given', async () => {
  const value = ref(null)
  const searches = []
  mounted = mount({ render: () => h(ComboBox, { modelValue: value.value, 'onUpdate:modelValue': v => { value.value = v }, onSearch: q => searches.push(q), options, placeholder: 'Pick a class', 'aria-label': 'Class' }) })
  await settle()
  const field = input()
  assert.equal(field.getAttribute('role'), 'combobox')
  assert.equal(field.getAttribute('aria-expanded'), 'false')
  assert.equal(field.getAttribute('aria-label'), 'Class', 'attributes land on the input')
  assert.equal(field.placeholder, 'Pick a class')
  field.dispatchEvent(new window.Event('focus'))
  await settle()
  assert.equal(field.getAttribute('aria-expanded'), 'true', 'focus opens the list')
  assert.deepEqual(shown(), ['Server', 'Phone', 'Display', 'Projector'])
  assert.deepEqual([...document.querySelectorAll('.ik-combo__group')].map(g => g.textContent), ['Screens'])
  type('p')
  await settle()
  assert.deepEqual(shown(), ['Phone', 'Display', 'Projector'], 'filtered by label, any case')
  assert.deepEqual(searches, ['p'])
  assert.equal(document.querySelector('.ik-combo__option--active').textContent.trim(), 'Phone', 'the first match is active')
  key('ArrowDown')
  await nextTick()
  assert.equal(document.querySelector('.ik-combo__option--active').textContent.trim(), 'Display')
  key('ArrowDown')
  await nextTick()
  assert.equal(document.querySelector('.ik-combo__option--active').textContent.trim(), 'Phone', 'wraps, skipping the disabled one')
  key('ArrowUp')
  await nextTick()
  key('Enter')
  await settle()
  assert.equal(value.value, 3, 'a number, the option\'s value')
  assert.equal(field.getAttribute('aria-expanded'), 'false', 'picked: the list closes')
  assert.equal(document.querySelector('.ik-combo__value').textContent, 'Display', 'the label shows')
  assert.equal(field.value, '', 'the query is cleared')
  assert.equal(field.placeholder, '', 'and no placeholder under the label')
  field.dispatchEvent(new window.Event('focus'))
  await settle()
  assert.equal(document.querySelector('.ik-combo__value'), null, 'open: the label gives way to the query')
  assert.equal(field.placeholder, 'Display', 'the chosen label as the placeholder meanwhile')
  key('Escape')
  await settle()
  assert.equal(field.placeholder, '')
})

test('multiple: chips with an ×, Backspace removes the last, Escape closes, clear empties', async () => {
  const value = ref([1])
  mounted = mount({ render: () => h(ComboBox, { modelValue: value.value, 'onUpdate:modelValue': v => { value.value = v }, options, multiple: true, clearable: true }) })
  await settle()
  assert.deepEqual([...document.querySelectorAll('.ik-combo__chip-label')].map(c => c.textContent), ['Server'])
  input().dispatchEvent(new window.Event('focus'))
  await settle()
  document.querySelectorAll('.ik-combo__option')[1].click()
  await settle()
  assert.deepEqual(value.value, [1, 2])
  assert.equal(input().getAttribute('aria-expanded'), 'true', 'stays open for more')
  assert.deepEqual([...document.querySelectorAll('.ik-combo__option[aria-selected="true"]')].map(o => o.textContent.trim()), ['Server', 'Phone'])
  document.querySelectorAll('.ik-combo__option')[0].click()
  await settle()
  assert.deepEqual(value.value, [2], 'clicking a picked option unpicks it')
  key('Backspace')
  await settle()
  assert.deepEqual(value.value, [], 'Backspace on an empty field removes the last chip')
  value.value = [1, 3]
  await settle()
  document.querySelector('.ik-combo__chip-remove').click()
  await settle()
  assert.deepEqual(value.value, [3], 'the chip\'s × removes it')
  key('Escape')
  await settle()
  assert.equal(input().getAttribute('aria-expanded'), 'false')
  document.querySelector('.ik-combo > .ik-control__button').click()
  await settle()
  assert.deepEqual(value.value, [], 'clear empties')
})

test('creatable: what is typed and not listed can be added; it shows as a chip by its label', async () => {
  const value = ref(['homelab'])
  const created = []
  mounted = mount({ render: () => h(ComboBox, { modelValue: value.value, 'onUpdate:modelValue': v => { value.value = v }, onCreate: l => created.push(l), options: [{ value: 'homelab', label: 'homelab' }, { value: 'proxmox', label: 'proxmox' }], multiple: true, creatable: true }) })
  await settle()
  input().dispatchEvent(new window.Event('focus'))
  type('Prox')
  await settle()
  assert.deepEqual(shown(), ['proxmox', 'Add "Prox"'], 'the matches first, then the create row; Enter takes the first match')
  assert.equal(document.querySelector('.ik-combo__option--active').textContent.trim(), 'proxmox')
  type('proxmox')
  await settle()
  assert.deepEqual(shown(), ['proxmox'], 'an exact label offers no create row')
  type('new-tag')
  await settle()
  assert.deepEqual(shown(), ['Add "new-tag"'])
  key('Enter')
  await settle()
  assert.deepEqual(value.value, ['homelab', 'new-tag'])
  assert.deepEqual(created, ['new-tag'])
  assert.deepEqual([...document.querySelectorAll('.ik-combo__chip-label')].map(c => c.textContent), ['homelab', 'new-tag'], 'the new value is a chip by its own label')
  type('homelab')
  await settle()
  assert.deepEqual(shown(), ['homelab'], 'a value already picked is not offered to create')
})

test('filterable off: the list is what the application answered search with, matched on anything, and the field stays typeable', async () => {
  // A server search by e-mail: what comes back has no trace of the query in its labels, and must still show.
  const people = [{ value: 1, label: 'Ann Smith', email: 'ann@example.com' }, { value: 2, label: 'Bob Jones', email: 'bob@example.com' }]
  const value = ref(null)
  const found = ref(people)
  mounted = mount({ render: () => h(ComboBox, { modelValue: value.value, 'onUpdate:modelValue': v => { value.value = v }, onSearch: q => { found.value = q ? people.filter(p => p.email.startsWith(q)) : people }, options: found.value, filterable: false }) })
  await settle()
  assert.equal(input().readOnly, false, 'typing is for the search')
  input().dispatchEvent(new window.Event('focus'))
  type('bob@')
  await settle()
  assert.deepEqual(shown(), ['Bob Jones'], 'the handler\'s result, not a label match for "bob@"')
  assert.equal(document.querySelector('.ik-combo__note'), null, 'no "Nothing matches" over it')
  key('Enter')
  await settle()
  assert.equal(value.value, 2)
})

test('disabled: no list, no typing; a disabled option takes no pick', async () => {
  const value = ref(null)
  mounted = mount({ render: () => h(ComboBox, { modelValue: value.value, 'onUpdate:modelValue': v => { value.value = v }, options, disabled: true }) })
  await settle()
  assert.equal(input().disabled, true)
  input().dispatchEvent(new window.Event('focus'))
  await settle()
  assert.equal(input().getAttribute('aria-expanded'), 'false')
  mounted.unmount()
  mounted = mount({ render: () => h(ComboBox, { modelValue: value.value, 'onUpdate:modelValue': v => { value.value = v }, options }) })
  await settle()
  input().dispatchEvent(new window.Event('focus'))
  await settle()
  document.querySelectorAll('.ik-combo__option')[3].click()
  await settle()
  assert.equal(value.value, null, 'Projector is disabled')
})
