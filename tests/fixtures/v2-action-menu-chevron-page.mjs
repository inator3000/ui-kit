// v2 ActionMenus with `chevron` for v2-action-menu-chevron-browser.test.mjs:
// cheatinator's live radar pickers, a short label in a wide row and a long
// one in a 180px row (cut), one with an `#icon` before its words, and a
// plain labelled menu (⋮ before the words) to compare.
import { createApp, h } from 'vue'
import { ActionMenu } from '../../dist/v2.js'

const options = [{ key: 'a', label: 'Session 12' }, { key: 'b', label: 'Session 13' }]
const dot = () => h('svg', { viewBox: '0 0 16 16' }, h('circle', { cx: 8, cy: 8, r: 4, fill: 'currentColor' }))
createApp({
  render: () => h('div', { style: 'padding: 16px; display: grid; gap: 12px; justify-items: start' }, [
    h('div', { id: 'wide', style: 'display: flex; width: 600px' }, h(ActionMenu, { options, label: 'Session 12', chevron: true, size: 'small', ariaLabel: 'Choose an active session' })),
    h('div', { id: 'narrow', style: 'display: flex; width: 180px' }, h(ActionMenu, { options, label: 'Tracker · Misaka the very long player name', chevron: true, size: 'large', ariaLabel: 'Tracker' })),
    h('div', { id: 'icon', style: 'display: flex; width: 600px' }, h(ActionMenu, { options, label: 'Pinned', chevron: true }, { icon: dot })),
    h('div', { id: 'plain', style: 'display: flex; width: 600px' }, h(ActionMenu, { options, label: 'More' })),
  ]),
}).mount('#app')
