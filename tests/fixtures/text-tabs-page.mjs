// TextTabs for text-tabs-browser.test.mjs: a card's Scheduled / History
// (counts, `hideZero`) over the panel they show, and a three-tab set with a
// disabled tab and no counts. `window.state` holds the open tabs and the
// counts; `window.set(next)` changes them.
import { createApp, h, reactive } from 'vue'
import { TextTabs } from '../../dist/v2.js'

const state = reactive({ card: 'scheduled', kind: 'a', scheduled: 0, history: 2, hideZero: true })
window.state = state
window.set = next => Object.assign(state, next)
const app = document.createElement('div')
app.style.cssText = 'display: grid; gap: 24px; max-width: 340px; padding: 24px'
document.body.append(app)
createApp({
  render: () => [
    h('section', { id: 'card' }, [
      h(TextTabs, {
        ariaLabel: 'Maintenance',
        panelId: 'card-panel',
        hideZero: state.hideZero,
        modelValue: state.card,
        'onUpdate:modelValue': (value) => { state.card = value },
        tabs: [
          { value: 'scheduled', label: 'Scheduled', count: state.scheduled },
          { value: 'history', label: 'History', count: state.history },
        ],
      }),
      h('div', { id: 'card-panel', role: 'tabpanel' }, state.card),
    ]),
    h('section', { id: 'kinds' }, [
      h(TextTabs, {
        ariaLabel: 'Kind',
        modelValue: state.kind,
        'onUpdate:modelValue': (value) => { state.kind = value },
        tabs: [
          { value: 'a', label: 'Alpha' },
          { value: 'b', label: 'Beta', disabled: true },
          { value: 'c', label: 'Gamma' },
        ],
      }),
    ]),
  ],
}).mount(app)
