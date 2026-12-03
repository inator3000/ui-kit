// A device page's header, for v2-page-header-corner-browser.test.mjs:
// an eyebrow, the device's name, a status line in #meta, and Connect (or
// Disconnect) with a ⋮ in #actions, as deviceinator draws it on a phone.
// `window.show({ width, title, placement, connected, lone, own })` renders
// it in a frame of that width; `lone` leaves only a PageAction in the
// actions; `own` draws the connect button as a component that keeps its
// state to itself, as an application's does, and `window.toggleOwn()` flips
// it without the header rendering again. `window.errors` collects the
// page's error events (a ResizeObserver loop is one).
import { createApp, defineComponent, h, nextTick, reactive, ref } from 'vue'
import { ActionMenu, Button, PageAction, PageHeader } from '../../dist/v2.js'

const defaults = { width: 412, title: 'Chameleon Ultra', placement: 'corner', connected: false, lone: false, own: false, eyebrow: 'Chameleon Ultra' }
const state = reactive({ ...defaults })
const options = [{ key: 'read', label: 'Read card' }, { key: 'settings', label: 'Settings' }]
const glyph = () => h('svg', { viewBox: '0 0 16 16', fill: 'currentColor' }, [h('circle', { cx: 8, cy: 8, r: 7 })])

window.errors = []
window.addEventListener('error', event => window.errors.push(event.message))

const own = ref(false)
window.toggleOwn = async () => {
  own.value = !own.value
  await nextTick()
}
// The application's own Connect: its label is its own state, not the page's.
const OwnConnect = defineComponent({
  setup: () => () => h(Button, { size: 'small', variant: own.value ? 'soft' : 'primary' }, () => (own.value ? 'Disconnect' : 'Connect')),
})

createApp({
  render: () => h('div', { id: 'frame', style: { width: `${state.width}px`, padding: '0 16px', boxSizing: 'border-box' } }, [
    h(PageHeader, { title: state.title, eyebrow: state.eyebrow, actionsPlacement: state.placement }, {
      meta: () => h('span', { id: 'status' }, state.connected ? '● connected · 87 %' : '○ disconnected'),
      actions: () => state.lone
        ? [h(PageAction, { label: 'Add device' }, { icon: glyph })]
        : [
            state.own
              ? h(OwnConnect)
              : h(Button, { size: 'small', variant: state.connected ? 'soft' : 'primary' }, () => (state.connected ? 'Disconnect' : 'Connect')),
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
