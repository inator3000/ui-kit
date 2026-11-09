// EquipmentEmptyStates in boxes of three widths on one desktop viewport, for
// v2-equipment-empty-state.test.mjs: a side column (340px), a narrow page
// (520px) and a page (900px). The box, not the viewport, decides the layout.
// Then two parents that size a child to its content (a flex row, a flex
// column centring its items), 900px wide: the state takes the row anyway.
import { createApp, h } from 'vue'
import { EquipmentEmptyState } from '../../dist/v2.js'

const kinds = ['DeLonghi ECAM (ESPHome)', 'KingSmith treadmill']

createApp({
  render: () => h('div', { style: { padding: '16px', display: 'grid', gap: '16px', justifyItems: 'start', background: 'var(--color-surface-0, #111)' } }, [
    h('div', { id: 'column', style: { width: '340px' } }, [h(EquipmentEmptyState, { kinds })]),
    h('div', { id: 'narrow', style: { width: '520px' } }, [h(EquipmentEmptyState, { kinds })]),
    h('div', { id: 'page', style: { width: '900px' } }, [h(EquipmentEmptyState, { kinds })]),
    h('div', { id: 'row', style: { width: '900px', display: 'flex' } }, [h(EquipmentEmptyState, { kinds })]),
    h('div', { id: 'centred', style: { width: '900px', display: 'flex', flexDirection: 'column', alignItems: 'center' } }, [h(EquipmentEmptyState, { kinds })]),
  ]),
}).mount('#app')
