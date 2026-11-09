// The v2 metric trio for v2-metrics-layout.test.mjs: a PageShell holding a
// MetricGrid of MetricCards and a Card of RankedBarRows. `window.show(state)`
// sets `count` (how many cards), `columns` (the grid's cap), `min` (its
// columns' floor), `compact`, `valueSize` and `link` (the cards are links)
// for the grid, and the rows are fixed: 60 of 120, 120 of 120 with a mark
// before the name, 30 of 120 as a link.
import { createApp, h, nextTick, reactive } from 'vue'
import { createMemoryHistory, createRouter } from 'vue-router'
import { createInatorTheme, inatorBrandCssVars } from '../../dist/index.js'
import { Card, CardContent, CardHeader, MetricCard, MetricGrid, PageHeader, PageShell, RankedBarRow } from '../../dist/v2.js'

const theme = createInatorTheme({ primary: '#ff7a1a', primaryHover: '#ff9a4d', primaryPressed: '#e85d04' })
const router = createRouter({ history: createMemoryHistory(), routes: [{ path: '/:any(.*)*', component: { render: () => null } }] })
const glyph = () => h('svg', { viewBox: '0 0 16 16', fill: 'currentColor' }, [h('circle', { cx: 8, cy: 8, r: 7 })])

const defaults = {
  count: 4,
  columns: undefined,
  min: undefined,
  compact: false,
  valueSize: 'small',
  link: false,
}
const state = reactive({ ...defaults })

const labels = ['Things', 'Places', 'Wanted', 'Gone', 'Classes', 'Sources']

function cards() {
  return labels.slice(0, state.count).map((label, index) => h(MetricCard, {
    id: `card-${index + 1}`,
    label,
    value: (index + 1) * 1234,
    tone: index === 2 ? 'brand' : 'neutral',
    compact: state.compact,
    valueSize: state.valueSize,
    to: state.link ? `/${label.toLowerCase()}` : undefined,
  }, { meta: () => `${index + 1} this week` }))
}

createApp({
  render: () => h('div', { id: 'frame', style: { ...inatorBrandCssVars(theme), minHeight: '100vh', background: 'var(--color-surface-0)' } }, [
    h(PageShell, { id: 'page' }, () => [
      h(PageHeader, { id: 'header', title: 'Dashboard' }),
      h(MetricGrid, { id: 'grid', columns: state.columns, min: state.min }, () => cards()),
      h(Card, { id: 'card' }, () => [
        h(CardHeader, { title: 'Classes' }),
        h(CardContent, { id: 'content' }, () => [
          h(RankedBarRow, { id: 'bar-1', label: 'Camera', value: 60, max: 120 }),
          h(RankedBarRow, { id: 'bar-2', label: 'Lens', value: 120, max: 120, tone: 'success' }, { leading: glyph }),
          h(RankedBarRow, { id: 'bar-3', label: 'Tripod', value: 30, max: 120, to: '/classes/tripod' }),
        ]),
      ]),
    ]),
  ]),
}).use(router).mount('#app')

const frames = () => new Promise(resolve => requestAnimationFrame(() => requestAnimationFrame(resolve)))
window.show = async (next) => {
  Object.assign(state, defaults, next)
  await nextTick()
  await frames()
}
