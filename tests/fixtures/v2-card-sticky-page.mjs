// v2 Cards for v2-card-sticky.test.mjs: one whose content is a short column
// (`position: sticky; top: 0`) beside a 1200px one (cookinator's
// ingredients beside the steps), and one whose child is absolutely placed
// past the card's top-right corner, to see what the card clips. A tall block
// after them lets the page scroll.
import { createApp, h } from 'vue'
import { createInatorTheme, inatorBrandCssVars } from '../../dist/index.js'
import { Card, CardContent, CardHeader, PageShell } from '../../dist/v2.js'

const theme = createInatorTheme({ primary: '#ff7a1a', primaryHover: '#ff9a4d', primaryPressed: '#e85d04' })

createApp({
  render: () => h('div', { style: { ...inatorBrandCssVars(theme), minHeight: '100vh', background: 'var(--color-surface-0)' } }, [
    h(PageShell, null, () => [
      h(Card, { id: 'recipe' }, () => [
        h(CardHeader, { title: 'Bread' }),
        h(CardContent, null, () => h('div', { style: 'display: flex; align-items: flex-start; gap: 16px' }, [
          h('div', { id: 'stuck', style: 'position: sticky; top: 0; width: 200px; height: 160px; background: var(--color-surface-2)' }, 'Ingredients'),
          h('div', { id: 'steps', style: 'flex: 1; height: 1200px' }, 'Steps'),
        ])),
      ]),
      h(Card, { id: 'clipping' }, () => h(CardContent, null, () => h('div', { style: 'position: relative; height: 80px' }, [
        h('div', { id: 'overhang', style: 'position: absolute; top: -60px; right: -60px; width: 120px; height: 120px; background: red' }),
      ]))),
      h('div', { style: 'height: 1600px' }),
    ]),
  ]),
}).mount('#app')

window.settle = () => new Promise(resolve => requestAnimationFrame(() => requestAnimationFrame(() => setTimeout(resolve, 100))))
