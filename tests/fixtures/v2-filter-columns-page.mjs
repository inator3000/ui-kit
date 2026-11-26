// A FilterToolbar whose panel holds its fields in two FilterColumns, for
// v2-filter-columns.test.mjs: the first column Class, Status, Place, Tag and
// a fieldset of two checkboxes (`#incomplete`, `#photo`); the second four
// From/To date pairs and a price pair (`#bought-from` … `#price-to`), as
// thinginator's Things filters. `fixture.showFilters` opens it.
import { createApp, h, nextTick, reactive } from 'vue'
import { createInatorTheme, inatorBrandCssVars } from '../../dist/index.js'
import { Card, CardContent, FilterColumn, FilterField, FilterToolbar, Select } from '../../dist/v2.js'

const theme = createInatorTheme({ primary: '#ff7a1a', primaryHover: '#ff9a4d', primaryPressed: '#e85d04' })
// `fixture.columns`: 1 leaves the second column out (one behind a `v-if`).
const fixture = reactive({ search: '', showFilters: false, columns: 2 })
window.fixture = fixture

const options = [{ value: 'a', label: 'One' }, { value: 'b', label: 'Two' }]
const select = (id, label) => h(FilterField, { label }, () => h(Select, { id, modelValue: null, options, placeholder: 'Any' }))
const pair = (id, label, type = 'text') => h(FilterField, { label, group: true }, () => h('div', { style: 'display: grid; grid-template-columns: 1fr 1fr; gap: 8px' }, [
  h('input', { id: `${id}-from`, type, 'aria-label': `${label} from`, style: 'box-sizing: border-box; width: 100%; min-width: 0; height: 36px' }),
  h('input', { id: `${id}-to`, type, 'aria-label': `${label} to`, style: 'box-sizing: border-box; width: 100%; min-width: 0; height: 36px' }),
]))
const check = (id, text) => h('label', { style: 'display: flex; gap: 6px; align-items: center' }, [h('input', { id, type: 'checkbox' }), text])

createApp({
  render: () => h('div', { id: 'frame', style: { ...inatorBrandCssVars(theme), minHeight: '100vh', background: 'var(--color-surface-0)', padding: '16px', boxSizing: 'border-box' } }, [
    h(Card, { id: 'toolbar-card' }, () => h(CardContent, null, () => h(FilterToolbar, {
      id: 'toolbar',
      search: fixture.search,
      'onUpdate:search': (value) => { fixture.search = value },
      showFilters: fixture.showFilters,
      'onUpdate:showFilters': (value) => { fixture.showFilters = value },
      searchAriaLabel: 'Search things',
    }, {
      default: () => [
        h(FilterColumn, { id: 'column-a' }, () => [
          select('class', 'Class'),
          select('status', 'Status'),
          select('place', 'Place'),
          select('tag', 'Tag'),
          h(FilterField, { label: 'Only', group: true }, () => [check('incomplete', 'Incomplete'), check('photo', 'With photo')]),
        ]),
        fixture.columns === 2 && h(FilterColumn, { id: 'column-b' }, () => [
          pair('price', 'Price', 'number'),
          pair('bought', 'Bought'),
          pair('warranty', 'Warranty'),
          pair('added', 'Added'),
          pair('changed', 'Changed'),
        ]),
      ],
    }))),
  ]),
}).mount('#app')

const frames = () => new Promise(resolve => requestAnimationFrame(() => requestAnimationFrame(resolve)))
window.settle = async () => {
  await nextTick()
  await frames()
}
