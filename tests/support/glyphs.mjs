// Stand-ins for an application's own SVG icon components (what the fixtures
// drew with @vicons/ionicons5 before 3.0.0 dropped it): a 512-unit viewBox
// with stroked paths in the current colour, the shape such a component
// renders. The kit slots and `icon` props take any such component.
import { defineComponent, h } from 'vue'

function glyph(name, ...paths) {
  return defineComponent({
    name,
    render: () => h('svg', { xmlns: 'http://www.w3.org/2000/svg', viewBox: '0 0 512 512' }, paths.map(d => h('path', {
      fill: 'none', stroke: 'currentColor', 'stroke-linecap': 'round', 'stroke-linejoin': 'round', 'stroke-width': '32', d,
    }))),
  })
}

export const AddOutline = glyph('AddOutline', 'M256 112v288', 'M400 256H112')
export const CreateOutline = glyph('CreateOutline', 'M384 224v184a40 40 0 01-40 40H104a40 40 0 01-40-40V168a40 40 0 0140-40h167.48', 'M459.94 53.25L238 275.19 222 352l76.81-16L460.75 74.06')
export const DocumentTextOutline = glyph('DocumentTextOutline', 'M416 221.25V416a48 48 0 01-48 48H144a48 48 0 01-48-48V96a48 48 0 0148-48h98.75a32 32 0 0122.62 9.37l141.26 141.26a32 32 0 019.37 22.62z', 'M176 288h160', 'M176 368h160')
