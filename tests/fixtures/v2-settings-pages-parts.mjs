// The screens of v2-settings-groups-page.mjs: the application's own Devices
// page; the kit's pages join here as they come.
import { h } from 'vue'

export function pages(section) {
  if (section === 'devices') return h('p', { id: 'devices' }, 'The workspace’s devices.')
  return h('p', { id: `screen-${section}` }, section)
}
