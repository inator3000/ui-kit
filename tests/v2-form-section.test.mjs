import assert from './support/assert.mjs'
import test, { after, afterEach } from 'node:test'
import { closeDom, loadModule, mount, settle } from './support/dom.mjs'

// A FormSection folds when removed and unfolds on Undo, moving focus to the
// control that takes the pressed one's place; a SearchInput is named
// "Search" and clears; a ListSection shows its empty line; a Row with
// `selected` is a pressed button with a check; a Loading is a status.
const { FormSection, ListSection, Loading, Row, SearchInput } = await loadModule('/dist/v2.js')
const { h, ref, nextTick } = await import('vue')
after(closeDom)

let mounted
afterEach(async () => {
  mounted?.unmount()
  mounted = undefined
  await settle()
})

test('FormSection: × emits remove; folded it says what goes and Undo brings it back; focus follows', async () => {
  const removed = ref(false)
  const events = []
  mounted = mount({ render: () => h(FormSection, {
    title: 'Purchase & warranty',
    removed: removed.value,
    cleared: '4 values cleared',
    name: 'purchase',
    onRemove: () => { events.push('remove'); removed.value = true },
    onUndo: () => { events.push('undo'); removed.value = false },
  }, { default: () => h('input', { id: 'field' }), actions: () => h('button', { id: 'limits', type: 'button' }, 'Limits') }) })
  await settle()
  const section = document.querySelector('.ik-form-section')
  assert.equal(section.dataset.section, 'purchase')
  assert.equal(section.querySelector('.ik-form-section__title').textContent, 'Purchase & warranty')
  assert.ok(section.querySelector('#limits'), 'the actions slot is on the band')
  const remove = section.querySelector('.ik-form-section__remove')
  assert.equal(remove.getAttribute('aria-label'), 'Remove Purchase & warranty')
  remove.focus()
  remove.click()
  await settle()
  assert.deepEqual(events, ['remove'])
  assert.equal(section.querySelector('#field') === null, true, 'the fields are folded away')
  const strip = section.querySelector('.ik-form-section__strip')
  assert.equal(strip.getAttribute('role'), 'status')
  assert.ok(strip.textContent.includes('will be removed') && strip.textContent.includes('4 values cleared'))
  const undo = strip.querySelector('button')
  // Compared as a boolean: a failing node-to-node assertion would print two DOM trees.
  assert.equal(document.activeElement === undo, true, 'focus moved to Undo')
  undo.click()
  await settle()
  assert.deepEqual(events, ['remove', 'undo'])
  assert.ok(section.querySelector('#field'), 'unfolded')
  assert.equal(document.activeElement === section.querySelector('.ik-form-section__remove'), true, 'focus back on the ×')
})

test('FormSection: a × or Undo clicked without taking focus (WebKit) still hands focus to its replacement', async () => {
  const removed = ref(false)
  mounted = mount({ render: () => h(FormSection, { title: 'Purchase', removed: removed.value, onRemove: () => { removed.value = true }, onUndo: () => { removed.value = false } }, () => h('input', { id: 'field' })) })
  await settle()
  const section = document.querySelector('.ik-form-section')
  document.body.focus()
  section.querySelector('.ik-form-section__remove').click()
  await settle()
  const undo = section.querySelector('.ik-form-section__strip button')
  assert.equal(document.activeElement === undo, true, '× pressed with focus on the body: Undo takes the focus')
  document.body.focus()
  undo.click()
  await settle()
  assert.equal(document.activeElement === section.querySelector('.ik-form-section__remove'), true, 'Undo pressed with focus on the body: the × takes the focus')
})

test('FormSection: a press the parent did not answer is not read into a later fold from the form', async () => {
  const removed = ref(false)
  mounted = mount({ render: () => h('div', [h('input', { id: 'elsewhere' }), h(FormSection, { title: 'Purchase', removed: removed.value, onRemove: () => {} }, () => h('input', { id: 'field' }))]) })
  await settle()
  document.querySelector('.ik-form-section__remove').click()
  await settle()
  assert.ok(document.querySelector('#field'), 'the parent asked first and the user cancelled: still unfolded')
  const elsewhere = document.querySelector('#elsewhere')
  elsewhere.focus()
  removed.value = true
  await settle()
  assert.ok(document.querySelector('.ik-form-section__strip'), 'folded by the form later')
  assert.equal(document.activeElement === elsewhere, true, 'the old press is spent: focus stays in the unrelated field')
})

test('FormSection removed from elsewhere (a reset, a record loading) leaves focus where it is', async () => {
  const removed = ref(false)
  mounted = mount({ render: () => h('div', [h('input', { id: 'elsewhere' }), h(FormSection, { title: 'Purchase', removed: removed.value }, () => h('input', { id: 'field' }))]) })
  await settle()
  const elsewhere = document.querySelector('#elsewhere')
  elsewhere.focus()
  removed.value = true
  await settle()
  assert.ok(document.querySelector('.ik-form-section__strip'), 'folded')
  assert.equal(document.activeElement === elsewhere, true, 'folded by the form: focus stays in the unrelated field, not on Undo')
  removed.value = false
  await settle()
  assert.ok(document.querySelector('#field'), 'unfolded')
  assert.equal(document.activeElement === elsewhere, true, 'unfolded by the form: focus stays, not on the ×')
})

test('FormSection fixed: no ×; lit: the outline class', async () => {
  mounted = mount({ render: () => h(FormSection, { title: 'Notes', fixed: true, lit: true }, () => 'body') })
  await settle()
  const section = document.querySelector('.ik-form-section')
  assert.equal(section.querySelector('.ik-form-section__remove') === null, true, 'no ×')
  assert.equal(section.classList.contains('ik-form-section--lit'), true)
})

test('SearchInput: a search field named Search, a magnifier before the text, cleared by its ×', async () => {
  const query = ref('lamp')
  mounted = mount({ render: () => h(SearchInput, { modelValue: query.value, 'onUpdate:modelValue': v => { query.value = v }, placeholder: 'Search things…' }) })
  await settle()
  const input = document.querySelector('.ik-search input')
  assert.equal(input.type, 'search')
  assert.equal(input.getAttribute('aria-label'), 'Search')
  assert.equal(input.placeholder, 'Search things…')
  assert.ok(document.querySelector('.ik-search .ik-control__affix--prefix svg'), 'the magnifier')
  document.querySelector('.ik-search .ik-control__button').click()
  assert.equal(query.value, '')
})

test('ListSection: title, count and note on the head; rows in the frame; the empty line when told', async () => {
  mounted = mount({ render: () => h(ListSection, { title: 'Other things', count: 2, note: 'allowed, with a warning' }, {
    default: () => [h(Row, { selected: false }, () => 'A'), h(Row, { selected: true }, () => 'B')],
    empty: () => 'Nothing else matches.',
  }) })
  await settle()
  const head = document.querySelector('.ik-list-section__head')
  assert.equal(head.querySelector('.ik-list-section__title').textContent, 'Other things')
  assert.equal(head.querySelector('.ik-list-section__count').textContent, '2')
  assert.equal(head.querySelector('.ik-list-section__note').textContent, 'allowed, with a warning')
  assert.equal(document.querySelectorAll('.ik-list-section__frame .ik-row').length, 2)
  assert.equal(document.querySelector('.ik-list-section__empty').textContent, 'Nothing else matches.')
})

test('Row with selected: aria-pressed on the button, a check only on the chosen one; nothing on a row that only shows', async () => {
  mounted = mount({ render: () => h('div', [h(Row, { id: 'a', selected: false }, () => 'A'), h(Row, { id: 'b', selected: true }, () => 'B'), h(Row, { id: 'c' }, () => 'C'), h(Row, { id: 'd', interactive: false, selected: true }, () => 'D')]) })
  await settle()
  const shown = document.querySelector('#d')
  assert.equal(shown.querySelector('.ik-row__main').tagName, 'DIV')
  assert.equal(shown.classList.contains('ik-row--selectable'), false, 'a row that only shows is not selectable')
  assert.equal(shown.querySelector('.ik-row-check, .ik-row__trailing'), null, 'no ring or check on it')
  await settle()
  const [a, b, c] = ['a', 'b', 'c'].map(id => document.getElementById(id))
  assert.equal(a.querySelector('button').getAttribute('aria-pressed'), 'false')
  assert.equal(b.querySelector('button').getAttribute('aria-pressed'), 'true')
  assert.equal(c.querySelector('button').getAttribute('aria-pressed'), null, 'a plain row is not pressable')
  assert.ok(a.querySelector('.ik-row__check') && !a.querySelector('.ik-row__check--on'), 'a ring')
  assert.ok(b.querySelector('.ik-row__check--on'), 'a check')
  assert.equal(c.querySelector('.ik-row__check') === null, true)
})

test('Loading is a status with its words', async () => {
  mounted = mount({ render: () => h(Loading, { label: 'Looking…', compact: true }) })
  await settle()
  const loading = document.querySelector('.ik-loading')
  assert.equal(loading.getAttribute('role'), 'status')
  assert.equal(loading.textContent.trim(), 'Looking…')
  assert.equal(loading.classList.contains('ik-loading--compact'), true)
})
