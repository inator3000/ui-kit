import assert from './support/assert.mjs'
import test, { after, afterEach } from 'node:test'
import { accessibleName, closeDom, loadModule, mount, pressEscape, settle } from './support/dom.mjs'
import { useBuiltStyles } from './support/styles.mjs'

// A confirmation is announced with its title, on a desktop and as a sheet on
// a phone: "dialog" alone does not say what is about to be deleted.
const { h } = await import('vue')
const { NDialogProvider } = await import('naive-ui')
const { useConfirmAction } = await loadModule('/src/composables/useConfirmAction.ts')
useBuiltStyles()
after(closeDom)

const wait = ms => new Promise(resolve => setTimeout(resolve, ms))

async function settleTransition() {
  await settle()
  await wait(350)
  await settle()
}

let mounted
afterEach(async () => {
  mounted?.unmount()
  mounted = undefined
  await settleTransition()
})

/** `useConfirmAction()` under a dialog provider, as an application's root has it. */
async function confirmer() {
  let confirm
  mounted = mount({
    render: () => h(NDialogProvider, null, {
      default: () => h({ setup() { confirm = useConfirmAction(); return () => null } }),
    }),
  })
  await settle()
  return confirm
}

const dialogs = () => [...document.querySelectorAll('[role="dialog"]')]

for (const [surface, viewport] of [
  ['centred dialog', { width: 1280, height: 900 }],
  ['phone sheet', { width: 390, height: 844 }],
]) {
  test(`a confirmation is named by its title (${surface})`, async () => {
    window.happyDOM.setViewport(viewport)
    const confirm = await confirmer()

    const result = confirm({ title: 'Delete selected accounts?', content: '3 accounts will be removed.', tone: 'danger' })
    await settleTransition()

    assert.deepEqual(dialogs().map(accessibleName), ['Delete selected accounts?'])
    pressEscape()
    assert.equal(await result, false)
  })
}

test('each of two open confirmations keeps its own name', async () => {
  window.happyDOM.setViewport({ width: 1280, height: 900 })
  const confirm = await confirmer()

  const first = confirm({ title: 'Delete provider?', content: 'Its accounts stay.' })
  const second = confirm({ title: 'Unlink service?', content: 'The registration is removed.' })
  await settleTransition()

  assert.deepEqual(dialogs().map(accessibleName).sort(), ['Delete provider?', 'Unlink service?'])
  pressEscape()
  await settleTransition()
  pressEscape()
  assert.deepEqual([await first, await second], [false, false])
})
