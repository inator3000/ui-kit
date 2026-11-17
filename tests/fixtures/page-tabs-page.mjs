// PageTabs with shared and own pages, reorderable, for
// page-tabs-browser.test.mjs. `window.state` holds the open tab, the tabs in
// their order and the reorders the application was told of.
import { createApp, h, reactive } from 'vue'
import { PageTabs } from '../../dist/v2.js'

const state = reactive({ open: 'home', tabs: [], reorders: [] })
window.state = state
window.reset = () => Object.assign(state, {
  open: 'home',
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

createApp({
  render: () => h('div', { style: 'padding:24px;width:900px;background:#111;color:#eee' }, h(PageTabs, {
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
  })),
}).mount('#app')
