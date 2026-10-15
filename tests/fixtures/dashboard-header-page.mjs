// A DashboardHeader in a frame as wide as a dashboard's content, for
// dashboard-header-layout.test.mjs. `window.show({ width, username, range })`
// renders it; `range: true` gives it steaminator3000's reporting periods.
import { createApp, h, nextTick, reactive } from 'vue'
import { DashboardHeader } from '../../dist/index.js'

const PERIODS = [
  { value: 'today', label: 'Today' },
  { value: '7d', label: '7d', menuLabel: 'Last 7 days' },
  { value: '30d', label: '30d', menuLabel: 'Last 30 days' },
]

const state = reactive({ width: 334, username: 'misaka', range: false })

createApp({
  render: () => h('div', { id: 'frame', style: { width: `${state.width}px` } }, h(DashboardHeader, {
    username: state.username,
    ...(state.range ? { range: '30d', rangeOptions: PERIODS, rangeLabel: 'Reporting period' } : {}),
  })),
}).mount('#app')

window.show = async (next) => {
  Object.assign(state, { username: 'misaka', range: false }, next)
  await nextTick()
}
