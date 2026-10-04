// ui-kit#58: an application sets attributes on FilterToolbar's search field
// (a phone's "Search" Enter key, no form-history suggestions over results)
// without copying the toolbar.
import assert from 'node:assert/strict'
import test, { after, afterEach } from 'node:test'
import { closeDom, loadModule, mount, settle } from './support/dom.mjs'

const { h } = await import('vue')
const { default: FilterToolbar } = await loadModule('/src/components/FilterToolbar.vue')
after(closeDom)

let mounted
afterEach(async () => {
  mounted?.unmount()
  mounted = undefined
  await settle()
})

/** The search text field a keyboard or screen reader lands on. */
function searchField() {
  const fields = document.querySelectorAll('.inator-filter-toolbar input')
  assert.equal(fields.length, 1)
  return fields[0]
}

test('FilterToolbar puts searchInputProps on its search field and keeps its name', async () => {
  mounted = mount({
    render: () => h(FilterToolbar, {
      searchAriaLabel: 'Search your library',
      searchInputProps: { enterkeyhint: 'search', autocomplete: 'off' },
    }),
  })
  await settle()

  const field = searchField()
  assert.equal(field.getAttribute('enterkeyhint'), 'search')
  assert.equal(field.getAttribute('autocomplete'), 'off')
  assert.equal(field.getAttribute('aria-label'), 'Search your library')
})

test('FilterToolbar searchInputProps may name the field itself', async () => {
  mounted = mount({
    render: () => h(FilterToolbar, { searchInputProps: { 'aria-label': 'Title, person or tag' } }),
  })
  await settle()

  assert.equal(searchField().getAttribute('aria-label'), 'Title, person or tag')
})

test('FilterToolbar without searchInputProps names its search field "Search"', async () => {
  mounted = mount(FilterToolbar)
  await settle()

  const field = searchField()
  assert.equal(field.getAttribute('aria-label'), 'Search')
  assert.equal(field.getAttribute('enterkeyhint'), null)
})
