// An EquipmentPage over an in-memory EquipmentClient, for v2-equipment.test.mjs.
// The client answers as backend-kit's equipment routes do: secrets are kept
// on the "server" (`secrets`) and never in an answer, a secret left out of
// an update is kept, `clear_secrets` removes one, a refused setting comes
// back as `{detail: {code, message, fields}}` on the thrown error. Every
// call is logged; the test pushes status and diagnostics frames.
import { createApp, h, reactive } from 'vue'
import { EquipmentPage, Toaster } from '../../dist/v2.js'

const field = (key, label, extra = {}) => ({
  key, label, type: 'string', help: null, required: false, secret: false, default: null,
  options: [], placeholder: null, minimum: null, maximum: null, max_length: 255, ...extra,
})

const providers = [
  {
    id: 'delonghi.ecam',
    label: 'DeLonghi ECAM (ESPHome)',
    description: 'An ESPHome bridge on the machine’s service port.',
    kind: 'coffee machine',
    fields: [
      field('host', 'Address', { required: true, placeholder: 'coffee.local' }),
      field('port', 'Port', { type: 'integer', default: 6053, minimum: 1, maximum: 65535, max_length: null }),
      field('api_key', 'API encryption key', { secret: true, required: true, help: 'From the device’s YAML' }),
      field('cup', 'Default cup', { type: 'select', default: 'mug', max_length: null, options: [{ value: 'espresso', label: 'Espresso' }, { value: 'mug', label: 'Mug' }] }),
      field('auto_off', 'Turn off when idle', { type: 'boolean', default: false, max_length: null }),
    ],
    capabilities: ['brew', 'telemetry'],
    can_test: true,
    extra_config: false,
    stale_after_seconds: 60,
    extensions: {},
  },
  {
    id: 'kingsmith',
    label: 'KingSmith treadmill',
    description: '',
    kind: 'treadmill',
    fields: [
      field('address', 'Bluetooth address', { required: true }),
      field('unlock_key', 'Unlock key', { secret: true }),
    ],
    capabilities: ['speed_control'],
    can_test: false,
    extra_config: false,
    stale_after_seconds: 30,
    extensions: {},
  },
]

const unknown = () => ({ status: 'unknown', health: 'unknown', detail: null, metrics: {}, facts: {}, updated_at: null, stale: false })
const rows = reactive([])
const secrets = {}
const calls = []
const streams = { status: [], diagnostics: [] }
let next = 1

function refused(fields, message = 'Some settings are not valid') {
  return Object.assign(new Error(message), { body: { detail: { code: 'equipment.config_invalid', message, fields } } })
}

function split(manifest, config, stored = {}, clear = []) {
  const kept = { ...stored }
  const settings = {}
  for (const item of manifest.fields) {
    const value = config[item.key]
    if (item.secret) {
      if (clear.includes(item.key)) delete kept[item.key]
      if (typeof value === 'string' && value) kept[item.key] = value
    } else if (value !== undefined) settings[item.key] = value
    else if (item.default !== null) settings[item.key] = item.default
  }
  const missing = manifest.fields.filter(item => item.required && (item.secret ? !kept[item.key] : settings[item.key] === undefined))
  if (missing.length) throw refused(Object.fromEntries(missing.map(item => [item.key, 'Required'])))
  if (settings.host === 'refuse.example') throw refused({ host: 'No device answers at this address' })
  return { settings, kept }
}

function view(row) {
  return JSON.parse(JSON.stringify({ ...row, stored_secrets: Object.keys(secrets[row.id] ?? {}).sort() }))
}

const client = {
  async providers() { calls.push(['providers']); return providers },
  async list() { calls.push(['list']); return rows.map(view) },
  async create(input) {
    calls.push(['create', JSON.parse(JSON.stringify(input))])
    const manifest = providers.find(item => item.id === input.provider_id)
    const { settings, kept } = split(manifest, input.config)
    const row = {
      id: `eq-${next++}`, provider_id: manifest.id, provider_label: manifest.label, provider_available: true,
      kind: manifest.kind, name: input.name, notes: input.notes ?? null, config: settings,
      capabilities: manifest.capabilities, can_test: manifest.can_test, state: unknown(), created_at: null, updated_at: null,
    }
    rows.push(row)
    secrets[row.id] = kept
    return view(row)
  },
  async update(id, input) {
    calls.push(['update', id, JSON.parse(JSON.stringify(input))])
    const row = rows.find(item => item.id === id)
    const manifest = providers.find(item => item.id === row.provider_id)
    const { settings, kept } = split(manifest, input.config, secrets[id], input.clear_secrets ?? [])
    Object.assign(row, { name: input.name, notes: input.notes ?? null, config: settings })
    secrets[id] = kept
    return view(row)
  },
  async remove(id) {
    calls.push(['remove', id])
    rows.splice(rows.findIndex(item => item.id === id), 1)
  },
  async test(id) {
    calls.push(['test', id])
    return { ok: true, message: 'Connected, firmware 1.4', details: { firmware: '1.4' }, state: { ...unknown(), status: 'ready', health: 'ok' }, checked_at: new Date().toISOString() }
  },
  async testDraft(input) {
    calls.push(['testDraft', JSON.parse(JSON.stringify(input))])
    const manifest = providers.find(item => item.id === input.provider_id)
    const stored = input.equipment_id ? secrets[input.equipment_id] : {}
    split(manifest, input.config, stored, input.clear_secrets ?? [])
    return { ok: input.config.host !== 'down.example', message: input.config.host === 'down.example' ? 'No answer' : 'Connected', details: {}, state: null, checked_at: new Date().toISOString() }
  },
  async diagnostics(id, options = {}) {
    calls.push(['diagnostics', id, options.after ?? null])
    const row = rows.find(item => item.id === id)
    return {
      equipment_id: id, name: row.name, provider_id: row.provider_id, provider_label: row.provider_label,
      state: { ...row.state, metrics: { progress: 40, water_ml: 120 }, facts: { Firmware: '1.1.0' } },
      freshness: { state: 'live', last_update_at: new Date().toISOString(), age_seconds: 1, stale_after_seconds: 60 },
      events: options.after ? [] : [
        { id: 'e-2', at: new Date().toISOString(), kind: 'frame', summary: 'State ready', level: 'info', direction: 'in', data: { state: 'ready' }, raw_hex: 'd00775' },
        { id: 'e-1', at: new Date().toISOString(), kind: 'connection', summary: 'Connected', level: 'info', direction: 'internal', data: null, raw_hex: null },
      ],
      latest_event_id: options.after ?? 'e-2',
    }
  },
  streamDiagnostics(id, after, handlers) {
    calls.push(['streamDiagnostics', id, after])
    const entry = { id, handlers, open: true }
    streams.diagnostics.push(entry)
    handlers.onConnectionChange?.(true)
    return () => { entry.open = false }
  },
  streamStatus(handlers) {
    calls.push(['streamStatus'])
    const entry = { handlers, open: true }
    streams.status.push(entry)
    return () => { entry.open = false }
  },
}

window.fixture = {
  calls,
  secrets,
  rows,
  pushStatus(items) {
    for (const stream of streams.status.filter(entry => entry.open)) stream.handlers.onFrame({ items })
  },
  /** The server ended the diagnostics stream for good (a `revoked` event). */
  endDiagnostics(message) {
    for (const stream of streams.diagnostics.filter(entry => entry.open)) {
      stream.open = false
      stream.handlers.onError?.(message)
    }
  },
  pushDiagnostics(frame) {
    for (const stream of streams.diagnostics.filter(entry => entry.open)) stream.handlers.onFrame(frame)
  },
  /** Equipment added in another tab: on the server, not yet on the page. */
  addElsewhere(name, state = unknown()) {
    const manifest = providers[0]
    const row = {
      id: `eq-elsewhere-${rows.length}`, provider_id: manifest.id, provider_label: manifest.label, provider_available: true,
      kind: manifest.kind, name, notes: null, config: { host: 'other.local' },
      capabilities: manifest.capabilities, can_test: manifest.can_test, state, created_at: null, updated_at: null,
    }
    rows.push(row)
    return row.id
  },
  removeElsewhere(id) {
    rows.splice(rows.findIndex(item => item.id === id), 1)
  },
  openStreams: () => ({
    status: streams.status.filter(entry => entry.open).length,
    diagnostics: streams.diagnostics.filter(entry => entry.open).length,
  }),
}

createApp({
  render: () => h('div', { style: { padding: '16px', minHeight: '100vh', background: 'var(--color-surface-0)', color: 'var(--color-text)' } }, [
    h(EquipmentPage, { client, appName: 'Cookinator', note: 'Offline equipment never blocks cooking.' }),
    h(Toaster),
  ]),
}).mount('#app')
