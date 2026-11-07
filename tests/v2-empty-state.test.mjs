import assert from './support/assert.mjs'
import test, { after, afterEach } from 'node:test'
import { closeDom, loadModule, mount, settle, tabStops } from './support/dom.mjs'

// A v2 EmptyState is a page's state when there is nothing to show: a title,
// a description, more in the default slot, the one thing to do in
// `#actions`, a decorative glyph above. Each part is there only when given.
const { EmptyState } = await loadModule('/dist/v2.js')
const { h } = await import('vue')
after(closeDom)

let mounted
afterEach(async () => {
  mounted?.unmount()
  mounted = undefined
  await settle()
})

const state = () => document.querySelector('.ik-empty-state')
const part = name => state().querySelector(`.ik-empty-state__${name}`)

test('the title and the description are the props; nothing else is rendered without its slot', async () => {
  mounted = mount(EmptyState, { title: 'No things yet', description: 'Add the first one: a room, a box, or anything you own.' })
  await settle()
  assert.equal(part('title').textContent.trim(), 'No things yet')
  assert.equal(part('description').textContent.trim(), 'Add the first one: a room, a box, or anything you own.')
  for (const name of ['icon', 'content', 'actions']) assert.equal(part(name), null, `no ${name}`)
  assert.equal(tabStops(state()).length, 0, 'nothing for Tab to stop on')
  assert.equal(state().classList.contains('ik-empty-state--compact'), false)
})

test('a title alone, or a description alone, renders only that line', async () => {
  mounted = mount(EmptyState, { title: 'Nothing matches' })
  await settle()
  assert.ok(part('title'))
  assert.equal(part('description'), null)
  mounted.unmount()
  mounted = mount(EmptyState, { description: 'Try another word, or clear a filter.', compact: true })
  await settle()
  assert.equal(part('title'), null)
  assert.ok(part('description'))
  assert.ok(state().classList.contains('ik-empty-state--compact'))
})

test('the icon is decorative; the actions slot holds the button Tab reaches; the default slot is more under the description', async () => {
  mounted = mount({
    render: () => h(EmptyState, { title: 'No places yet', description: 'A room, a shelf, a box.' }, {
      icon: () => h('svg', { viewBox: '0 0 16 16' }),
      default: () => h('a', { href: '#help' }, 'What is a place?'),
      actions: () => h('button', { type: 'button' }, 'Add place'),
    }),
  })
  await settle()
  assert.equal(part('icon').getAttribute('aria-hidden'), 'true')
  assert.ok(part('icon').querySelector('svg'), 'the glyph is the slot')
  assert.equal(part('content').textContent.trim(), 'What is a place?')
  const stops = tabStops(state())
  assert.deepEqual(stops.map(stop => stop.textContent.trim()), ['What is a place?', 'Add place'], 'the link, then the action')
  assert.ok(stops[1].closest('.ik-empty-state__actions'))
})
