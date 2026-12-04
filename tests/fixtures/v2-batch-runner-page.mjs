// v2 BatchRunner in a running state with everything shown, for
// v2-batch-runner-layout-browser.test.mjs: a selection helper, Paste logins,
// configure, concurrency, Cancel, progress, the last result and helpers.
import { createApp, h } from 'vue'
import { BatchRunner, Button } from '../../dist/v2.js'

// A phone lays the page out at its own width, as an application's index.html asks.
document.head.append(Object.assign(document.createElement('meta'), { name: 'viewport', content: 'width=device-width, initial-scale=1' }))

const items = Array.from({ length: 5 }, (_, i) => ({ id: i + 1, login: `account.number.${i + 1}@outlook-example.test` }))
const results = [
  { account_id: 1, login: items[0].login, type: 'success' },
  { account_id: 2, login: items[1].login, type: 'fail', error: 'Steam Guard code was rejected by the server' },
]
// A second runner in a view that sets the card tokens (its own surface).
const tinted = '--ik-card-background: rgb(40, 20, 60); --ik-card-radius: 6px; --ik-card-border: rgb(200, 0, 0)'
createApp({
  render: () => h('div', { id: 'frame', style: 'padding: 12px; box-sizing: border-box' }, [
    h(BatchRunner, {
      items,
      selected: [1, 2, 3],
      selectionTotal: 1214,
      action: 'check',
      concurrency: 12,
      actions: [{ value: 'check', label: 'Check validity and refresh the session' }],
      showSelectByLogin: true,
      showConfigure: true,
      showLogAction: true,
      results,
      progress: { current: 2, total: 3, succeeded: 1, failed: 1 },
      lastResult: results[1],
    }, { 'selection-actions': () => h(Button, { size: 'small', variant: 'quiet' }, () => 'Select all') }),
    h('div', { id: 'tinted', style: tinted }, h(BatchRunner, { items, selected: [], action: null, actions: [] })),
  ]),
}).mount('#app')
