// A PageHeader in a frame as wide as a phone's page content, for
// page-header-layout.test.mjs. `window.show({ width })` renders it with two
// phone actions: a sort chip and a ⋮ menu, as familyinator3000's People page has.
import { createApp, h, nextTick, reactive } from 'vue'
import { ActionMenu, PageHeader, SelectChip } from '../../dist/index.js'

const state = reactive({ width: 334, sort: 'kin' })
const sortOptions = [
  { value: 'kin', label: 'Closest to you' },
  { value: 'name', label: 'Name' },
]

createApp({
  render: () =>
    h('div', { id: 'frame', style: { width: `${state.width}px` } }, h(PageHeader, { title: 'People', subtitle: '139 people' }, {
      'mobile-actions': () => [
        h(SelectChip, {
          modelValue: state.sort,
          options: sortOptions,
          'aria-label': 'Sort people',
          'onUpdate:modelValue': (value) => (state.sort = value),
        }),
        h(ActionMenu, { options: [{ key: 'import', label: 'Import GEDCOM' }], 'aria-label': 'More people actions' }),
      ],
      actions: () => h('button', { type: 'button' }, 'Add person'),
    })),
}).mount('#app')

window.show = async (next) => {
  Object.assign(state, { width: 334 }, next)
  await nextTick()
}
