// A v2 page frame for v2-page-frame-layout.test.mjs: a PageShell holding a
// PageHeader (or a DashboardHeader) and a card. `window.show(state)` sets
// what the header has: `eyebrow`, `title`, `description`, `meta` (two
// chips), `actions` ('none' | 'icons' two icon buttons | 'wide' two text
// buttons | 'toggle' a 145px view toggle and a ⋮, thinginator's Things on a
// phone, 185px together), `pageAction` (a PageAction, with an icon unless `icon: false`;
// `icon: 'wrapped'` is an app's: a plus in an `Icon`, as thinginator's Add thing),
// `dashboard` with `username`, `tall` (a 2000px block under the card, so
// the page scrolls), and `words`: the title's words rendered by a child
// component of their own, so `window.setWords()` changes them without the
// header rendering again (what a component in `#title` does).
import { createApp, defineComponent, h, nextTick, reactive, ref } from 'vue'
import { createInatorTheme, inatorBrandCssVars } from '../../dist/index.js'
import { AddOutline } from '@vicons/ionicons5'
import { Button, Card, CardAction, CardContent, DashboardHeader, Icon, PageAction, PageHeader, PageShell, ToneChip } from '../../dist/v2.js'

const theme = createInatorTheme({ primary: '#ff7a1a', primaryHover: '#ff9a4d', primaryPressed: '#e85d04' })
const glyph = () => h('svg', { viewBox: '0 0 16 16', fill: 'currentColor' }, [h('circle', { cx: 8, cy: 8, r: 7 })])

const defaults = {
  eyebrow: '',
  title: 'Things',
  description: '',
  meta: false,
  actions: 'none',
  pageAction: false,
  icon: true,
  dashboard: false,
  username: 'misaka',
  tall: false,
  words: false,
}
const state = reactive({ ...defaults })

// The title's words, in a component that renders on its own.
const words = ref('Things')
const Words = defineComponent({ setup: () => () => h('span', { id: 'words' }, words.value) })

function actions() {
  const items = []
  if (state.actions === 'icons') {
    items.push(
      h(CardAction, { id: 'icon-action', label: 'More' }, glyph),
      h(Button, { id: 'icon-button', iconOnly: true, ariaLabel: 'Edit' }, { icon: glyph }),
    )
  }
  if (state.actions === 'wide') {
    items.push(
      h(Button, { id: 'wide-primary', variant: 'primary' }, () => 'Save changes'),
      h(Button, { id: 'wide-secondary' }, () => 'Discard changes'),
    )
  }
  if (state.actions === 'toggle') {
    items.push(
      h('div', { id: 'toggle', style: { width: '145px', height: '32px', background: 'var(--color-surface-2)', borderRadius: '7px' } }),
      h(Button, { id: 'icon-button', iconOnly: true, ariaLabel: 'More actions' }, { icon: glyph }),
    )
  }
  if (state.pageAction) {
    const icon = state.icon === 'wrapped' ? () => h(Icon, null, () => h(AddOutline)) : glyph
    items.push(h(PageAction, { id: 'page-action', label: 'Add thing' }, state.icon ? { icon } : {}))
  }
  return items
}

function header() {
  const items = actions()
  const slots = items.length ? { actions: () => items } : {}
  if (state.dashboard) return h(DashboardHeader, { id: 'header', username: state.username }, slots)
  if (state.meta) slots.meta = () => [h(ToneChip, { id: 'chip', tone: 'success', dot: true }, () => 'Active'), h(ToneChip, { tone: 'brand' }, () => 'Place')]
  if (state.words) slots.title = () => h(Words)
  return h(PageHeader, { id: 'header', title: state.title, eyebrow: state.eyebrow, description: state.description }, slots)
}

createApp({
  render: () => h('div', { id: 'frame', style: { ...inatorBrandCssVars(theme), minHeight: '100vh', background: 'var(--color-surface-0)' } }, [
    h(PageShell, { id: 'page' }, () => [
      header(),
      h(Card, { id: 'card' }, () => h(CardContent, () => 'The first card')),
      ...(state.tall ? [h('div', { id: 'tall', style: { height: '2000px' } })] : []),
    ]),
  ]),
}).mount('#app')

// The browser reports a ResizeObserver that changes what it observes in
// the frame it is told of it ("ResizeObserver loop completed with
// undelivered notifications") as an error on the window, which Playwright's
// hooks do not see: kept here for the tests.
window.observerErrors = []
window.addEventListener('error', (event) => {
  if (String(event.message).includes('ResizeObserver')) window.observerErrors.push(event.message)
})

// Three frames after the render: the header measures its copy in a
// ResizeObserver, which delivers after layout, lands the width on the
// next frame and renders once more.
const frames = () => new Promise(resolve => requestAnimationFrame(() => requestAnimationFrame(resolve)))
const rendered = async () => {
  await nextTick()
  await frames()
  await nextTick()
  await frames()
}
window.show = async (next) => {
  Object.assign(state, defaults, next)
  words.value = 'Things'
  await nextTick()
  await rendered()
}
window.setWords = async (next) => {
  words.value = next
  await rendered()
}
