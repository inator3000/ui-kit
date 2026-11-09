import assert from './support/assert.mjs'
import test, { after, afterEach } from 'node:test'
import { closeDom, loadModule, settle, tabStops } from './support/dom.mjs'

// The v2 metric trio. A MetricCard is one figure with its name on a Card:
// a number grouped for the locale, a string as given, `#value` written by
// the caller, a meta line under it; a `<div>` unless `to` makes it a link
// or `interactive` a button. A MetricGrid hands its columns' floor to the
// stylesheet. A RankedBarRow is a name, a `meter` named by it and the
// figure, a link with `to`.
const { MetricCard, MetricGrid, RankedBarRow } = await loadModule('/dist/v2.js')
const { computed, createApp, h, nextTick, ref } = await import('vue')
const { createMemoryHistory, createRouter } = await import('vue-router')
after(closeDom)

const grouped = value => new Intl.NumberFormat().format(value)

let mounted
afterEach(async () => {
  mounted?.unmount()
  mounted = undefined
  await settle()
})

// Every mount has a router, since a card or a row may be a link.
function mount(render) {
  const root = document.createElement('div')
  document.body.append(root)
  const router = createRouter({
    history: createMemoryHistory(),
    routes: [{ path: '/', component: { render: () => null } }, { path: '/classes/:id', component: { render: () => null } }],
  })
  const app = createApp({ render })
  app.use(router)
  app.mount(root)
  return { router, unmount() { app.unmount(); root.remove() } }
}

const card = () => document.querySelector('.ik-metric')
const part = name => card().querySelector(`.ik-metric__${name}`)
const row = () => document.querySelector('.ik-ranked-bar')
const rail = () => row().querySelector('.ik-ranked-bar__rail')

test('a MetricCard is a Card: a div with the label, the grouped number and the meta line; nothing for Tab to stop on', async () => {
  mounted = mount(() => h(MetricCard, { label: 'Things', value: 12345 }, { meta: () => '+3 this week' }))
  await settle()
  assert.equal(card().tagName, 'DIV')
  assert.ok(card().classList.contains('ik-card'), 'on the Card')
  assert.ok(card().classList.contains('ik-metric--neutral'))
  assert.ok(card().classList.contains('ik-metric--value-small'))
  assert.equal(part('label').textContent.trim(), 'Things')
  assert.equal(part('value').textContent.trim(), grouped(12345))
  assert.equal(part('meta').textContent.trim(), '+3 this week')
  assert.equal(part('content'), null, 'no content without the default slot')
  assert.equal(tabStops(card()).length, 0)
  assert.equal(card().hasAttribute('type'), false)
})

test('null is an em dash, a string is as given, the value slot wins, and the parts render only when given', async () => {
  mounted = mount(() => h(MetricCard, { label: 'Gone', value: null }))
  await settle()
  assert.equal(part('value').textContent.trim(), '—')
  assert.equal(part('meta'), null)
  mounted.unmount()
  mounted = mount(() => h(MetricCard, { label: 'Lowest', value: '$1,240.00' }))
  await settle()
  assert.equal(part('value').textContent.trim(), '$1,240.00')
  mounted.unmount()
  mounted = mount(() => h(MetricCard, { value: 7 }, { value: () => [h('span', { id: 'figure' }, '7'), h('small', ' USD')] }))
  await settle()
  assert.equal(part('label'), null, 'no label without words or a slot')
  assert.ok(part('value').querySelector('#figure'), 'the slot is the figure')
  assert.equal(part('value').textContent.replace(/\s+/g, ' ').trim(), '7 USD')
  mounted.unmount()
  mounted = mount(() => h(MetricCard, null, { label: () => h('em', 'Total income'), default: () => h('svg', { id: 'spark' }) }))
  await settle()
  assert.equal(part('label').querySelector('em').textContent, 'Total income')
  assert.equal(part('value'), null, 'no figure without a value or a slot')
  assert.ok(part('content').querySelector('#spark'), 'the default slot is the content')
})

test('tone, valueSize and compact are classes; color is the figure\'s own ink; attributes land on the card', async () => {
  mounted = mount(() => h(MetricCard, { label: 'Wanted', value: 3, tone: 'brand', valueSize: 'large', compact: true, 'aria-busy': 'true' }))
  await settle()
  assert.ok(card().classList.contains('ik-metric--brand'))
  assert.ok(card().classList.contains('ik-metric--value-large'))
  assert.ok(card().classList.contains('ik-metric--compact'))
  assert.equal(card().style.getPropertyValue('--ik-metric-color'), '', 'no colour of its own')
  assert.equal(card().getAttribute('aria-busy'), 'true')
  mounted.unmount()
  mounted = mount(() => h(MetricCard, { label: 'Cash', value: 10, color: '#8ee3d8' }))
  await settle()
  assert.equal(card().style.getPropertyValue('--ik-metric-color'), '#8ee3d8')
})

test('interactive makes the card a button that emits click; to makes it a link that follows its route', async () => {
  const clicks = []
  mounted = mount(() => h(MetricCard, { label: 'Debt', value: 4, interactive: true, onClick: event => clicks.push(event) }))
  await settle()
  assert.equal(card().tagName, 'BUTTON')
  assert.equal(card().getAttribute('type'), 'button')
  assert.deepEqual(tabStops(card().parentElement).map(stop => stop.className.includes('ik-metric')), [true], 'the card is the one stop')
  card().dispatchEvent(new MouseEvent('click', { bubbles: true }))
  assert.equal(clicks.length, 1)
  mounted.unmount()

  mounted = mount(() => h(MetricCard, { label: 'Things', value: 42, to: '/classes/camera' }))
  await settle()
  await mounted.router.isReady()
  assert.equal(card().tagName, 'A')
  assert.equal(card().getAttribute('href'), '/classes/camera')
  assert.ok(card().classList.contains('ik-metric--interactive'))
  card().dispatchEvent(new MouseEvent('click', { bubbles: true, cancelable: true, button: 0 }))
  await settle()
  assert.equal(mounted.router.currentRoute.value.path, '/classes/camera')
})

// Rei's r1: the slots were rendered by a prop-less functional component
// inside the card, which Vue did not update when the parent passed new
// slot functions, so a figure fed from a plain object (a `computed` of
// cards, as fitnessinator's and healthinator's dashboards build) kept its
// first render. The slots are outlets of the component's own template.
test('a slot whose content is a plain object from a computed shows the new content when the parent renders again', async () => {
  const n = ref(1)
  const cards = computed(() => [{ text: `n=${n.value}` }])
  mounted = mount(() => cards.value.flatMap(card => [
    h(MetricCard, { label: 'Period', class: 'probe-card' }, { value: () => card.text, meta: () => `meta ${card.text}` }),
    h(RankedBarRow, { value: 1, max: 2, class: 'probe-row' }, { label: () => card.text, value: () => `figure ${card.text}` }),
  ]))
  await settle()
  const texts = () => ({
    value: document.querySelector('.probe-card .ik-metric__value').textContent.trim(),
    meta: document.querySelector('.probe-card .ik-metric__meta').textContent.trim(),
    name: document.querySelector('.probe-row .ik-ranked-bar__name').textContent.trim(),
    figure: document.querySelector('.probe-row .ik-ranked-bar__value').textContent.trim(),
  })
  assert.deepEqual(texts(), { value: 'n=1', meta: 'meta n=1', name: 'n=1', figure: 'figure n=1' })
  n.value = 2
  await nextTick()
  await settle()
  assert.deepEqual(texts(), { value: 'n=2', meta: 'meta n=2', name: 'n=2', figure: 'figure n=2' })
})

test('a MetricGrid hands its columns\' floor to the stylesheet: min alone, or the share of a capped row', async () => {
  mounted = mount(() => h(MetricGrid, null, () => [h(MetricCard, { label: 'A', value: 1 }), h(MetricCard, { label: 'B', value: 2 })]))
  await settle()
  const grid = document.querySelector('.ik-metric-grid')
  assert.equal(grid.style.getPropertyValue('--ik-metric-grid-track'), '140px')
  assert.equal(grid.querySelectorAll('.ik-metric').length, 2)
  mounted.unmount()
  mounted = mount(() => h(MetricGrid, { min: 200, columns: 4 }))
  await settle()
  assert.equal(
    document.querySelector('.ik-metric-grid').style.getPropertyValue('--ik-metric-grid-track'),
    'max(200px, calc((100% - 3 * var(--ik-card-step)) / 4 - 1px))',
  )
  mounted.unmount()
  mounted = mount(() => h(MetricGrid, { columns: 1 }))
  await settle()
  assert.equal(document.querySelector('.ik-metric-grid').style.getPropertyValue('--ik-metric-grid-track'), '100%')
})

test('a RankedBarRow is a name, a meter named by it with the value of max, and the grouped figure', async () => {
  mounted = mount(() => h(RankedBarRow, { label: 'Camera', value: 1500, max: 3000 }))
  await settle()
  assert.equal(row().tagName, 'DIV')
  assert.equal(row().hasAttribute('aria-labelledby'), false, 'a plain row has no name of its own; the meter has')
  assert.ok(row().classList.contains('ik-ranked-bar--brand'), 'brand unless said')
  const label = row().querySelector('.ik-ranked-bar__label')
  assert.equal(label.textContent.trim(), 'Camera')
  assert.ok(label.id, 'the label has an id')
  assert.equal(rail().getAttribute('role'), 'meter')
  assert.equal(rail().getAttribute('aria-labelledby'), label.id)
  assert.equal(rail().getAttribute('aria-valuemin'), '0')
  assert.equal(rail().getAttribute('aria-valuemax'), '3000')
  assert.equal(rail().getAttribute('aria-valuenow'), '1500')
  assert.equal(rail().getAttribute('aria-valuetext'), grouped(1500))
  assert.equal(rail().querySelector('.ik-ranked-bar__bar').style.width, '50%')
  assert.equal(row().querySelector('.ik-ranked-bar__value').textContent.trim(), grouped(1500))
  assert.equal(row().querySelector('.ik-ranked-bar__leading'), null, 'nothing before the name')
  assert.equal(tabStops(row()).length, 0)
})

test('a value over max fills the rail; a max of nothing is the value; a negative value is empty', async () => {
  mounted = mount(() => h(RankedBarRow, { label: 'Over', value: 7, max: 5 }))
  await settle()
  assert.equal(rail().getAttribute('aria-valuenow'), '5')
  assert.equal(rail().getAttribute('aria-valuemax'), '5')
  assert.equal(rail().querySelector('.ik-ranked-bar__bar').style.width, '100%')
  mounted.unmount()
  mounted = mount(() => h(RankedBarRow, { label: 'Alone', value: 4, max: 0 }))
  await settle()
  assert.equal(rail().getAttribute('aria-valuemax'), '4', 'the value is the full rail')
  assert.equal(rail().querySelector('.ik-ranked-bar__bar').style.width, '100%')
  mounted.unmount()
  mounted = mount(() => h(RankedBarRow, { label: 'Below', value: -2, max: 10 }))
  await settle()
  assert.equal(rail().getAttribute('aria-valuenow'), '0')
  assert.equal(rail().querySelector('.ik-ranked-bar__bar').style.width, '0%')
})

test('valueLabel is the figure shown and read; the value slot is markup; leading is decorative; tone and color as on a card', async () => {
  mounted = mount(() => h(RankedBarRow, { label: 'Groceries', value: 1240.5, max: 2000, valueLabel: '$1,240.50', tone: 'danger' }, {
    leading: () => h('svg', { viewBox: '0 0 16 16' }),
  }))
  await settle()
  assert.equal(rail().getAttribute('aria-valuetext'), '$1,240.50')
  assert.equal(row().querySelector('.ik-ranked-bar__value').textContent.trim(), '$1,240.50')
  assert.ok(row().classList.contains('ik-ranked-bar--danger'))
  const leading = row().querySelector('.ik-ranked-bar__leading')
  assert.equal(leading.getAttribute('aria-hidden'), 'true')
  assert.ok(leading.querySelector('svg'))
  mounted.unmount()
  mounted = mount(() => h(RankedBarRow, { value: 30, max: 100, color: '#c4b5fd' }, {
    label: () => [h('span', { id: 'currency' }, 'USD'), h('span', '12.00')],
    value: () => h('strong', '$12.00'),
  }))
  await settle()
  assert.equal(row().style.getPropertyValue('--ik-ranked-bar-color'), '#c4b5fd')
  assert.ok(row().querySelector('.ik-ranked-bar__name #currency'), 'the label slot is the name')
  assert.equal(row().querySelector('.ik-ranked-bar__value strong').textContent, '$12.00')
  assert.equal(rail().getAttribute('aria-valuetext'), grouped(30), 'read as the number when the figure is markup')
})

test('with to the whole row is a link that follows its route', async () => {
  mounted = mount(() => h(RankedBarRow, { label: 'Camera', value: 12, max: 20, to: '/classes/camera' }))
  await settle()
  await mounted.router.isReady()
  assert.equal(row().tagName, 'A')
  assert.equal(row().getAttribute('href'), '/classes/camera')
  assert.ok(row().classList.contains('ik-ranked-bar--link'))
  assert.equal(rail().getAttribute('role'), 'meter', 'the meter is inside the link')
  // Rei's r1: named from its content, the link read "Tripod 30 30" (the
  // meter's text, then the figure); it is named by the label and the figure.
  const label = row().querySelector('.ik-ranked-bar__label')
  const figure = row().querySelector('.ik-ranked-bar__value')
  assert.ok(label.id && figure.id)
  assert.equal(row().getAttribute('aria-labelledby'), `${label.id} ${figure.id}`, 'the link is named by the label and the figure')
  assert.deepEqual(tabStops(row().parentElement), [row()], 'the row is the one stop')
  row().dispatchEvent(new MouseEvent('click', { bubbles: true, cancelable: true, button: 0 }))
  await settle()
  assert.equal(mounted.router.currentRoute.value.path, '/classes/camera')
})
