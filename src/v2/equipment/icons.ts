// The Equipment components' glyphs, drawn inline (v2 depends on nothing but
// Vue): 24px outline strokes in the current colour. An application puts its
// own in the components' `icon` slot.
import { h, type FunctionalComponent } from 'vue'

function glyph(name: string, paths: string[]): FunctionalComponent {
  const component: FunctionalComponent = () => h('svg', {
    viewBox: '0 0 24 24',
    fill: 'none',
    stroke: 'currentColor',
    'stroke-width': 1.8,
    'stroke-linecap': 'round',
    'stroke-linejoin': 'round',
    'aria-hidden': 'true',
  }, paths.map(d => h('path', { d })))
  component.displayName = name
  return component
}

export const EquipmentDeviceGlyph = glyph('EquipmentDeviceGlyph', [
  'M7 4h10a3 3 0 0 1 3 3v10a3 3 0 0 1-3 3H7a3 3 0 0 1-3-3V7a3 3 0 0 1 3-3z',
  'M9 9h6v6H9z',
  'M9 1.5V4M15 1.5V4M9 20v2.5M15 20v2.5M1.5 9H4M1.5 15H4M20 9h2.5M20 15h2.5',
])

export const EquipmentCupGlyph = glyph('EquipmentCupGlyph', [
  'M4 9h12v5a6 6 0 0 1-6 6h0a6 6 0 0 1-6-6V9z',
  'M16 10.5h1.5a2.5 2.5 0 0 1 0 5H16',
  'M8 3.5c0 1.2 1 1.6 1 2.8M12 3.5c0 1.2 1 1.6 1 2.8',
])

export const EquipmentPlusGlyph = glyph('EquipmentPlusGlyph', ['M12 5v14M5 12h14'])
export const EquipmentPulseGlyph = glyph('EquipmentPulseGlyph', ['M3 12h4l2.5-6 5 12 2.5-6h4'])
export const EquipmentRefreshGlyph = glyph('EquipmentRefreshGlyph', [
  'M20 11a8 8 0 0 0-14.3-4.9L4 8',
  'M4 4v4h4',
  'M4 13a8 8 0 0 0 14.3 4.9L20 16',
  'M20 20v-4h-4',
])
export const EquipmentSettingsGlyph = glyph('EquipmentSettingsGlyph', [
  'M12 15.2a3.2 3.2 0 1 0 0-6.4 3.2 3.2 0 0 0 0 6.4z',
  'M19.4 13.5a7.7 7.7 0 0 0 0-3l2-1.6-2-3.4-2.4 1a7.6 7.6 0 0 0-2.6-1.5L14 2.5h-4l-.4 2.5A7.6 7.6 0 0 0 7 6.5l-2.4-1-2 3.4 2 1.6a7.7 7.7 0 0 0 0 3l-2 1.6 2 3.4 2.4-1a7.6 7.6 0 0 0 2.6 1.5l.4 2.5h4l.4-2.5a7.6 7.6 0 0 0 2.6-1.5l2.4 1 2-3.4-2-1.6z',
])
export const EquipmentTrashGlyph = glyph('EquipmentTrashGlyph', [
  'M4 7h16M10 11v6M14 11v6',
  'M6 7l1 13h10l1-13',
  'M9 7V4h6v3',
])

/** The glyph for a provider's `kind`: a cup for a coffee machine, a chip for anything else. */
export function equipmentGlyph(kind: string | null | undefined): FunctionalComponent {
  return kind && /coffee|espresso/i.test(kind) ? EquipmentCupGlyph : EquipmentDeviceGlyph
}
