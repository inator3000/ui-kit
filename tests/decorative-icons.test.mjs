import assert from './support/assert.mjs'
import test, { after, afterEach } from 'node:test'
import { closeDom, loadModule, mount, settle } from './support/dom.mjs'

// A kit icon beside words that already say what it means is decoration
// (familyinator audit 2 C-P3-4): naive-ui's NIcon is an `<i role="img">`, so
// unless the kit hides it, graphics navigation stops on an unnamed image in
// the menu, the search field, the steppers and the drop zone.
const { createApp, h } = await import('vue')
const { createMemoryHistory, createRouter } = await import('vue-router')
const { default: AppScaffold } = await loadModule('/src/components/AppScaffold.vue')
const { menuItem } = await loadModule('/src/components/menuHelper.ts')
const { default: SearchInput } = await loadModule('/src/components/SearchInput.vue')
const { default: NumberStepper } = await loadModule('/src/components/NumberStepper.vue')
const { default: FileDropzone } = await loadModule('/src/components/FileDropzone.vue')
const { default: SelectChip } = await loadModule('/src/components/SelectChip.vue')
after(closeDom)

let mounted
afterEach(async () => {
  mounted?.unmount()
  mounted = undefined
  await settle()
})

/** Every image a screen reader meets with no name: not hidden and unlabelled. */
function unnamedImages() {
  return [...document.querySelectorAll('[role="img"], img')]
    .filter(el => !el.closest('[aria-hidden="true"]'))
    .filter(el => !el.getAttribute('aria-label') && !el.getAttribute('aria-labelledby') && !el.getAttribute('alt'))
    .map(el => el.outerHTML.slice(0, 80))
}

test('the menu’s icons are decoration beside their labels', async () => {
  window.happyDOM.setViewport({ width: 1280, height: 900 })
  const router = createRouter({ history: createMemoryHistory(), routes: [{ path: '/:rest(.*)*', component: { render: () => null } }] })
  await router.push('/')
  const root = document.createElement('div')
  document.body.append(root)
  const app = createApp({
    render: () => h(AppScaffold, {
      authenticated: true,
      brandName: 'Testinator',
      menuOptions: [menuItem('People', '/people'), menuItem('Search', '/search')],
      bottomMenuOptions: [menuItem('Settings', '/settings')],
    }, { default: () => h('main', 'private') }),
  })
  app.use(router)
  app.mount(root)
  await settle()
  mounted = { unmount: () => { app.unmount(); root.remove() } }
  assert.ok(document.querySelectorAll('.n-icon').length >= 2, 'the menu draws its icons')
  assert.deepEqual(unnamedImages(), [])
})

test('search, steppers and the drop zone hide their icons; a meaningful one keeps its name', async () => {
  mounted = mount({
    render: () => [
      h(SearchInput, { value: '' }),
      h(NumberStepper, { modelValue: 2, ariaLabel: 'Copies' }),
      h(FileDropzone, { modelValue: [new File(['x'], 'tree.ged')] }),
      h(SelectChip, { modelValue: 'a', options: [{ label: 'A', value: 'a' }], ariaLabel: 'Pick' }),
    ],
  })
  await settle()
  assert.ok(document.querySelectorAll('.n-icon').length >= 5, 'the controls draw their icons')
  assert.deepEqual(unnamedImages(), [])
})
