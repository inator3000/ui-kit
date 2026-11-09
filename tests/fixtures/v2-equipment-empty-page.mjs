// EquipmentEmptyStates in boxes of three widths on one desktop viewport, for
// v2-equipment-empty-state.test.mjs: a side column (340px), a narrow page
// (520px) and a page (900px). The box, not the viewport, decides the layout.
import { createApp, h } from 'vue'
import { EquipmentEmptyState } from '../../dist/v2.js'

const kinds = ['DeLonghi ECAM (ESPHome)', 'KingSmith treadmill']

createApp({
  render: () => h('div', { style: { padding: '16px', display: 'grid', gap: '16px', justifyItems: 'start', background: 'var(--color-surface-0, #111)' } }, [
    h('div', { id: 'column', style: { width: '340px' } }, [h(EquipmentEmptyState, { kinds })]),
    h('div', { id: 'narrow', style: { width: '520px' } }, [h(EquipmentEmptyState, { kinds })]),
    h('div', { id: 'page', style: { width: '900px' } }, [h(EquipmentEmptyState, { kinds })]),
  ]),
}).mount('#app')
