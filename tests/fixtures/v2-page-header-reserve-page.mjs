// A v2 PageHeader over a toolbar, for v2-page-header-reserve-browser.test.mjs:
// thinginator's Maintenance page, whose description is a spend on History and
// nothing on Upcoming. `window.show({ description, reserve, width })` renders
// it with those props in a frame of that width.
import { createApp, h, nextTick, reactive } from 'vue'
import { PageHeader } from '../../dist/v2.js'

const state = reactive({ description: '', reserve: false, width: 1232 })

createApp({
  render: () => h('div', { id: 'frame', style: { width: `${state.width}px`, padding: '24px' } }, [
    h(PageHeader, { title: 'Maintenance', description: state.description, reserveDescription: state.reserve }),
    h('div', { id: 'toolbar', style: { marginTop: '20px', height: '36px' } }, 'Search'),
  ]),
}).mount('#app')

window.show = async (next) => {
  Object.assign(state, { description: '', reserve: false, width: 1232 }, next)
  await nextTick()
}
