import assert from './support/assert.mjs'
import test, { after, afterEach } from 'node:test'
import { closeDom, loadModule, mount, settle, tabStops } from './support/dom.mjs'

// A v2 PageHeader is the page's one heading and what the page can do: the
// title an `<h1>`, the eyebrow, description and meta row there only when
// given, the actions rendered once.
const { ActionMenu, Button, Modal, PageHeader } = await loadModule('/dist/v2.js')
const { compile, h, nextTick, ref } = await import('vue')
after(closeDom)

let mounted
afterEach(async () => {
  mounted?.unmount()
  mounted = undefined
  await settle()
})

const header = () => document.querySelector('.ik-page-header')
const part = name => header().querySelector(`.ik-page-header__${name}`)

test('the title is the page\'s h1; nothing else renders without its prop or slot', async () => {
  mounted = mount(PageHeader, { title: 'Things' })
  await settle()
  assert.equal(header().tagName, 'HEADER')
  const title = header().querySelector('h1')
  assert.ok(title, 'an h1')
  assert.equal(title.textContent.trim(), 'Things')
  assert.equal(document.querySelectorAll('h1').length, 1, 'one heading')
  for (const name of ['eyebrow', 'description', 'meta', 'actions']) assert.equal(part(name), null, `no ${name}`)
  assert.equal(header().classList.contains('ik-page-header--eyebrow'), false)
  assert.equal(tabStops(header()).length, 0, 'nothing for Tab to stop on')
})

test('the eyebrow, the description and the meta row are there when given', async () => {
  mounted = mount({
    render: () => h(PageHeader, { eyebrow: 'Class', title: 'Camera', description: '3 fields · 12 things' }, {
      meta: () => h('span', { id: 'chip' }, 'Built-in'),
    }),
  })
  await settle()
  assert.equal(part('eyebrow').textContent.trim(), 'Class')
  assert.ok(header().classList.contains('ik-page-header--eyebrow'), 'the header knows it has one')
  assert.equal(part('description').textContent.trim(), '3 fields · 12 things')
  assert.equal(part('meta').querySelector('#chip').textContent, 'Built-in')
  // What a screen reader hears in order: the heading, then the words under it.
  const order = [...header().querySelectorAll('.ik-page-header__eyebrow, h1, .ik-page-header__description, .ik-page-header__meta')].map(e => e.tagName === 'H1' ? 'H1' : e.className)
  assert.deepEqual(order, ['ik-page-header__eyebrow', 'H1', 'ik-page-header__description', 'ik-page-header__meta'])
})

test('the title and description slots replace the props\' words; a description slot alone renders the line', async () => {
  mounted = mount({
    render: () => h(PageHeader, { title: 'ignored' }, {
      title: () => ['Good morning, ', h('span', { id: 'name' }, 'misaka')],
      description: () => h('time', { id: 'date' }, 'Sat, October 24, 2026'),
    }),
  })
  await settle()
  assert.equal(header().querySelector('h1').textContent.trim(), 'Good morning, misaka')
  assert.ok(header().querySelector('h1 #name'), 'the slot\'s markup is inside the h1')
  assert.ok(part('description').querySelector('#date'), 'the description slot renders without a description prop')
})

test('the actions render once, in the actions box, and are what Tab reaches', async () => {
  mounted = mount({
    render: () => h(PageHeader, { title: 'Things' }, {
      actions: () => [h('button', { type: 'button', id: 'more' }, 'More'), h('button', { type: 'button', id: 'add' }, 'Add thing')],
    }),
  })
  await settle()
  assert.equal(document.querySelectorAll('#more').length, 1, 'one DOM for the actions')
  assert.deepEqual(tabStops(header()).map(stop => stop.id), ['more', 'add'])
  assert.ok(document.querySelector('#more').closest('.ik-page-header__actions'))
})

// An application's template, compiled as its build compiles it: the ⋮
// declared first and shown only to some, the primary action after it.
test('a ⋮ declared before the primary action renders after it, and comes and goes without remounting the rest', async () => {
  const show = ref(true)
  mounted = mount({
    components: { ActionMenu, Button, PageHeader },
    setup: () => ({ show, options: [{ key: 'rename', label: 'Rename' }] }),
    render: compile(`
      <PageHeader title="Wishlist">
        <template #actions>
          <ActionMenu v-if="show" :options="options" aria-label="List actions" />
          <Button id="add" variant="primary">Add things</Button>
        </template>
      </PageHeader>`),
  })
  await settle()
  const order = () => [...part('actions').children].map(element => element.id || element.querySelector('[aria-label]')?.getAttribute('aria-label'))
  assert.deepEqual(order(), ['add', 'List actions'])
  const add = document.querySelector('#add')
  show.value = false
  await nextTick()
  assert.deepEqual(order(), ['add'])
  show.value = true
  await nextTick()
  assert.deepEqual(order(), ['add', 'List actions'])
  assert.equal(document.querySelector('#add'), add, 'the primary action is the same element throughout')
})

// An application's header action that brings its own dialog: the Edit is
// in the header's row, the dialog over the page is not.
test('an icon button in the header\'s actions is quiet; one in a Modal an action brings stays soft', async () => {
  const EditThing = {
    components: { Button, Modal },
    setup: () => ({ open: true }),
    render: compile(`
      <span>
        <Button icon-only aria-label="Edit" id="edit" />
        <Modal :show="open" title="Edit thing">
          <Button icon-only aria-label="Remove photo" id="remove" />
        </Modal>
      </span>`),
  }
  mounted = mount({
    components: { EditThing, PageHeader },
    render: compile('<PageHeader title="Desk PC"><template #actions><EditThing /></template></PageHeader>'),
  })
  await settle()
  const look = id => [...document.getElementById(id).classList].find(name => /^ik-button--(soft|quiet|primary)$/.test(name))
  assert.equal(look('edit'), 'ik-button--quiet', 'in the row')
  assert.equal(look('remove'), 'ik-button--soft', 'in the dialog')
})
