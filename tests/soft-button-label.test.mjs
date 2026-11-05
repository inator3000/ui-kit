// SoftButton's aria-label is the accessible name of the button or link it
// renders, with visible text as well as icon-only. Before 1.14.1 a text
// button dropped it, so a chip reading "Андріївна" was announced as just
// that instead of "Patronymic: Андріївна (from father)".
import assert from './support/assert.mjs'
import test, { after, afterEach } from 'node:test'
import { closeDom, loadModule, settle } from './support/dom.mjs'

const { createApp, h } = await import('vue')
const { createMemoryHistory, createRouter } = await import('vue-router')
const { SoftButton, TablePagination } = await loadModule('/dist/index.js')
after(closeDom)

let mounted
afterEach(async () => {
  mounted?.unmount()
  mounted = undefined
  await settle()
})

const Page = { render: () => null }
const Icon = { render: () => h('svg', { 'data-icon': '' }) }

async function mountButton(props, slots) {
  const router = createRouter({
    history: createMemoryHistory(),
    routes: [
      { path: '/', component: Page },
      { path: '/people', component: Page },
    ],
  })
  await router.push('/')
  const root = document.createElement('div')
  document.body.append(root)
  const app = createApp({ render: () => h(SoftButton, props, slots) })
  app.use(router)
  app.mount(root)
  await settle()
  mounted = { unmount: () => { app.unmount(); root.remove() } }
  const elements = root.querySelectorAll('a, button')
  assert.equal(elements.length, 1, 'one control')
  return elements[0]
}

const label = 'Patronymic: Андріївна (from father)'
const kinds = [
  ['button', {}],
  ['link', { to: '/people' }],
]

for (const [kind, extra] of kinds) {
  const tag = kind === 'link' ? 'A' : 'BUTTON'

  test(`SoftButton ${kind} with text: aria-label names it and the text stays visible`, async () => {
    const element = await mountButton({ ...extra, ariaLabel: label }, { default: () => 'Андріївна' })
    assert.equal(element.tagName, tag)
    assert.equal(element.getAttribute('aria-label'), label)
    assert.equal(element.textContent.trim(), 'Андріївна')
  })

  test(`SoftButton ${kind} with text and no aria-label is named by its text`, async () => {
    const element = await mountButton({ ...extra }, { default: () => 'View all' })
    assert.equal(element.tagName, tag)
    assert.equal(element.hasAttribute('aria-label'), false)
    assert.equal(element.textContent.trim(), 'View all')
  })

  test(`SoftButton ${kind} icon-only: aria-label names it and no text is shown`, async () => {
    const element = await mountButton({ ...extra, iconOnly: true, ariaLabel: 'Edit' }, { icon: () => h(Icon) })
    assert.equal(element.tagName, tag)
    assert.equal(element.getAttribute('aria-label'), 'Edit')
    assert.equal(element.textContent.trim(), '')
  })
}

test('TablePagination: the page-size button is named with its visible text first', async () => {
  const root = document.createElement('div')
  document.body.append(root)
  const app = createApp({ render: () => h(TablePagination, { total: 120, pageSize: 25, pageSizes: [25, 50] }) })
  app.mount(root)
  await settle()
  mounted = { unmount: () => { app.unmount(); root.remove() } }
  const size = root.querySelector('.inator-table-pagination__size')
  assert.equal(size.tagName, 'BUTTON')
  assert.equal(size.textContent.trim(), '25 / page')
  assert.equal(size.getAttribute('aria-label'), '25 / page, rows per page')
})
