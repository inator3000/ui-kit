import type {
  Equipment,
  EquipmentClient,
  EquipmentConfigField,
  EquipmentDiagnosticEvent,
  EquipmentProviderManifest,
  EquipmentState,
} from '@inator3000/ui-kit/v2'

// An in-memory stand-in for the backend kit's equipment routes, shared by
// the Equipment examples so each can be tried without a server. An
// application passes `createEquipmentClient(api)` from `@inator3000/ui-kit/api`
// instead. Secrets are kept here and never in an answer, as the server does.

const field = (key: string, label: string, extra: Partial<EquipmentConfigField> = {}): EquipmentConfigField => ({
  key, label, type: 'string', help: null, required: false, secret: false, default: null,
  options: [], placeholder: null, minimum: null, maximum: null, max_length: 255, ...extra,
})

export const coffeeProvider: EquipmentProviderManifest = {
  id: 'delonghi.ecam',
  label: 'DeLonghi ECAM (ESPHome)',
  description: 'An ESPHome bridge on the machine’s service port.',
  kind: 'coffee machine',
  fields: [
    field('host', 'Address', { required: true, placeholder: 'coffee.local' }),
    field('port', 'Port', { type: 'integer', default: 6053, minimum: 1, maximum: 65535, max_length: null }),
    field('api_key', 'API encryption key', { secret: true, required: true, help: 'From the device’s YAML (api: encryption: key)' }),
    field('pin', 'Service PIN', { secret: true, help: 'Only for the service menu; brewing works without it.', max_length: 8 }),
    field('cup', 'Default cup', { type: 'select', default: 'mug', max_length: null, options: [{ value: 'espresso', label: 'Espresso' }, { value: 'mug', label: 'Mug' }] }),
    field('auto_off', 'Turn off when idle', { type: 'boolean', default: false, max_length: null }),
  ],
  capabilities: ['brew', 'telemetry'],
  can_test: true,
  extra_config: false,
  stale_after_seconds: 60,
  extensions: {},
}

export const treadmillProvider: EquipmentProviderManifest = {
  id: 'kingsmith',
  label: 'KingSmith treadmill',
  description: 'Over Bluetooth, through the gateway in the same room.',
  kind: 'treadmill',
  fields: [
    field('address', 'Bluetooth address', { required: true, placeholder: 'A4:C1:38:…', max_length: 17 }),
    field('max_speed', 'Speed limit', { type: 'number', default: 6, minimum: 1, maximum: 12, help: 'km/h', max_length: null }),
  ],
  capabilities: ['speed_control', 'telemetry'],
  can_test: true,
  extra_config: false,
  stale_after_seconds: 30,
  extensions: {},
}

export const providers = [coffeeProvider, treadmillProvider]

const ago = (seconds: number) => new Date(Date.now() - seconds * 1000).toISOString()

/** A device answering: ok, fresh. */
export const online = (metrics: EquipmentState['metrics'] = { cups: 12, water: '72 %' }): EquipmentState => ({
  status: 'online', health: 'ok', detail: null, metrics, facts: { Firmware: '1.1.0', Address: 'coffee.local' }, updated_at: ago(2), stale: false,
})

/** A device that stopped answering: an error with a line that says what. */
export const offline = (): EquipmentState => ({
  status: 'offline', health: 'error', detail: 'No answer from office-coffee.local:6053 for 4 minutes', metrics: {}, facts: { Firmware: '1.0.4' }, updated_at: ago(240), stale: false,
})

/** The last state is older than the provider's freshness window. */
export const stale = (): EquipmentState => ({
  status: 'online', health: 'ok', detail: null, metrics: { speed: 0, distance_km: 3.4 }, facts: { Model: 'WalkingPad R2' }, updated_at: ago(95), stale: true,
})

/** One saved device; `config` holds the non-secret settings only. */
export function device(partial: Partial<Equipment> & Pick<Equipment, 'id' | 'name'>): Equipment {
  const provider = providers.find(item => item.id === (partial.provider_id ?? coffeeProvider.id)) ?? coffeeProvider
  return {
    provider_id: provider.id, provider_label: provider.label, provider_available: true, kind: provider.kind,
    notes: null, config: { host: 'coffee.local', port: 6053, cup: 'mug', auto_off: true }, stored_secrets: ['api_key'],
    capabilities: provider.capabilities, can_test: provider.can_test, state: online(), created_at: ago(86400), updated_at: ago(3600),
    ...partial,
  }
}

/** Three devices, one in each state: online, stale, offline. */
export const seeded = (): Equipment[] => [
  device({ id: 'eq-1', name: 'Eletta', notes: 'Kitchen counter, left of the sink.' }),
  device({ id: 'eq-2', name: 'WalkingPad', provider_id: treadmillProvider.id, config: { address: 'A4:C1:38:0B:2E:71', max_speed: 6 }, stored_secrets: [], state: stale() }),
  device({ id: 'eq-3', name: 'Office Magnifica', config: { host: 'office-coffee.local', port: 6053, cup: 'espresso', auto_off: false }, state: offline() }),
]

/** The diagnostics feed of a device, newest first. */
export function events(item: Equipment): EquipmentDiagnosticEvent[] {
  const list: Array<[number, string, string, EquipmentDiagnosticEvent['level'], EquipmentDiagnosticEvent['direction'], string | null]> = [
    [2, 'frame', `State ${item.state.status}`, 'info', 'in', 'd00775'],
    [14, 'frame', 'Telemetry: 12 cups, water 72 %', 'info', 'in', 'd1070c48'],
    [31, 'command', 'Subscribe to state', 'info', 'out', '2000'],
    [32, 'connect', `Connected to ${String(item.config.host ?? item.config.address ?? 'device')}`, 'info', 'internal', null],
    [90, 'warning', 'Reconnecting after a timeout', 'warning', 'internal', null],
  ]
  return list.map(([seconds, kind, summary, level, direction, raw], index) => ({
    id: `e-${list.length - index}`, at: ago(seconds), kind, summary, level, direction, raw_hex: raw,
    data: kind === 'frame' ? { state: item.state.status } : null,
  }))
}

const wait = () => new Promise(resolve => setTimeout(resolve, 400))

/** The client over `seed`; every change stays in this page. */
export function demoClient(seed: Equipment[] = []): EquipmentClient {
  const rows: Equipment[] = seed.map(row => ({ ...row }))
  let next = rows.length + 1
  const secretKeys = (providerId: string) =>
    (providers.find(item => item.id === providerId)?.fields ?? []).filter(item => item.secret).map(item => item.key)
  const split = (providerId: string, config: Record<string, unknown>) => {
    const secrets = secretKeys(providerId)
    const kept: Record<string, unknown> = {}
    const given: string[] = []
    for (const [key, value] of Object.entries(config)) {
      if (!secrets.includes(key)) kept[key] = value
      else if (value !== '' && value !== null && value !== undefined) given.push(key)
    }
    return { kept, given }
  }
  const tested = (state: EquipmentState) => ({
    ok: state.health !== 'error',
    message: state.health === 'error' ? state.detail ?? 'No answer' : `Connected, firmware ${state.facts.Firmware ?? '1.1.0'}`,
    details: { firmware: state.facts.Firmware ?? '1.1.0' },
    state: state.health === 'error' ? null : { ...state, updated_at: new Date().toISOString(), stale: false },
    checked_at: new Date().toISOString(),
  })
  return {
    providers: async () => providers,
    list: async () => rows.map(row => ({ ...row })),
    async create(input) {
      await wait()
      const { kept, given } = split(input.provider_id, input.config)
      const row = device({ id: `eq-${next++}`, name: input.name, provider_id: input.provider_id, notes: input.notes ?? null, config: kept, stored_secrets: given })
      rows.push(row)
      return { ...row }
    },
    async update(id, input) {
      await wait()
      const row = rows.find(item => item.id === id)!
      const { kept, given } = split(row.provider_id, input.config)
      const cleared = input.clear_secrets ?? []
      const stored = [...new Set([...row.stored_secrets.filter(key => !cleared.includes(key)), ...given])]
      Object.assign(row, { name: input.name, notes: input.notes ?? null, config: kept, stored_secrets: stored, updated_at: new Date().toISOString() })
      return { ...row }
    },
    async remove(id) { rows.splice(rows.findIndex(item => item.id === id), 1) },
    async test(id) {
      await wait()
      const row = rows.find(item => item.id === id)!
      const result = tested(row.state)
      if (result.state) row.state = result.state
      return result
    },
    async testDraft() { await wait(); return tested(online()) },
    async diagnostics(id) {
      const row = rows.find(item => item.id === id)!
      const feed = events(row)
      return {
        equipment_id: id, name: row.name, provider_id: row.provider_id, provider_label: row.provider_label, state: row.state,
        freshness: {
          state: row.state.stale ? 'stale' : 'live',
          last_update_at: row.state.updated_at,
          age_seconds: row.state.updated_at ? Math.round((Date.now() - Date.parse(row.state.updated_at)) / 1000) : null,
          stale_after_seconds: providers.find(item => item.id === row.provider_id)?.stale_after_seconds ?? 60,
        },
        events: feed,
        latest_event_id: feed[0]?.id ?? null,
      }
    },
  }
}
