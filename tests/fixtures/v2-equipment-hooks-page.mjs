// An EquipmentPage with an application's hooks, for v2-equipment-hooks.test.mjs
// (mounted by v2-equipment-hooks.mjs and v2-equipment-hooks-single.mjs):
// a provider that needs a gateway first, a device without settings ("Add"),
// a device address the application picks in its own control before the
// provider's settings (and checks itself), a gateway without diagnostics,
// and a person who may not change secrets (`window.fixture.setSecrets(false)`).
import { createApp, h, reactive, ref } from 'vue'
import { EquipmentPage, Toaster } from '../../dist/v2.js'

const field = (key, label, extra = {}) => ({
  key, label, type: 'string', help: null, required: false, secret: false, default: null,
  options: [], placeholder: null, minimum: null, maximum: null, max_length: 255, ...extra,
})
const manifest = (id, label, kind, fields, extra = {}) => ({
  id, label, description: `${label} description`, kind, fields, capabilities: [], can_test: false,
  extra_config: false, stale_after_seconds: 60, extensions: {}, ...extra,
})

const allProviders = [
  manifest('gateway', 'Bluetooth proxy', 'bluetooth proxy', [
    field('host', 'Host or IP', { required: true }),
    field('noise_psk', 'Noise PSK', { secret: true }),
  ]),
  manifest('treadmill', 'KingSmith treadmill', 'treadmill', [
    field('unlock_key', 'Unlock key', { secret: true }),
  ], { extra_config: true }),
  manifest('manual', 'Manual equipment', 'custom', []),
]
let providers = allProviders

const unknown = () => ({ status: 'unknown', health: 'unknown', detail: null, metrics: {}, facts: {}, updated_at: null, stale: false })
const rows = reactive([])
const calls = []
const gateways = ref(0)
const secrets = ref(true)
let next = 1

const view = row => ({ ...row, state: unknown() })
const client = {
  async providers() { return providers },
  async list() { return rows.map(view) },
  async create(input) {
    calls.push(['create', JSON.parse(JSON.stringify(input))])
    const provider = providers.find(item => item.id === input.provider_id)
    const row = {
      id: `eq-${next++}`, provider_id: provider.id, provider_label: provider.label, provider_available: true,
      kind: provider.kind, name: input.name, notes: input.notes ?? null, config: { ...input.config },
      stored_secrets: [], capabilities: [], can_test: false, created_at: null, updated_at: null,
    }
    if (provider.id === 'gateway') gateways.value += 1
    rows.push(row)
    return view(row)
  },
  async update(id, input) {
    calls.push(['update', id, JSON.parse(JSON.stringify(input))])
    const row = rows.find(item => item.id === id)
    Object.assign(row, { name: input.name, notes: input.notes ?? null, config: { ...input.config } })
    return view(row)
  },
  async remove(id) { rows.splice(rows.findIndex(item => item.id === id), 1) },
  async test() { throw new Error('not used') },
  async diagnostics(id) {
    calls.push(['diagnostics', id])
    return { equipment_id: id, name: '', provider_id: '', provider_label: null, state: unknown(), freshness: { state: 'never', last_update_at: null, age_seconds: null, stale_after_seconds: 60 }, events: [], latest_event_id: null }
  },
}

window.fixture = {
  calls,
  rows,
  setSecrets(value) { secrets.value = value },
  /** The gateway's Noise PSK becomes a required setting. */
  requirePsk() { allProviders[0].fields.find(item => item.key === 'noise_psk').required = true },
}

// The application's own device picker: an address field it renders before the
// provider's settings and checks itself.
const AddressPicker = {
  props: ['draft', 'problems'],
  setup(props) {
    return () => h('label', { 'data-app-address': '' }, [
      'Device address',
      h('input', {
        value: props.draft.values.address ?? '',
        onInput: event => { props.draft.values.address = event.target.value },
      }),
      props.problems.address ? h('span', { 'data-app-problem': '' }, props.problems.address) : null,
    ])
  },
}

/** Mount the page; `only` keeps those providers (an application with a single one). */
export function mountHooksPage({ only } = {}) {
  if (only) providers = allProviders.filter(item => only.includes(item.id))
  createApp({
    render: () => h('div', { style: { padding: '16px', minHeight: '100vh' } }, [
      h(EquipmentPage, {
        client,
        appName: 'Fitnessinator',
        choiceBlocked: item => (item.id === 'treadmill' && gateways.value === 0 ? 'Add gateway first' : null),
        choiceAction: item => (item.id === 'manual' ? 'Add' : 'Configure'),
        draftProblems: (item, draft) => (item.id === 'treadmill' && !String(draft.values.address ?? '').trim()
          ? { address: 'Choose a device' }
          : {}),
        hasDiagnostics: item => item.provider_id !== 'gateway',
        canChangeSecrets: secrets.value,
      }, {
        'wizard-before-fields': scope => (scope.manifest.id === 'treadmill' ? h(AddressPicker, { draft: scope.draft, problems: scope.problems }) : null),
      }),
      h(Toaster),
    ]),
  }).mount('#app')
}
