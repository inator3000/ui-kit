// Every v2 Button look and tone, a round one and a round ActionMenu, for
// v2-button-press-browser.test.mjs: what a press shows on each.
import { createApp, h } from 'vue'
import { ActionMenu, Button } from '../../dist/v2.js'

const looks = ['primary', 'soft', 'quiet']
const tones = ['neutral', 'danger']

createApp({
  render: () => h('div', { style: 'display: flex; flex-wrap: wrap; gap: 12px; padding: 24px; background: #1c1c1f' }, [
    ...looks.flatMap(variant => tones.map(tone => h(Button, { id: `${variant}-${tone}`, variant, tone }, () => 'Press'))),
    h(Button, { id: 'round', shape: 'round', iconOnly: true, variant: 'quiet', ariaLabel: 'More' }, { icon: () => h('svg', { viewBox: '0 0 16 16' }) }),
    h(Button, { id: 'round-large', shape: 'round', size: 'large' }, () => 'Large'),
    h(Button, { id: 'round-toolbar', shape: 'round', size: 'toolbar', iconOnly: true, ariaLabel: 'Sort' }, { icon: () => h('svg', { viewBox: '0 0 16 16' }) }),
    h(ActionMenu, { id: 'menu', shape: 'round', variant: 'quiet', options: [{ key: 'a', label: 'A' }] }),
  ]),
}).mount('#app')
