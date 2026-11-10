// A history grouped by day for v2-date-group-header.test.mjs: one v2 Card
// holding, per day, a DateGroupHeader (the title, the count; Today's with an
// action) and the day's CardRows; `fixture.sticky` makes the headers sticky,
// `fixture.withHeader` puts a CardHeader above the first day. A tall block
// after the card lets the page scroll.
import { createApp, h, reactive } from 'vue'
import { createInatorTheme, inatorBrandCssVars } from '../../dist/index.js'
import { Button, Card, CardHeader, CardRows, DateGroupHeader, PageShell, Row } from '../../dist/v2.js'

const theme = createInatorTheme({ primary: '#ff7a1a', primaryHover: '#ff9a4d', primaryPressed: '#e85d04' })

const fixture = reactive({ sticky: false, withHeader: false })
window.fixture = fixture

const days = [
  { key: 'today', title: 'Today', items: ['Flat white', 'Espresso', 'Cortado'] },
  { key: 'mon', title: 'Mon, 9 Nov', items: ['Lungo', 'Americano', 'Latte', 'Mocha', 'Ristretto', 'Macchiato'] },
  { key: 'sun', title: 'Sun, 8 Nov', items: ['Doppio'] },
]

createApp({
  render: () => h('div', { style: { ...inatorBrandCssVars(theme), minHeight: '100vh', background: 'var(--color-surface-0)' } }, [
    h(PageShell, null, () => [
      h(Card, { id: 'history' }, () => [
        fixture.withHeader ? h(CardHeader, { id: 'card-header', title: 'History' }) : null,
        ...days.flatMap(day => [
          h(DateGroupHeader, { id: `day-${day.key}`, title: day.title, count: day.items.length, sticky: fixture.sticky }, day.key === 'today' ? { actions: () => h(Button, { id: 'clear-today', size: 'small' }, () => 'Clear') } : undefined),
          h(CardRows, { id: `rows-${day.key}` }, () => day.items.map((name, index) => h(Row, { key: name, class: 'row', 'data-day': day.key, 'data-index': index }, () => name))),
        ]),
      ]),
      h('div', { style: 'height: 1600px' }),
    ]),
  ]),
}).mount('#app')

window.settle = () => new Promise(resolve => requestAnimationFrame(() => requestAnimationFrame(() => setTimeout(resolve, 100))))
