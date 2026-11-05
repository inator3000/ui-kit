// ui-kit#58: an application sets attributes on FilterToolbar's search field
// (a phone's "Search" Enter key, no form-history suggestions over results)
// without copying the toolbar.
import assert from './support/assert.mjs'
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

// ui-kit#50: a page with only a search and a result count (netruninator's
// inventory) uses FilterToolbar too, so it gets no Filters button that opens
// an empty panel, and the count sits at the end of the row.
const filtersButton = () => document.querySelector('.inator-filter-toolbar .inator-filter-popover__trigger')

test('FilterToolbar without filter fields shows no Filters button', async () => {
  mounted = mount({ render: () => h(FilterToolbar, null, { trailing: () => h('span', { class: 'count' }, '3 / 9') }) })
  await settle()

  assert.equal(Boolean(filtersButton()), false, 'no Filters button')
  assert.equal(searchField().getAttribute('aria-label'), 'Search')
})

test('FilterToolbar with filter fields keeps its Filters button', async () => {
  mounted = mount({ render: () => h(FilterToolbar, null, { default: () => h('p', 'Status') }) })
  await settle()

  assert.ok(filtersButton(), 'a Filters button')
})

test('FilterToolbar puts #trailing at the end of the row, after the Filters button', async () => {
  mounted = mount({
    render: () => h(FilterToolbar, null, {
      default: () => h('p', 'Status'),
      trailing: () => h('span', { class: 'count' }, '3 / 9'),
    }),
  })
  await settle()

  const row = [...document.querySelector('.inator-filter-toolbar').children]
  const last = row.at(-1)
  assert.ok(last?.querySelector('.count'), 'the count is the last thing in the row')
  assert.ok(row.slice(0, -1).some((part) => part.querySelector('.inator-filter-popover__trigger')), 'the Filters button comes before it')
})
