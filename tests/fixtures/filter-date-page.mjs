// A FilterPopover holding a FilterDateRange, for filter-date-panel.test.mjs:
// the short filter sheet of a history page.
import { createApp, h, reactive } from 'vue'
import { FilterDateRange, FilterPopover } from '../../dist/index.js'

const state = reactive({ show: false, start: null, end: null })
window.filterState = state

createApp({
  render: () => h('div', { style: 'padding: 16px' }, h(FilterPopover, {
    show: state.show,
    'onUpdate:show': (value) => { state.show = value },
    activeCount: state.start === null ? 0 : 1,
  }, {
    default: () => h(FilterDateRange, {
      label: 'Date',
      start: state.start,
      end: state.end,
      'onUpdate:start': (value) => { state.start = value },
      'onUpdate:end': (value) => { state.end = value },
    }),
  })),
}).mount('#app')
