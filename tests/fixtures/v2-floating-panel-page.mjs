// A live surface (a map) with a button on it and three v2 FloatingPanels
// over it, for v2-floating-panel-browser.test.mjs. `window.state`: which
// are open (`a`, `b`, `c`), B's position and size as the page holds them,
// C's `lightDismiss`, A's and B's phone mode, the presses on the surface.
// D is a `lightDismiss` panel toggled by a button that a click does not
// focus (as Safari and Firefox on macOS leave a clicked button), named to it
// as its `trigger` (`dClickFocus`: what had the focus as its button was
// clicked). E's trigger is its button itself, which no click focuses.
import { createApp, h, reactive, ref } from 'vue'
import { Button, ComboBox, FloatingPanel, installInputModality } from '../../dist/v2.js'

// The input modality as the frames keep it: rings off after a pointer.
installInputModality()

const state = reactive({
  a: false, b: false, c: false, d: false, e: false, dClickFocus: null,
  bPosition: null, bSize: null,
  phone: 'sheet', presses: 0, pick: null,
})
window.state = state
const surface = ref(null)
const triggerD = ref(null)
const triggerE = ref(null)

createApp({
  render: () => h('div', { style: 'padding: 20px' }, [
    h('button', { id: 'open-a', type: 'button', onClick: () => { state.a = !state.a } }, 'Place'),
    h('button', { id: 'open-b', type: 'button', onClick: () => { state.b = true } }, 'Tree view'),
    h('button', { id: 'open-c', type: 'button', onClick: () => { state.c = true } }, 'Filters'),
    // A press here never moves the focus: the click alone toggles D.
    h('span', { id: 'trigger-d', ref: triggerD, style: 'display: inline-block; padding: 8px' }, [
      h('button', { id: 'open-d', type: 'button', onMousedown: event => event.preventDefault(), onClick: () => { state.dClickFocus = document.activeElement?.id ?? null; state.d = !state.d } }, 'Items'),
      // A second button in the same trigger (an "options" chevron): taking the focus, it is the one given it back.
      h('button', { id: 'more-d', type: 'button', onClick: () => { state.d = !state.d } }, 'More'),
    ]),
    h('button', { id: 'open-e', ref: triggerE, type: 'button', onMousedown: event => event.preventDefault(), onClick: () => { state.e = !state.e } }, 'Players'),
    h('div', { id: 'surface', ref: surface, style: 'position: relative; margin-top: 16px; width: 900px; height: 560px; background: #222' }, [
      h('button', { id: 'behind', type: 'button', style: 'position: absolute; left: 20px; top: 20px', onClick: () => { state.presses += 1 } }, 'On the map'),
    ]),
    h(FloatingPanel, {
      id: 'panel-a', title: 'Lviv', subtitle: 'A city', width: 380, surface: surface.value, remember: 'test-place',
      phone: state.phone, show: state.a, 'onUpdate:show': v => { state.a = v },
    }, {
      default: () => h('p', 'The selected place'),
      footer: () => h(Button, { variant: 'primary' }, { default: () => 'Open place' }),
    }),
    h(FloatingPanel, {
      id: 'panel-b', title: 'Tree view', width: 520, surface: surface.value, resizable: true, minWidth: 300, minHeight: 200, maxWidth: 700,
      phone: state.phone, show: state.b, 'onUpdate:show': v => { state.b = v },
      position: state.bPosition, 'onUpdate:position': v => { state.bPosition = v },
      size: state.bSize, 'onUpdate:size': v => { state.bSize = v },
    }, {
      actions: () => h(Button, { id: 'follow', size: 'small', variant: 'ghost' }, { default: () => 'Follow' }),
      default: () => h(ComboBox, { 'aria-label': 'Generations', modelValue: state.pick, 'onUpdate:modelValue': v => { state.pick = v }, options: [{ value: 2, label: 'Two' }, { value: 3, label: 'Three' }] }),
    }),
    h(FloatingPanel, {
      id: 'panel-c', title: 'Filters', width: 300, lightDismiss: true,
      show: state.c, 'onUpdate:show': v => { state.c = v },
    }, {
      // A trigger whose open list leaves the Escape to whoever listens
      // (it stops nothing): the panel must not take that Escape.
      default: () => [h('p', 'Filters'), h('button', { id: 'c-menu', type: 'button', 'aria-expanded': 'true' }, 'Sort')],
    }),
    h(FloatingPanel, {
      id: 'panel-d', title: 'Items', width: 300, lightDismiss: true, trigger: triggerD.value,
      show: state.d, 'onUpdate:show': v => { state.d = v },
    }, {
      default: () => h('p', 'Item filters'),
    }),
    h(FloatingPanel, {
      id: 'panel-e', title: 'Players', width: 300, lightDismiss: true, trigger: triggerE.value,
      show: state.e, 'onUpdate:show': v => { state.e = v },
    }, {
      default: () => h('p', 'Players'),
    }),
  ]),
}).mount('#app')
