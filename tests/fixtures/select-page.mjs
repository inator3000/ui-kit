// A FormSelect and a bare NSelect named with v-focus-label, for
// select-announcement.test.mjs. `window.show(props)` re-renders both.
import { createApp, h, nextTick, reactive, withDirectives } from 'vue'
import { NSelect } from 'naive-ui'
import { FormSelect, vFocusLabel } from '../../dist/index.js'

const options = [{ label: 'US dollar', value: 'usd' }, { label: 'Euro', value: 'eur' }]
const state = reactive({ value: 'usd', props: {} })
const choose = (value) => { state.value = value }

createApp({
  render: () => h('div', { style: 'width: 320px; padding: 24px' }, [
    h('div', { id: 'kit' }, h(FormSelect, { options, value: state.value, ariaLabel: 'Currency', 'onUpdate:value': choose, ...state.props })),
    h('div', { id: 'naive' }, withDirectives(
      h(NSelect, { options, value: state.value, 'onUpdate:value': choose, ...state.props }),
      [[vFocusLabel, 'Currency']],
    )),
  ]),
}).mount('#app')

window.show = async (props) => {
  state.props = props
  state.value = 'usd'
  await nextTick()
}
