import assert from './support/assert.mjs'
import test, { after, afterEach } from 'node:test'
import { closeDom, loadModule, mount, settle } from './support/dom.mjs'

// A v2 PageShell is the page's `<main>`: its content in one column, the
// application's class on the main, and room under the last row while a
// PageAction inside it floats.
const { PageShell, PageAction, PageHeader } = await loadModule('/dist/v2.js')
const { h, ref } = await import('vue')
after(closeDom)

let mounted
afterEach(async () => {
  mounted?.unmount()
  mounted = undefined
  await settle()
})

test('a main holding the page in one content column; attributes land on the main', async () => {
  mounted = mount({
    render: () => h(PageShell, { class: 'things-page', 'data-page': 'things' }, () => [h('p', { id: 'first' }, 'First'), h('p', { id: 'second' }, 'Second')]),
  })
  await settle()
  const main = document.querySelector('main.ik-page')
  assert.ok(main, 'the page is a main')
  assert.ok(main.classList.contains('things-page'), 'the class falls through')
  assert.equal(main.dataset.page, 'things')
  const content = main.querySelector('.ik-page__content')
  assert.deepEqual([...content.children].map(child => child.id), ['first', 'second'], 'the slot is the column')
  assert.equal(document.querySelectorAll('main').length, 1, 'one main per page')
})

test('while a PageAction stands inside it the shell leaves room for the floating button, and takes it back when the action goes', async () => {
  const adding = ref(true)
  mounted = mount({
    render: () => h(PageShell, null, () => h(PageHeader, { title: 'Things' }, {
      actions: () => adding.value ? h(PageAction, { label: 'Add thing' }) : null,
    })),
  })
  await settle()
  const main = document.querySelector('main.ik-page')
  assert.ok(main.classList.contains('ik-page--floating-action'), 'room while the action stands')
  adding.value = false
  await settle()
  assert.equal(main.classList.contains('ik-page--floating-action'), false, 'none once it is gone')
  adding.value = true
  await settle()
  assert.ok(main.classList.contains('ik-page--floating-action'), 'and again when it is back')
})

test('a PageAction outside any shell mounts without one', async () => {
  mounted = mount(PageAction, { label: 'Add thing' })
  await settle()
  assert.ok(document.querySelector('.ik-page-action'), 'the button renders')
})
