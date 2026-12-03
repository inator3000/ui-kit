// A device page's header, for v2-page-header-corner-browser.test.mjs:
// an eyebrow, the device's name, a status line in #meta, and Connect (or
// Disconnect) with a ⋮ in #actions, as deviceinator draws it on a phone.
// `window.show({ width, title, placement, connected, lone })` renders it in
// a frame of that width; `lone` leaves only a PageAction in the actions.
import { createApp, h, nextTick, reactive } from 'vue'
import { ActionMenu, Button, PageAction, PageHeader } from '../../dist/v2.js'

const defaults = { width: 412, title: 'Chameleon Ultra', placement: 'corner', connected: false, lone: false, eyebrow: 'Chameleon Ultra' }
const state = reactive({ ...defaults })
const options = [{ key: 'read', label: 'Read card' }, { key: 'settings', label: 'Settings' }]
const glyph = () => h('svg', { viewBox: '0 0 16 16', fill: 'currentColor' }, [h('circle', { cx: 8, cy: 8, r: 7 })])

createApp({
  render: () => h('div', { id: 'frame', style: { width: `${state.width}px`, padding: '0 16px', boxSizing: 'border-box' } }, [
    h(PageHeader, { title: state.title, eyebrow: state.eyebrow, actionsPlacement: state.placement }, {
      meta: () => h('span', { id: 'status' }, state.connected ? '● connected · 87 %' : '○ disconnected'),
      actions: () => state.lone
        ? [h(PageAction, { label: 'Add device' }, { icon: glyph })]
        : [
            h(Button, { size: 'small', variant: state.connected ? 'soft' : 'primary' }, () => (state.connected ? 'Disconnect' : 'Connect')),
            h(ActionMenu, { options, ariaLabel: 'More' }),
          ],
    }),
    h('div', { id: 'after', style: { height: '20px' } }),
  ]),
}).mount('#app')

window.show = async (next) => {
  Object.assign(state, defaults, next)
  await nextTick()
}
