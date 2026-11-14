// The kit's glyphs where applications put them, each beside the same box
// holding an <svg> with no width or height of its own (as an Ionicons
// component is), for v2-icons-browser.test.mjs.
import { createApp, h } from 'vue'
import { Button, Icon, icons } from '../../dist/v2.js'

// An Ionicons-like stand-in: a 512 box, no width or height.
const reference = () => h('svg', { xmlns: 'http://www.w3.org/2000/svg', viewBox: '0 0 512 512' }, [
  h('path', { d: 'M256 112v288', fill: 'none', stroke: 'currentColor', 'stroke-width': 32 }),
])

const contexts = {
  block: glyph => h('div', { style: 'width: 100px' }, [glyph()]),
  flex: glyph => h('span', { style: 'display: inline-flex; width: 16px; height: 16px' }, [glyph()]),
  row: glyph => h('div', { style: 'display: flex; align-items: center; gap: 8px; height: 34px; font: 500 14px Inter' }, [glyph(), 'Places']),
  button: glyph => h(Button, null, { icon: glyph, default: () => 'Add thing' }),
  iconOnly: glyph => h(Button, { 'aria-label': 'Add', size: 'small', iconOnly: true }, { icon: glyph }),
}

createApp({
  render: () => h('div', { style: 'padding: 16px; font: 14px Inter' }, [
    ...Object.entries(contexts).flatMap(([name, place]) => [
      h('div', { id: `${name}-kit`, class: 'case' }, [place(() => h(icons.storage))]),
      h('div', { id: `${name}-reference`, class: 'case' }, [place(reference)]),
    ]),
    h('p', { id: 'inline', style: 'font-size: 14px' }, ['Edit ', h(Icon, { name: 'edit' })]),
    h('p', { id: 'sized' }, [h(Icon, { name: 'edit', size: 20 })]),
    h('p', { id: 'slotted' }, [h(Icon, null, () => reference())]),
    h('p', { id: 'labelled' }, [h(icons.close, { 'aria-label': 'Close' })]),
    h('p', { id: 'every' }, Object.keys(icons).map(name => h(Icon, { name, 'data-name': name }))),
  ]),
}).mount('#app')
