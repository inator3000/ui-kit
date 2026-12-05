import assert from './support/assert.mjs'
import test, { after, afterEach } from 'node:test'
import { closeDom, loadModule, mount, settle } from './support/dom.mjs'

// An option without a `group` after grouped ones belongs to no group
// (cookinator's ChangeSheet: "Something else" after the "Steps" group): a
// line ends the group above and the option stands under no heading. It
// was drawn under the last group's heading, as one of its options. The
// line is not an option: the arrows step over it.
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
  { value: 'salt', label: 'Salt', group: 'Ingredients' },
  { value: 'boil', label: 'Boil', group: 'Steps' },
  { value: 'bake', label: 'Bake', group: 'Steps' },
  { value: 'other', label: 'Something else' },
]
const input = () => document.querySelector('.ik-combo input')
const key = k => input().dispatchEvent(new window.KeyboardEvent('keydown', { key: k, bubbles: true, cancelable: true }))
const press = () => input().dispatchEvent(new window.PointerEvent('pointerdown', { bubbles: true, cancelable: true }))
const list = () => [...document.querySelector('.ik-combo__list').children].map((el) => {
  if (el.classList.contains('ik-combo__group')) return `# ${el.textContent.trim()}`
  if (el.classList.contains('ik-combo__option')) return el.textContent.trim()
  if (el.classList.contains('ik-combo__divider')) return '---'
  return el.className
})

test('an ungrouped option after a group is not under that group\'s heading: a line ends the group', async () => {
  const value = ref(null)
  mounted = mount({ render: () => h(ComboBox, { modelValue: value.value, 'onUpdate:modelValue': v => { value.value = v }, options, 'aria-label': 'Change' }) })
  await settle()
  press()
  await settle()
  assert.deepEqual(list(), ['# Ingredients', 'Salt', '# Steps', 'Boil', 'Bake', '---', 'Something else'])
  const line = document.querySelector('.ik-combo__divider')
  assert.equal(line.getAttribute('aria-hidden'), 'true', 'not an item for a screen reader')
  // The arrows go from Bake to Something else, over the line.
  for (let i = 0; i < 3; i += 1) { key('ArrowDown'); await nextTick() }
  assert.equal(document.querySelector('.ik-combo__option--active').textContent.trim(), 'Bake')
  key('ArrowDown')
  await nextTick()
  assert.equal(document.querySelector('.ik-combo__option--active').textContent.trim(), 'Something else')
  key('Enter')
  await settle()
  assert.equal(value.value, 'other')
})

test('ungrouped options first, then groups: no line before the first heading', async () => {
  mounted = mount({ render: () => h(ComboBox, { modelValue: null, options: [options[3], ...options.slice(0, 3)], 'aria-label': 'Change' }) })
  await settle()
  press()
  await settle()
  assert.deepEqual(list(), ['Something else', '# Ingredients', 'Salt', '# Steps', 'Boil', 'Bake'])
})

test('creatable: what is typed after a group is under no heading either (Rei r1 on #432)', async () => {
  mounted = mount({ render: () => h(ComboBox, { modelValue: null, options: options.slice(0, 3), creatable: true, 'aria-label': 'Change' }) })
  await settle()
  press()
  await settle()
  input().value = 'Bo'
  input().dispatchEvent(new window.Event('input', { bubbles: true }))
  await settle()
  const rows = [...document.querySelector('.ik-combo__list').children].map(el => (el.classList.contains('ik-combo__divider') ? '---' : el.className.includes('group') ? 'group' : el.className.includes('create') ? 'create' : 'option'))
  assert.deepEqual(rows.slice(-2), ['---', 'create'], rows.join(','))
})
