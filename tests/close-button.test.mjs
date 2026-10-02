// The close "×" of every kit popup is a bare icon: no frame and no resting
// background, in the muted text colour, at desktop width and as a phone sheet.
// (The hover and keyboard-focus background, the focus ring and the 40px tap
// target live on pseudo-elements and :focus-visible, which happy-dom does not
// compute; applications check those in a real browser.)
import assert from 'node:assert/strict'
import test, { after, afterEach } from 'node:test'
import { closeDom, loadModule, mount, settle } from './support/dom.mjs'
import { useBuiltStyles } from './support/styles.mjs'

const { h } = await import('vue')
const { NDialogProvider } = await import('naive-ui')
const { default: ModalCard } = await loadModule('/src/components/ModalCard.vue')
const { default: ResponsiveDrawer } = await loadModule('/src/components/ResponsiveDrawer.vue')
const { default: MeasurementEventModal } = await loadModule('/src/components/MeasurementEventModal.vue')
const { useConfirmAction } = await loadModule('/src/composables/useConfirmAction.ts')
useBuiltStyles()
after(closeDom)

const PHONE = { width: 390, height: 844 }
const DESKTOP = { width: 1280, height: 900 }
const MUTED = '#a0a0a8'

let mounted
afterEach(async () => {
  mounted?.unmount()
  mounted = undefined
  await settle()
  await wait(350)
})

const wait = ms => new Promise(resolve => setTimeout(resolve, ms))

async function settleTransition() {
  await settle()
  await wait(350)
  await settle()
}

const clear = color => ['', 'initial', 'transparent', 'rgba(0, 0, 0, 0)', '#0000'].includes(color)

async function assertFrameless(close, where) {
  assert.ok(close, `${where}: there is a close button`)
  // At rest: a drawer focuses its close button when it opens.
  close.blur()
  await settle()
  const style = getComputedStyle(close)
  assert.ok(
    style.borderTopStyle === 'none' || style.borderTopWidth === '0px',
    `${where}: no frame (border ${style.borderTopWidth} ${style.borderTopStyle})`,
  )
  assert.ok(clear(style.backgroundColor), `${where}: no resting background (${style.backgroundColor})`)
  assert.equal(style.color, MUTED, `${where}: the icon is in the muted text colour`)
}

const popups = {
  'ModalCard': async () => {
    mounted = mount({ render: () => h(ModalCard, { show: true, title: 'Change password' }, { default: () => 'Form' }) })
    await settleTransition()
    return document.querySelector('.inator-modal-card .n-base-close')
  },
  'the confirm dialog': async () => {
    let confirm
    mounted = mount({
      render: () => h(NDialogProvider, null, { default: () => h({ setup() { confirm = useConfirmAction(); return () => null } }) }),
    })
    await settle()
    void confirm({ title: 'Delete watch event?', content: 'Remove Oct 2?', confirmLabel: 'Delete', tone: 'danger' })
    await settleTransition()
    return document.querySelector('.inator-confirm-dialog .n-base-close')
  },
  'ResponsiveDrawer': async () => {
    mounted = mount({ render: () => h(ResponsiveDrawer, { modelValue: true, title: 'Filters' }, { default: () => 'Body' }) })
    await settleTransition()
    return document.querySelector('.inator-responsive-drawer .n-base-close')
  },
  'MeasurementEventModal': async () => {
    mounted = mount({ render: () => h(MeasurementEventModal, { show: true, repository: { groups: [], events: [] } }) })
    await settleTransition()
    return document.querySelector('.ak-measurement-event-modal .n-base-close')
  },
}

for (const [viewport, size] of [['desktop', DESKTOP], ['phone', PHONE]]) {
  for (const [name, open] of Object.entries(popups)) {
    test(`${name} on a ${viewport}: the close button has no frame`, async () => {
      window.happyDOM.setViewport(size)
      await assertFrameless(await open(), `${name} (${viewport})`)
    })
  }
}
