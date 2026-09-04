import assert from 'node:assert/strict'
import test, { after } from 'node:test'
import { fileURLToPath } from 'node:url'
import { createServer } from 'vite'

const vite = await createServer({
  root: fileURLToPath(new URL('..', import.meta.url)),
  server: { middlewareMode: true },
  appType: 'custom',
  logLevel: 'silent',
})
const { createConfirmAction } = await vite.ssrLoadModule('/src/composables/useConfirmAction.ts')
after(() => vite.close())

function dialogHarness() {
  let options
  let destroyCalls = 0
  const confirm = createConfirmAction({
    create(nextOptions) {
      options = nextOptions
      return {
        ...nextOptions,
        key: 'test-confirm',
        destroy() {
          destroyCalls += 1
        },
      }
    },
  })

  return {
    confirm,
    get destroyCalls() { return destroyCalls },
    get options() { return options },
  }
}

test('danger confirmation uses the shared dialog surface and resolves true', async () => {
  const harness = dialogHarness()
  const result = harness.confirm({
    title: 'Remove workspace member?',
    content: 'asuka will immediately lose access.',
    confirmLabel: 'Remove member',
    tone: 'danger',
  })

  assert.equal(harness.options.type, 'default')
  assert.equal(harness.options.showIcon, false)
  assert.equal(harness.options.closeFocusable, true)
  assert.equal(harness.options.autoFocus, false)
  assert.deepEqual(harness.options.class, [
    'inator-confirm-dialog',
    'inator-confirm-dialog--danger',
  ])
  assert.equal(harness.options.title, 'Remove workspace member?')
  assert.equal(harness.options.content, 'asuka will immediately lose access.')

  const action = harness.options.action()
  const buttons = action.children
  assert.equal(buttons[0].children.default(), 'Cancel')
  assert.equal(buttons[1].children.default(), 'Remove member')
  assert.equal(buttons[1].props.tone, 'danger')

  buttons[1].props.onClick()
  assert.equal(await result, true)
  assert.equal(harness.destroyCalls, 1)
})

test('confirmation initially focuses the safe cancel action without removing the close control from tab order', async () => {
  const harness = dialogHarness()
  const result = harness.confirm({
    title: 'Remove workspace member?',
    content: 'asuka will immediately lose access.',
    tone: 'danger',
  })
  const [cancelButton] = harness.options.action().children
  const focusCalls = []

  cancelButton.props.ref({
    $el: {
      focus(options) {
        focusCalls.push(options)
      },
    },
  })
  harness.options.onAfterEnter()

  assert.deepEqual(focusCalls, [{ preventScroll: true }])
  assert.equal(harness.options.closeFocusable, true)
  assert.equal(harness.options.autoFocus, false)

  harness.options.onClose()
  assert.equal(await result, false)
})

test('cancel, close, mask, escape and teardown resolve false without double settlement', async (t) => {
  for (const dismiss of ['cancel', 'onClose', 'onMaskClick', 'onEsc', 'onAfterLeave']) {
    await t.test(dismiss, async () => {
      const harness = dialogHarness()
      const result = harness.confirm({ title: 'Confirm?', content: 'Continue?' })

      if (dismiss === 'cancel') {
        harness.options.action().children[0].props.onClick()
        assert.equal(harness.destroyCalls, 1)
      } else {
        harness.options[dismiss]()
        assert.equal(harness.destroyCalls, 0)
      }

      harness.options.onAfterLeave()
      assert.equal(await result, false)
    })
  }
})

test('warning confirmation keeps its warning class and caller-provided cancel label', async () => {
  const harness = dialogHarness()
  const result = harness.confirm({
    title: 'Retry action?',
    content: 'This will run again.',
    cancelLabel: 'Not now',
    tone: 'warning',
  })

  assert.deepEqual(harness.options.class, [
    'inator-confirm-dialog',
    'inator-confirm-dialog--warning',
  ])
  const buttons = harness.options.action().children
  assert.equal(buttons[0].children.default(), 'Not now')
  assert.equal(buttons[1].children.default(), 'Confirm')
  assert.equal(buttons[1].props.tone, undefined)

  buttons[0].props.onClick()
  assert.equal(await result, false)
})
