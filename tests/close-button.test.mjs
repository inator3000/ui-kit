// The close "×" of every kit popup is a bare icon: no frame and no resting
// background, in the muted text colour, at desktop width and as a phone sheet.
// (The hover and keyboard-focus background, the focus ring and the 40px tap
// target live on pseudo-elements and :focus-visible, which happy-dom does not
// compute; applications check those in a real browser.)
import assert from './support/assert.mjs'
import test, { after, afterEach } from 'node:test'
import { closeDom, loadModule, mount, settle } from './support/dom.mjs'
import { useBuiltStyles } from './support/styles.mjs'

const { h } = await import('vue')
const { NDialogProvider } = await import('naive-ui')
const { default: ModalCard } = await loadModule('/src/components/ModalCard.vue')
const { default: ResponsiveDrawer } = await loadModule('/src/components/ResponsiveDrawer.vue')
const { default: MeasurementEventModal } = await loadModule('/src/components/MeasurementEventModal.vue')
const { default: MeasurementExplorer } = await loadModule('/src/components/MeasurementExplorer.vue')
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
  'the measurement history drawer': async () => {
    mounted = mount({ render: () => h(MeasurementExplorer, { repository: weightHistory(5), timezone: 'UTC' }) })
    await settle()
    const viewAll = document.querySelector('.measurement-history__view-all')
    assert.ok(viewAll, 'more events than the inline history shows offer "View all"')
    viewAll.click()
    await settleTransition()
    return document.querySelector('.n-drawer .n-base-close')
  },
}

// One weight series with `count` daily events: more than the three the
// explorer lists inline, so its history opens in a drawer.
function weightHistory(count) {
  const definition = {
    id: 'weight', key: 'weight', name: 'Weight', value_type: 'quantity', canonical_unit: 'kg', display_unit: 'kg',
    decimals: 1, origin: 'system', hidden: false, editable: true,
  }
  const group = {
    id: 'weight-group', key: 'weight', name: 'Weight', kind: 'panel', chart_mode: 'primary', origin: 'system',
    sort_order: 0, members: [{ sort_order: 0, is_primary: true, required: true, chart_axis: 'left', definition }],
  }
  const events = Array.from({ length: count }, (_, day) => ({
    id: `e${day}`, group_id: group.id, measured_at: `2026-09-${String(day + 1).padStart(2, '0')}T08:00:00Z`,
    source: 'manual',
    values: [{ id: `v${day}`, definition_id: definition.id, key: 'weight', value: 70 + day / 10, provenance: 'manual' }],
  }))
  return { groups: [group], events }
}

for (const [viewport, size] of [['desktop', DESKTOP], ['phone', PHONE]]) {
  for (const [name, open] of Object.entries(popups)) {
    test(`${name} on a ${viewport}: the close button has no frame`, async () => {
      window.happyDOM.setViewport(size)
      await assertFrameless(await open(), `${name} (${viewport})`)
    })
  }
}

// ui-kit#56: in a drawer header the × sits on the first line of the title,
// as in the ModalCard sheet; on phones it sat ~21px lower, on the header's
// divider. happy-dom does not lay out, so the test places the button the way
// the browser does: a flex item at the top of the header (align-self:
// flex-start), moved by its margin and, being position: relative, by `top`.

/** A computed length: `12px` or a `calc()` of px lengths and plain numbers. */
function px(value) {
  const expression = value.replace(/^calc/, '').replace(/(-?[\d.]+)px/g, '$1')
  assert.match(expression, /^[\d.\s()+\-*/]+$/, `a length in px (${value})`)
  return Function(`return (${expression})`)()
}

const drawerHeaders = {
  'a phone (bottom sheet)': [PHONE, 'auto'],
  'a phone (side drawer)': [PHONE, 'right'],
  'a desktop (side drawer)': [DESKTOP, 'auto'],
  'a desktop (bottom drawer)': [DESKTOP, 'bottom'],
}

for (const [where, [size, placement]] of Object.entries(drawerHeaders)) {
  test(`ResponsiveDrawer on ${where}: the × is centred on the title's first line`, async () => {
    window.happyDOM.setViewport(size)
    mounted = mount({ render: () => h(ResponsiveDrawer, { modelValue: true, title: 'Filters', placement }, { default: () => 'Body' }) })
    await settleTransition()

    const close = getComputedStyle(document.querySelector('.inator-responsive-drawer .n-drawer-header__close'))
    const header = getComputedStyle(document.querySelector('.inator-responsive-drawer__header'))
    const title = getComputedStyle(document.querySelector('.inator-responsive-drawer__heading strong'))
    assert.equal(close.alignSelf, 'flex-start', 'the × starts at the top of the header row')

    const offset = close.position === 'relative' && close.top !== 'auto' ? px(close.top) : 0
    const closeCentre = px(close.marginTop) + offset + px(close.height) / 2
    const lineCentre = px(header.paddingTop) + Number(title.lineHeight) * px(title.fontSize) / 2
    assert.ok(Math.abs(closeCentre - lineCentre) <= 1, `× centre ${closeCentre}px, title line centre ${lineCentre}px`)
  })
}

// An overlay × (close-placement="overlay") sits at the
// --inator-responsive-drawer-close-top token from the drawer's top edge; the
// header × rule above must not move it (0.6.0's bottom-sheet margin did, 26px).
for (const [where, [size, placement]] of Object.entries({
  'a phone (bottom sheet)': [PHONE, 'auto'],
  'a desktop (bottom drawer)': [DESKTOP, 'bottom'],
  'a desktop (side drawer)': [DESKTOP, 'auto'],
})) {
  test(`ResponsiveDrawer on ${where}: an overlay × sits at the close-top token`, async () => {
    window.happyDOM.setViewport(size)
    document.documentElement.style.setProperty('--inator-responsive-drawer-close-top', '44px')
    try {
      mounted = mount({
        render: () => h(ResponsiveDrawer, { modelValue: true, title: 'Start workout', placement, closePlacement: 'overlay' }, { default: () => 'Body' }),
      })
      await settleTransition()

      const close = getComputedStyle(document.querySelector('.inator-responsive-drawer .n-drawer-header__close'))
      assert.equal(close.position, 'absolute')
      assert.equal(px(close.top) + px(close.marginTop), 44)
    } finally {
      document.documentElement.style.removeProperty('--inator-responsive-drawer-close-top')
    }
  })
}
