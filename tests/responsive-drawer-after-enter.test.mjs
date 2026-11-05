import assert from './support/assert.mjs'
import test, { after, afterEach } from 'node:test'
import { closeDom, loadModule, mount, settle } from './support/dom.mjs'

// After the harness: Vue must see its document when it is first evaluated.
const { h, ref } = await import('vue')

const { default: ResponsiveDrawer } = await loadModule('/src/components/ResponsiveDrawer.vue')
after(closeDom)

let mounted
afterEach(async () => {
  mounted?.unmount()
  mounted = undefined
  await settle()
})

/** Console warnings while `run` executes: Vue reports an invalid prop there. */
async function warningsDuring(run) {
  const warnings = []
  const original = console.warn
  console.warn = (...args) => { warnings.push(args.map(String).join(' ')) }
  try {
    await run()
  } finally {
    console.warn = original
  }
  return warnings
}

// An application focuses its own control once the drawer is in
// (fitnessinator3000's start drawer). Since 0.6.6 the drawer binds
// `after-enter` itself, and the application's listener fell through next to
// it: NDrawer received an array and Vue warned on every opening.
test("an application's after-enter runs once the drawer is in, after the kit's own focus, without a warning", async () => {
  const open = ref(false)
  const calls = []
  const warnings = await warningsDuring(async () => {
    mounted = mount({
      render: () => h(ResponsiveDrawer, {
        modelValue: open.value,
        title: 'Start workout',
        onAfterEnter: () => calls.push(Boolean(document.activeElement?.closest('.n-drawer'))),
      }, { default: () => h('button', 'Distance') }),
    })
    await settle()
    open.value = true
    await settle()
    await new Promise(resolve => setTimeout(resolve, 350))
    await settle()
  })

  assert.ok(calls.length > 0, 'the listener ran')
  assert.ok(calls.every(Boolean), `focus was already inside the drawer: ${calls}`)
  assert.deepEqual(warnings.filter(text => /onAfterEnter|after-enter/i.test(text)), [])
})
