// useReorderLists on two columns side by side (a dashboard's main and side
// columns, `#main` and `#side`), an empty list (`#empty`) and a list that
// takes nothing from the others (`#own`), for reorder-lists-browser.test.mjs.
// Two grids of tiles (`#gridA`, `#gridB`, three to a row) trade tiles too.
// `window.state` holds each list's names and the moves the application was
// told of; `window.stacked(true)` puts the columns one under the other, as a
// phone does.
import { createApp, defineComponent, h, reactive, ref } from 'vue'
import { useReorderLists } from '../../dist/v2.js'

const NAMES = ['main', 'side', 'empty', 'own', 'gridA', 'gridB']
const state = reactive({ main: [], side: [], empty: [], own: [], gridA: [], gridB: [], moves: [], stacked: false })
window.state = state
window.reset = () => Object.assign(state, {
  main: ['Main 1', 'Main 2', 'Main 3', 'Main 4'],
  side: ['Side 1', 'Side 2', 'Side 3'],
  empty: [],
  own: ['Own 1', 'Own 2'],
  gridA: ['A 1', 'A 2', 'A 3'],
  gridB: ['B 1', 'B 2'],
  moves: [],
})
window.reset()
window.stacked = (on) => { state.stacked = on }

const App = defineComponent({
  setup() {
    const containers = NAMES.map(() => ref(null))
    const reorder = useReorderLists({
      containers: () => containers.map(container => container.value),
      // `own` neither gives nor takes.
      accepts: (from, list) => NAMES[from.list] !== 'own' && NAMES[list] !== 'own',
      label: place => state[NAMES[place.list]][place.index],
      listLabel: list => NAMES[list][0].toUpperCase() + NAMES[list].slice(1),
      onMove(from, to) {
        state.moves.push([NAMES[from.list], from.index, NAMES[to.list], to.index])
        const [one] = state[NAMES[from.list]].splice(from.index, 1)
        state[NAMES[to.list]].splice(to.index, 0, one)
      },
    })
    window.listsReorder = reorder
    const list = (name, index, width) => h('div', {
      ref: containers[index],
      id: name,
      style: `display:flex;flex-direction:column;gap:12px;padding:8px;min-height:60px;width:${width}px;background:#181818`,
    }, state[name].map((item, at) => h('div', {
      key: item,
      class: 'card',
      'data-name': item,
      ...reorder.item(at),
      style: `height:${item.startsWith('Main') ? 80 : 50}px;background:#2a2a2a;color:#eee;display:flex;align-items:center;padding:0 8px`,
    }, item)))
    const grid = (name, index) => h('div', {
      ref: containers[index],
      id: name,
      style: 'display:grid;grid-template-columns:repeat(3,100px);gap:10px;padding:8px;width:max-content;background:#181818',
    }, state[name].map((item, at) => h('div', {
      key: item,
      class: 'card',
      'data-name': item,
      ...reorder.item(at),
      style: 'height:60px;background:#2a2a2a;color:#eee;display:grid;place-items:center',
    }, item)))
    return () => h('div', { style: 'padding:24px;background:#111' }, [
      h('div', {
        id: 'columns',
        style: state.stacked
          ? 'display:flex;flex-direction:column;gap:16px;width:360px'
          : 'display:flex;gap:16px;align-items:flex-start',
      }, [list('main', 0, state.stacked ? 360 : 480), list('side', 1, state.stacked ? 360 : 260)]),
      h('div', { style: 'display:flex;gap:16px;margin-top:24px' }, [list('empty', 2, 200), list('own', 3, 200)]),
      h('div', { style: 'display:flex;gap:16px;margin-top:24px' }, [grid('gridA', 4), grid('gridB', 5)]),
    ])
  },
})

createApp(App).mount('#app')
