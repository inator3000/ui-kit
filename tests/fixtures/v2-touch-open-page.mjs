// A page taller than a phone's screen, for v2-touch-open-browser.test.mjs:
// a multiple ComboBox with one chip ("Server") in a Field, as thinginator's
// Add thing has its Classes, and a v2 InfoTip (a popover placed by
// useAnchoredPopover) under it, in a pane that scrolls (as a Modal's body
// or the scaffold's pane does), with room above and below to scroll.
import { createApp, h, ref } from 'vue'
import { ComboBox, Field, InfoTip } from '../../dist/v2.js'

// A phone's layout viewport (without it a mobile page is laid out 980px wide).
const viewport = document.createElement('meta')
viewport.name = 'viewport'
viewport.content = 'width=device-width, initial-scale=1'
document.head.append(viewport)

const options = [
  { value: 1, label: 'Server' }, { value: 2, label: 'Phone' }, { value: 3, label: 'Display' },
  { value: 4, label: 'Printer' }, { value: 5, label: 'Router' },
]

createApp({
  setup() {
    const classes = ref([1])
    window.fixture = { classes }
    return () => h('div', { id: 'pane', style: { height: '100vh', overflowY: 'auto', padding: '16px', boxSizing: 'border-box', background: 'var(--color-surface-0)', color: 'var(--color-text)' } }, [
      h('div', { id: 'above', style: { height: '220px' } }, 'Above'),
      h(Field, { id: 'f-classes', label: 'Classes' }, () => h(ComboBox, { id: 'classes', modelValue: classes.value, 'onUpdate:modelValue': v => { classes.value = v }, options, multiple: true })),
      h('div', { style: { height: '40px' } }),
      h(InfoTip, { id: 'tip' }, { trigger: () => 'What is a class?', default: () => h('p', { class: 'tip-text' }, 'A kind of thing.') }),
      h('div', { id: 'below', style: { height: '1600px' } }, 'Below'),
    ])
  },
}).mount('#app')
