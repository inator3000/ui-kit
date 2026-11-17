// useReorder on a column of link rows, a grid of tiles and a column with a
// handle, for reorder-browser.test.mjs. `window.state` holds each list's
// order, the moves the application was told of and the links followed; a
// column in a box that scrolls sideways.
import { createApp, defineComponent, h, reactive, ref } from 'vue'
import { setLiftedDragImage, useReorder } from '../../dist/v2.js'

const names = n => Array.from({ length: n }, (_, i) => `Item ${i + 1}`)
const state = reactive({
  rows: names(5),
  tiles: names(6),
  handled: names(4),
  long: names(14),
  wide: names(4),
  // The handled list's handle on (an app turns it off on a narrow screen).
  handleOn: true,
  // The handled list can be picked up (an app turns it off while it saves).
  enabledOn: true,
  moves: [],
  followed: [],
})
window.state = state
window.reorderKit = { setLiftedDragImage }

function moveIn(list, from, to) {
  const [one] = list.splice(from, 1)
  list.splice(to, 0, one)
}

const List = defineComponent({
  props: { name: String, grid: Boolean, handle: Boolean },
  setup(props) {
    const container = ref(null)
    const reorder = useReorder({
      container,
      // Getters, read at each press: `state.enabledOn` and `state.handleOn` turn them off.
      get enabled() {
        return !props.handle || state.enabledOn
      },
      get handle() {
        return props.handle && state.handleOn ? '.ik-reorder-handle' : undefined
      },
      label: index => state[props.name][index],
      onMove(from, to) {
        state.moves.push([props.name, from, to])
        moveIn(state[props.name], from, to)
      },
    })
    window[`${props.name}Reorder`] = reorder
    return () => {
      return h('div', {
        ref: container,
        id: props.name,
        style: props.grid
          ? 'display:grid;grid-template-columns:repeat(3,120px);gap:12px;padding:8px;width:max-content'
          : 'display:flex;flex-direction:column;gap:4px;padding:8px;width:320px',
      }, state[props.name].map((name, index) => h('a', {
        key: name,
        href: `#${name.replace(' ', '-')}`,
        class: 'item',
        'data-name': name,
        ...reorder.item(index),
        style: props.grid
          ? 'display:grid;place-items:center;height:120px;background:#333;color:#eee;border-radius:12px'
          : 'display:flex;align-items:center;gap:8px;height:40px;padding:0 8px;background:#222;color:#eee',
        onClick: (event) => {
          event.preventDefault()
          state.followed.push(name)
        },
      }, [
        props.handle ? h('span', { class: 'ik-reorder-handle', style: 'width:24px;height:24px;background:#555' }) : null,
        h('img', { alt: '', width: 20, height: 20, src: 'data:image/gif;base64,R0lGODlhAQABAAAAACw=' }),
        h('span', name),
        h('button', { type: 'button', class: 'menu', onClick: (e) => { e.preventDefault(); e.stopPropagation() } }, '⋮'),
      ])))
    }
  },
})

const app = createApp({
  render: () => [h('div', { style: 'display:flex;gap:24px;align-items:flex-start;padding:64px 16px 16px;background:#111' }, [
    // In a card that clips what overflows it, as the kit's Card does.
    h('div', { id: 'card', style: 'overflow:clip;border-radius:12px' }, h(List, { name: 'rows' })),
    h(List, { name: 'tiles', grid: true }),
    h(List, { name: 'handled', handle: true }),
    // A list longer than its scroller: the drag scrolls it at the edge.
    h('div', { id: 'scroller', style: 'height:200px;overflow:auto' }, h(List, { name: 'long' })),
  ]),
  // Below them, a column in a box that scrolls sideways, as a DataTable's rows: the drag never scrolls it.
  h('div', { style: 'padding:0 16px 16px;background:#111' }, h('div', { id: 'sideways', style: 'width:200px;overflow-x:auto' }, h(List, { name: 'wide' })))],
})
app.mount('#app')
window.app = app
