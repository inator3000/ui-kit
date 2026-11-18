// Three lists one under another, one card in each (thinginator's dashboard
// in Customize: each card across the row is a list of its own), for
// v2-reorder-lists-browser.test.mjs. As the application does, a list closes
// the place of the card dragged out of it while another list takes the
// card (so the page grows by just the slot where it will land), and a list
// taking a card makes room for its slot. Each list lays out its card as a
// grid with a row gap, as two would be apart. `window.fixture` has the target,
// each target the drag went through, and the moves.
import { createApp, h, ref, watch } from 'vue'
import { useReorderLists } from '../../dist/v2.js'

const style = document.createElement('style')
style.textContent = `
  #board { display: grid; gap: 16px; padding: 16px; }
  .list { position: relative; display: grid; row-gap: 16px; }
  .card { display: flex; align-items: flex-start; gap: 8px; padding: 8px; box-sizing: border-box; background: #222; color: #eee; border-radius: 12px; }
  .handle { width: 32px; height: 32px; background: #555; cursor: grab; }
  .list:not(.ik-reorder-active):has(> .ik-reorder-source) { margin-top: -16px; }
  .list:not(.ik-reorder-active) > .ik-reorder-source { display: none; }
  .list.ik-reorder-active:not(:has(.ik-reorder-source)) { padding-bottom: calc(var(--ik-reorder-slot-height) + 16px); }
`
document.head.append(style)

const cards = ref([
  [{ name: 'Counts', height: 150 }],
  [{ name: 'Paid', height: 110 }],
  [{ name: 'Places', height: 100 }],
])
const containers = ref([])
const targets = ref([])
const moves = ref([])

createApp({
  setup() {
    const reorder = useReorderLists({
      containers: () => containers.value,
      handle: '.handle',
      onMove: (from, to) => { moves.value.push([from, to]) },
    })
    watch(reorder.target, (place) => { if (place) targets.value.push(place.list) })
    window.fixture = { target: reorder.target, targets, moves }
    return () => h('div', { id: 'board' }, cards.value.map((list, at) => h('div', {
      class: 'list',
      id: `list-${at}`,
      ref: (el) => { containers.value[at] = el },
    }, list.map((card, index) => h('div', {
      ...reorder.item(index),
      class: 'card',
      id: `card-${card.name}`,
      style: { height: `${card.height}px` },
    }, [h('span', { class: 'handle' }), card.name])))))
  },
}).mount('#app')
