// Applications test their pages in jsdom, which has neither matchMedia nor
// ResizeObserver. A kit popup or measurement view mounted there must render
// (as the desktop layout) instead of throwing, so an application needs no
// stub of its own to bump the kit.
import assert from './support/assert.mjs'
import test, { after } from 'node:test'
import { closeDom, loadModule, settle } from './support/dom.mjs'

const { createApp, h } = await import('vue')
const { default: ModalCard } = await loadModule('/src/components/ModalCard.vue')
const { default: MeasurementEventModal } = await loadModule('/src/components/MeasurementEventModal.vue')
const { default: MeasurementExplorer } = await loadModule('/src/components/MeasurementExplorer.vue')
const { useMediaQuery } = await loadModule('/src/composables/useMediaQuery.ts')
after(closeDom)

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

/** Mount with matchMedia and ResizeObserver gone; return what Vue reported. */
async function mountWithoutBrowserApis(render) {
  const saved = { matchMedia: window.matchMedia, ResizeObserver: globalThis.ResizeObserver }
  // happy-dom defines matchMedia on the window's prototype: shadow it.
  window.matchMedia = undefined
  globalThis.ResizeObserver = undefined
  assert.equal(typeof window.matchMedia, 'undefined')
  const errors = []
  const root = document.createElement('div')
  document.body.append(root)
  const app = createApp({ render })
  app.config.errorHandler = error => { errors.push(error) }
  try {
    app.mount(root)
    await settle()
    return { errors, html: root.innerHTML }
  } finally {
    app.unmount()
    root.remove()
    window.matchMedia = saved.matchMedia
    globalThis.ResizeObserver = saved.ResizeObserver
  }
}

test('useMediaQuery without matchMedia reads false and does not throw', async () => {
  let matches
  const { errors } = await mountWithoutBrowserApis(() => h({
    setup() {
      matches = useMediaQuery('(max-width: 767px)')
      return () => null
    },
  }))
  assert.deepEqual(errors, [])
  assert.equal(matches.value, false)
})

for (const [name, render] of [
  ['ModalCard', () => h(ModalCard, { show: true, title: 'Edit' }, { default: () => 'Form' })],
  ['MeasurementEventModal', () => h(MeasurementEventModal, { show: true, repository: { groups: [], events: [] } })],
  ['MeasurementExplorer', () => h(MeasurementExplorer, { repository: weightHistory(3), timezone: 'UTC' })],
]) {
  test(`${name} mounts without matchMedia or ResizeObserver`, async () => {
    const { errors } = await mountWithoutBrowserApis(render)
    assert.deepEqual(errors.map(String), [])
  })
}
