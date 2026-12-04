// v2 FilterDateRange and Sparkline (2.58.0) for
// v2-filter-date-sparkline-browser.test.mjs: a range bound to `window.range`
// (local-midnight milliseconds, as the root's), one starting with both days
// set, and sparklines named, decorative, of one value and of none.
import { createApp, h, reactive } from 'vue'
import { FilterDateRange, Sparkline } from '../../dist/v2.js'

const range = reactive({ start: null, end: null })
const preset = reactive({ start: new Date(2026, 10, 3).getTime(), end: new Date(2026, 10, 20).getTime() })
window.range = range
window.preset = preset

createApp({
  render: () => h('div', { style: 'width: 520px; padding: 16px' }, [
    h('div', { id: 'empty' }, h(FilterDateRange, {
      label: 'Created',
      startAriaLabel: 'Created from',
      endAriaLabel: 'Created to',
      start: range.start,
      end: range.end,
      'onUpdate:start': value => { range.start = value },
      'onUpdate:end': value => { range.end = value },
    })),
    h('div', { id: 'preset' }, h(FilterDateRange, {
      start: preset.start,
      end: preset.end,
      'onUpdate:start': value => { preset.start = value },
      'onUpdate:end': value => { preset.end = value },
    })),
    h('div', { id: 'spark-named', style: 'width: 200px; color: rgb(0, 128, 255)' }, h(Sparkline, { values: [1, 3, 2, 5], ariaLabel: 'Logins this week', height: 40 })),
    h('div', { id: 'spark-plain', style: 'width: 200px' }, h(Sparkline, { values: [4, 4, Number.NaN, 2] })),
    h('div', { id: 'spark-one', style: 'width: 200px' }, h(Sparkline, { values: [7] })),
    h('div', { id: 'spark-none', style: 'width: 200px' }, h(Sparkline, { values: [] })),
  ]),
}).mount('#app')
