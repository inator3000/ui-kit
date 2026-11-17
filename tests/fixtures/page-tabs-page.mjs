// PageTabs with shared and own pages, reorderable, for
// page-tabs-browser.test.mjs. `window.state` holds the open tab, the tabs in
// their order and the reorders the application was told of.
import { createApp, h, reactive } from 'vue'
import { Button, PageTabs } from '../../dist/v2.js'

const state = reactive({ open: 'home', tabs: [], reorders: [], width: 900, tools: false })
window.state = state
window.reset = () => Object.assign(state, {
  open: 'home',
  width: 900,
  tools: false,
  reorders: [],
  tabs: [
    { id: 'home', label: 'Home', group: 'shared' },
    { id: 'garage', label: 'Garage', group: 'shared' },
    { id: 'office', label: 'Office', group: 'shared' },
    { id: 'mine', label: 'Mine', group: 'own', icon: 'user' },
    { id: 'wish', label: 'Wishes', group: 'own', icon: 'user' },
  ],
})
window.reset()
// Twelve shared tabs in a row narrower than they are: the strip scrolls sideways.
window.crowd = () => Object.assign(state, {
  open: 'p1',
  reorders: [],
  width: 360,
  tabs: Array.from({ length: 12 }, (_, at) => ({ id: `p${at + 1}`, label: `Page ${at + 1}`, group: 'shared' })),
})

// Six pages with very long names, the last one open, Add page and ⋮ after them.
const LONG = 'superlongpagename'.repeat(4)
window.long = (open = 'l6') => Object.assign(state, {
  open,
  reorders: [],
  width: 900,
  tools: true,
  tabs: Array.from({ length: 6 }, (_, at) => ({ id: `l${at + 1}`, label: `${LONG} ${at + 1}`, group: at < 4 ? 'shared' : 'own' })),
})

createApp({
  render: () => h('div', { id: 'frame', style: `padding:24px;width:${state.width}px;background:#111;color:#eee` }, h(PageTabs, {
    tabs: state.tabs,
    modelValue: state.open,
    reorderable: true,
    'onUpdate:modelValue': (id) => { state.open = id },
    onReorder: (group, ids) => {
      state.reorders.push([group, ids])
      const others = state.tabs.filter(tab => tab.group !== group)
      const moved = ids.map(id => state.tabs.find(tab => tab.id === id))
      state.tabs = group === 'shared' ? [...moved, ...others] : [...others, ...moved]
    },
  }, state.tools ? {
    tools: () => [
      h(Button, { id: 'add-page', variant: 'quiet', iconOnly: true, 'aria-label': 'Add page' }, { icon: () => '+' }),
      h(Button, { id: 'page-actions', variant: 'quiet', iconOnly: true, 'aria-label': 'Page actions' }, { icon: () => '⋮' }),
    ],
  } : {})),
}).mount('#app')
