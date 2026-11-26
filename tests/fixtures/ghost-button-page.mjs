// Ghost buttons beside quiet ones with the same words, on the page's canvas
// (--color-surface-0) the way a list's header and toolbar sit, for
// ghost-button-browser.test.mjs: pairs at the small, toolbar and medium
// sizes, a red ghost and a disabled one, a labelled ActionMenu trigger in
// each look with a chevron in `#icon` ("Custom search ▾", a saved search's
// menu), and a SelectionBar whose Select all picks 249.
import { createApp, h } from 'vue'
import { ActionMenu, Button, SelectionBar } from '../../dist/v2.js'

document.body.style.background = 'var(--color-surface-0)'

const chevron = () => h('svg', { viewBox: '0 0 16 16' }, h('path', { d: 'M4 6l4 4 4-4', fill: 'none', stroke: 'currentColor', 'stroke-width': 1.6 }))
const button = (id, variant, size, label, props = {}) => h(Button, { id, variant, size, ...props }, () => label)
const menu = (cls, variant) => h(ActionMenu, {
  class: cls,
  variant,
  size: 'small',
  align: 'start',
  label: 'Custom search',
  ariaLabel: 'Lists',
  options: [{ key: 'all', label: 'All things' }, { key: 'wanted', label: 'Wanted' }],
}, { icon: chevron })
const row = (...children) => h('div', { style: 'display: flex; gap: 12px; align-items: center; margin: 12px 0' }, children)

createApp({
  render: () => h('div', { style: 'max-width: 760px; margin: 16px auto; padding: 16px' }, [
    row(button('q-small', 'quiet', 'small', 'Custom search'), button('g-small', 'ghost', 'small', 'Custom search')),
    row(button('q-toolbar', 'quiet', 'toolbar', 'Select all 249'), button('g-toolbar', 'ghost', 'toolbar', 'Select all 249')),
    row(button('q-medium', 'quiet', 'medium', 'Export'), button('g-medium', 'ghost', 'medium', 'Export')),
    row(
      button('q-danger', 'quiet', 'small', 'Discard', { tone: 'danger' }),
      button('g-danger', 'ghost', 'small', 'Discard', { tone: 'danger' }),
      button('g-off', 'ghost', 'small', 'Rename', { disabled: true }),
    ),
    row(menu('menu-quiet', 'quiet'), menu('menu-ghost', 'ghost')),
    h(SelectionBar, { count: 3, allCount: 249, label: 'Selected things' }),
  ]),
}).mount('#app')
