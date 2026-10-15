// A DashboardHeader in a frame as wide as a dashboard's content, for
// dashboard-header-layout.test.mjs. `window.show({ width, username, range })`
// renders it; `range: true` gives it steaminator3000's reporting periods,
// `action: true` an application action beside them (todoinator3000's "New task"),
// `rangeMinWidth` the picker's minimum width an application may set.
import { createApp, h, nextTick, reactive } from 'vue'
import { DashboardHeader, useRangePicker } from '../../dist/index.js'

const period = useRangePicker(null, ['today', '7d', '30d'], '30d')

const state = reactive({ width: 334, username: 'misaka', range: false, action: false, rangeMinWidth: null })

createApp({
  render: () => h('div', {
    id: 'frame',
    style: {
      width: `${state.width}px`,
      ...(state.rangeMinWidth ? { '--inator-dashboard-range-min-width': `${state.rangeMinWidth}px` } : {}),
    },
  }, h(DashboardHeader, {
    username: state.username,
    ...(state.range ? { range: period, rangeLabel: 'Reporting period' } : {}),
  }, state.action ? { actions: () => h('button', { id: 'app-action', type: 'button' }, 'New task') } : {})),
}).mount('#app')

window.show = async (next) => {
  Object.assign(state, { username: 'misaka', range: false, action: false, rangeMinWidth: null }, next)
  await nextTick()
}
