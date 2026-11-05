import assert from './support/assert.mjs'
import test, { after, afterEach } from 'node:test'
import { accessibleName, closeDom, loadModule, mount, pressEscape, settle } from './support/dom.mjs'

// After the harness: Vue must see its document when it is first evaluated.
const { h, ref } = await import('vue')

const { default: AppMobileLayout } = await loadModule('/src/layout/AppMobileLayout.vue')
after(closeDom)

let mounted
afterEach(async () => {
  mounted?.unmount()
  mounted = undefined
  await settle()
})

function mountLayout() {
  const open = ref(false)
  mounted = mount({
    render: () => h(AppMobileLayout, {
      drawerOpen: open.value,
      'onUpdate:drawerOpen': (value) => { open.value = value },
      menuOptions: [{ key: 'library', label: 'Library' }, { key: 'stats', label: 'Stats' }],
      expandedKeys: [],
      contentMode: 'page',
      pullToRefresh: false,
      homeAriaLabel: 'Home',
    }, { default: () => h('p', 'Page') }),
  })
  return open
}

/** Open the drawer from the keyboard: focus the menu button and activate it. */
async function openMenu() {
  const trigger = document.querySelector('[aria-label="Open menu"]')
  trigger.focus()
  trigger.click()
  await settle()
  await new Promise(resolve => setTimeout(resolve, 50))
  await settle()
  return trigger
}

test('opening the mobile menu moves focus into the drawer', async () => {
  mountLayout()
  await settle()

  await openMenu()

  // A screen reader hears "Menu, dialog" and the control focus landed on,
  // not the page behind the drawer.
  const drawer = document.querySelector('[role="dialog"][aria-modal="true"]')
  assert.ok(drawer, 'the drawer is open')
  assert.equal(accessibleName(drawer), 'Menu')
  assert.ok(drawer.contains(document.activeElement), `focus is on ${document.activeElement?.outerHTML.slice(0, 120)}`)
  assert.equal(accessibleName(document.activeElement), 'Home')
})

test('closing the mobile menu with Escape returns focus to the menu button', async () => {
  mountLayout()
  await settle()
  const trigger = await openMenu()

  pressEscape()
  await settle()
  await new Promise(resolve => setTimeout(resolve, 50))
  await settle()

  assert.equal(document.querySelector('.n-drawer'), null, 'the drawer is closed')
  assert.equal(document.activeElement, trigger)
})

