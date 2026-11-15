import assert from './support/assert.mjs'
import test, { after, afterEach } from 'node:test'
import { closeDom, loadModule, settle, type } from './support/dom.mjs'

// A v2 FilterToolbar is a search, a Filters button and the list's own
// controls: the search is named and placeholdered by its props and says
// Search to a phone's keyboard; without filter fields there is no button;
// with them the button says how many are set, controls the panel and
// opens it on the model; Reset emits; `#trailing` is rendered once. A
// FilterField is a label over its control (a click on the caption focuses
// it) or a fieldset with the caption as its legend. happy-dom has no
// Popover API and no layout, so where the panel lands is the browser
// test; here it is open by ARIA and class.
const { FilterToolbar, FilterField, Select } = await loadModule('/dist/v2.js')
const { h, reactive } = await import('vue')
after(closeDom)

let mounted
afterEach(async () => {
  mounted?.unmount()
  mounted = undefined
  await settle()
})

const options = [{ value: 'owned', label: 'Owned' }, { value: 'gone', label: 'Gone' }]

function mountToolbar(state, extra = {}) {
  const root = document.createElement('div')
  document.body.append(root)
  return import('vue').then(({ createApp }) => {
    const app = createApp({
      render: () => h(FilterToolbar, {
        search: state.search,
        'onUpdate:search': (value) => { state.search = value },
        showFilters: state.show,
        'onUpdate:showFilters': (value) => { state.show = value },
        activeCount: state.active,
        searchPlaceholder: 'Search things…',
        searchAriaLabel: 'Search things',
        onReset: () => { state.resets += 1 },
        ...extra.props,
      }, {
        default: extra.noFields ? undefined : () => [
          h(FilterField, { label: 'Status' }, () => h(Select, { id: 'status', modelValue: null, options, placeholder: 'Any' })),
          h(FilterField, { label: 'Dates', group: true }, () => [h('input', { id: 'from', type: 'date' }), h('input', { id: 'to', type: 'date' })]),
        ],
        trailing: extra.noTrailing ? undefined : () => h('button', { id: 'sort', type: 'button' }, 'Sort'),
        ...(extra.search ? { search: extra.search } : {}),
      }),
    })
    app.mount(root)
    return { unmount() { app.unmount(); root.remove() } }
  })
}

const searchInput = () => document.querySelector('.ik-filter-toolbar__search input')
const filtersButton = () => document.querySelector('.ik-filter-toolbar__button')
const panel = () => document.querySelector('.ik-filter-toolbar__panel')

test('the search is named and placeholdered by the props, says Search to a phone\'s keyboard, and follows v-model:search both ways', async () => {
  const state = reactive({ search: 'lens', show: false, active: 0, resets: 0 })
  mounted = await mountToolbar(state)
  await settle()
  const input = searchInput()
  assert.equal(input.getAttribute('aria-label'), 'Search things')
  assert.equal(input.getAttribute('placeholder'), 'Search things…')
  assert.equal(input.getAttribute('enterkeyhint'), 'search')
  assert.equal(input.getAttribute('autocomplete'), 'off')
  assert.equal(input.value, 'lens')
  type(input, 'lens cap')
  await settle()
  assert.equal(state.search, 'lens cap', 'typing updates the model')
  state.search = ''
  await settle()
  assert.equal(input.value, '', 'the model clears the field')
})

test('without filter fields there is no Filters button; with them the button names its panel, says how many are set and opens it on the model', async () => {
  const state = reactive({ search: '', show: false, active: 0, resets: 0 })
  mounted = await mountToolbar(state, { noFields: true })
  await settle()
  assert.equal(filtersButton(), null, 'no button without fields')
  assert.equal(panel(), null)
  mounted.unmount()
  mounted = await mountToolbar(state)
  await settle()
  const button = filtersButton()
  assert.equal(button.tagName, 'BUTTON')
  assert.equal(button.getAttribute('aria-label'), 'Filters', 'a funnel named Filters, no count at zero')
  assert.equal(button.querySelector('.ik-button__label'), null, 'the funnel alone: no word on it')
  assert.ok(button.classList.contains('ik-button--quiet'), 'quiet: no frame at rest')
  assert.equal(button.getAttribute('aria-haspopup'), null, 'a disclosure, not a menu button: expanded and controls say it all')
  assert.equal(button.getAttribute('aria-expanded'), 'false')
  assert.equal(button.getAttribute('aria-controls'), panel().id, 'the button controls the panel')
  assert.equal(panel().getAttribute('role'), 'group')
  assert.equal(panel().getAttribute('aria-label'), 'Filters')
  state.active = 2
  await settle()
  assert.equal(button.querySelector('.ik-filter-toolbar__count').textContent.trim(), '2', 'the count on the button')
  assert.equal(button.getAttribute('aria-label'), 'Filters, 2 active', 'and in its name')
  assert.equal(button.getAttribute('title'), 'Filters, 2 active')
  button.click()
  await settle()
  assert.equal(state.show, true, 'a click sets v-model:show-filters')
  assert.equal(button.getAttribute('aria-expanded'), 'true')
  assert.equal(document.activeElement, document.querySelector('#status'), 'focus on the first control')
  button.click()
  await settle()
  assert.equal(state.show, false, 'a second click clears it')
  state.show = true
  await settle()
  assert.equal(button.getAttribute('aria-expanded'), 'true', 'the model opens it')
  document.activeElement.dispatchEvent(new window.KeyboardEvent('keydown', { key: 'Escape', bubbles: true, cancelable: true }))
  await settle()
  assert.equal(state.show, false, 'Escape closes it')
  assert.equal(document.activeElement, button, 'and focus is back on the button')
})

test('Reset is disabled at zero, enabled with a count, and emits reset', async () => {
  const state = reactive({ search: '', show: true, active: 0, resets: 0 })
  mounted = await mountToolbar(state)
  await settle()
  const reset = document.querySelector('.ik-filter-toolbar__reset')
  assert.equal(reset.textContent.trim(), 'Reset filters')
  assert.equal(reset.disabled, true)
  state.active = 1
  await settle()
  assert.equal(reset.disabled, false)
  reset.focus()
  reset.click()
  state.active = 0 // the application cleared its filters
  await settle()
  assert.equal(state.resets, 1)
  assert.equal(state.show, true, 'the panel stays open: the application clears, the user sees')
  assert.equal(reset.disabled, true, 'Reset disabled itself')
  assert.equal(document.activeElement, document.querySelector('#status'), 'focus moved to the first control, not to the page')
  document.activeElement.dispatchEvent(new window.KeyboardEvent('keydown', { key: 'Escape', bubbles: true, cancelable: true }))
  await settle()
  assert.equal(state.show, false, 'so Escape still closes the panel')
})

test('filterButton="label" keeps the framed button that says Filters and its count', async () => {
  const state = reactive({ search: '', show: false, active: 3, resets: 0 })
  mounted = await mountToolbar(state, { props: { filterButton: 'label' } })
  await settle()
  const button = filtersButton()
  assert.equal(button.textContent.replace(/\s+/g, ' ').trim(), 'Filters 3')
  assert.equal(button.getAttribute('aria-label'), null)
  assert.ok(button.classList.contains('ik-button--soft'))
})

test('the labels come from the props', async () => {
  const state = reactive({ search: '', show: true, active: 1, resets: 0 })
  mounted = await mountToolbar(state, { props: { filterLabel: 'Фільтри', resetLabel: 'Скинути', searchDisabled: true, activeCountText: n => `${n} активний` } })
  await settle()
  assert.equal(filtersButton().getAttribute('aria-label'), 'Фільтри, 1 активний')
  assert.equal(panel().getAttribute('aria-label'), 'Фільтри')
  assert.equal(document.querySelector('.ik-filter-toolbar__reset').textContent.trim(), 'Скинути')
  assert.equal(searchInput().disabled, true, 'searchDisabled disables the search')
})

test('#trailing is rendered once, after the button, and not at all without it', async () => {
  const state = reactive({ search: '', show: false, active: 0, resets: 0 })
  mounted = await mountToolbar(state)
  await settle()
  const parts = [...document.querySelector('.ik-filter-toolbar').children].map(el => el.className.split(' ')[0])
  assert.deepEqual(parts, ['ik-filter-toolbar__search', 'ik-filter-toolbar__filters', 'ik-filter-toolbar__trailing'], 'search, filters, trailing')
  assert.equal(document.querySelectorAll('#sort').length, 1, 'the trailing control once')
  mounted.unmount()
  mounted = await mountToolbar(state, { noTrailing: true })
  await settle()
  assert.equal(document.querySelector('.ik-filter-toolbar__trailing'), null)
})

test('a FilterField is a label over its control, named by the caption; group makes it a fieldset with the caption as legend', async () => {
  const state = reactive({ search: '', show: true, active: 0, resets: 0 })
  mounted = await mountToolbar(state)
  await settle()
  const fields = [...document.querySelectorAll('.ik-filter-field')]
  assert.deepEqual(fields.map(f => f.tagName), ['LABEL', 'FIELDSET'])
  assert.equal(fields[0].querySelector('.ik-filter-field__label').textContent.trim(), 'Status')
  assert.equal(document.querySelector('#status').closest('label'), fields[0], 'the label wraps the select, so it names it and a click on the caption focuses it')
  assert.equal(fields[1].querySelector('legend').textContent.trim(), 'Dates')
  assert.equal(fields[1].querySelector('legend').classList.contains('ik-filter-field__label'), true)
  assert.equal(fields[1].querySelectorAll('input').length, 2, 'two controls under one caption')
})

test('#search stands in the search\'s place instead of the kit\'s SearchInput, with the button and #trailing after it', async () => {
  const state = reactive({ search: 'ignored', show: false, active: 1, resets: 0 })
  mounted = await mountToolbar(state, {
    search: () => h('input', { id: 'own-query', 'aria-label': 'Query' }),
  })
  await settle()
  const parts = [...document.querySelector('.ik-filter-toolbar').children].map(el => el.className.split(' ')[0])
  assert.deepEqual(parts, ['ik-filter-toolbar__search', 'ik-filter-toolbar__filters', 'ik-filter-toolbar__trailing'], 'the slot takes the search\'s place and width')
  assert.ok(document.querySelector('.ik-filter-toolbar__search #own-query'), 'the application\'s control is rendered there')
  assert.equal(document.querySelectorAll('input[type="search"]').length, 0, 'no kit SearchInput beside it')
  filtersButton().click()
  await settle()
  assert.equal(state.show, true, 'the Filters button still opens its panel')
})
