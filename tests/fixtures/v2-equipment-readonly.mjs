// An EquipmentPage for v2-equipment-readonly.test.mjs: `readonly` and the
// client's answers are switched by the test (`window.fixture`), and an
// application's slot fills in a default as the Configure form appears.
import { createApp, defineComponent, h, ref } from 'vue'
import { ApiError, EquipmentPage, Toaster } from '../../dist/v2.js'

const provider = {
  id: 'treadmill', label: 'KingSmith treadmill', description: '', kind: 'treadmill', fields: [],
  capabilities: [], can_test: true, extra_config: true, stale_after_seconds: 60, extensions: {},
}
const state = () => ({ status: 'online', health: 'ok', detail: null, metrics: {}, facts: {}, updated_at: null, stale: false })
const row = () => ({
  id: 'eq-1', provider_id: 'treadmill', provider_label: provider.label, provider_available: true, kind: 'treadmill',
  name: 'Walking pad', notes: null, config: { address: 'AA:BB' }, stored_secrets: [], capabilities: [], can_test: true,
  created_at: null, updated_at: null, state: state(),
})

const refused = (status, detail) => new ApiError(new Response('', { status }), detail, { detail }, 'GET')
const failures = {
  network: () => new TypeError('Failed to fetch'),
  broken: () => refused(500, 'relation "equipment" does not exist'),
  bridge: () => refused(503, 'The bridge is offline'),
}
let failing = null
let rows = [row()]
const answer = value => { if (failing) throw failures[failing](); return value }
const client = {
  async providers() { return answer([provider]) },
  async list() { return answer(rows) },
  async test() { return answer({ ok: true, message: 'Connected' }) },
  async diagnostics(id) {
    return {
      equipment_id: id, provider_id: 'treadmill', provider_label: provider.label, state: state(), events: [], latest_event_id: null,
      freshness: { state: 'fresh', last_update_at: null, stale_after_seconds: 60 },
    }
  },
}

// Writes the device name the stored settings lack, as fitnessinator3000's does.
const Defaults = defineComponent({
  props: { draft: { type: Object, required: true } },
  setup(props) {
    if (!props.draft.values.device_name) props.draft.values.device_name = 'KingSmith treadmill'
    return () => h('p', 'Bluetooth')
  },
})

const readonly = ref(false)
const shown = ref(0)
createApp({
  setup: () => () => [
    shown.value ? h(EquipmentPage, { key: shown.value, client, readonly: readonly.value }, {
      'wizard-before-fields': scope => h(Defaults, { draft: scope.draft }),
    }) : null,
    h(Toaster),
  ],
}).mount('#app')

window.fixture = {
  open(options = {}) {
    readonly.value = options.readonly ?? false
    failing = options.failing ?? null
    rows = options.empty ? [] : [row()]
    shown.value += 1
  },
  fail(kind) { failing = kind },
}
