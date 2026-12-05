// v2 ScrollRow for v2-scroll-row-browser.test.mjs: a Thing's chips in a
// frame (#frame) of a phone's column, the fourth and the last links (focusable).
// `window.show({ width, chips })` renders `chips` labels at that width.
import { createApp, h, nextTick, reactive, ref } from 'vue'
import { installInputModality, ScrollRow, ToneChip } from '../../dist/v2.js'

installInputModality()

const state = reactive({
  width: 358,
  chips: ['000-451', 'Owned', 'Home server', 'In list Network gear', 'Fills Disk of its NAS', '€84.89 inside'],
})
// `window.reveal(selector)`: the row's `reveal` on that element.
const rowRef = ref(null)
window.reveal = async (selector) => {
  rowRef.value.reveal(document.querySelector(selector))
  await nextTick()
}
window.show = async (next) => {
  Object.assign(state, next)
  await nextTick()
}
const chip = (label, index) => {
  const tone = h(ToneChip, { compact: true }, () => label)
  return index === 3 || index === state.chips.length - 1
    ? h('a', { href: `#c${index}`, class: 'chip-link', 'data-index': index }, [tone])
    : h('span', { class: 'chip-item', 'data-index': index }, [tone])
}
createApp({
  render: () => h('main', { style: 'padding: 16px' }, [
    h('div', { id: 'frame', style: { width: `${state.width}px` } }, [
      // A crumb above the row whose tap area reaches 7px down into the gap.
      h('a', { id: 'crumb', href: '#crumb', style: 'position: relative; display: inline-block; margin-bottom: 6px' }, [
        'Home',
        h('span', { style: 'position: absolute; inset: -7px -2px' }),
      ]),
      h(ScrollRow, { id: 'row', ref: rowRef, label: 'About it' }, () => state.chips.map(chip)),
      h('p', { id: 'after', style: 'margin: 0' }, 'Next line'),
    ]),
  ]),
}).mount('#app')
