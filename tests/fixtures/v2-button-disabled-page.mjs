// Disabled v2 Buttons for v2-button-disabled-browser.test.mjs: a primary,
// a danger primary, and an enabled danger primary to tell them from.
import { createApp, h } from 'vue'
import { Button } from '../../dist/v2.js'

createApp({
  render: () => h('div', { style: 'display: flex; gap: 12px; padding: 24px; background: #1c1c1f' }, [
    h(Button, { id: 'primary', variant: 'primary', disabled: true }, () => 'Save'),
    h(Button, { id: 'danger', variant: 'primary', tone: 'danger', disabled: true }, () => 'Revoke 0'),
    h(Button, { id: 'live', variant: 'primary', tone: 'danger' }, () => 'Revoke 2'),
  ]),
}).mount('#app')
