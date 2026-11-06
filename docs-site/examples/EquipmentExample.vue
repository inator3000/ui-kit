<script setup lang="ts">
import { EquipmentPage, type Equipment, type EquipmentClient, type EquipmentProviderManifest, type EquipmentState } from '@inator/ui-kit/v2'

// The page on an in-memory stand-in for the backend kit's routes, so it can
// be tried without a server: an application passes `createEquipmentClient(api)`.
const providers: EquipmentProviderManifest[] = [{
  id: 'delonghi.ecam',
  label: 'DeLonghi ECAM (ESPHome)',
  description: 'An ESPHome bridge on the machine’s service port.',
  kind: 'coffee machine',
  fields: [
    { key: 'host', label: 'Address', type: 'string', help: null, required: true, secret: false, default: null, options: [], placeholder: 'coffee.local', minimum: null, maximum: null, max_length: null },
    { key: 'port', label: 'Port', type: 'integer', help: null, required: false, secret: false, default: 6053, options: [], placeholder: null, minimum: 1, maximum: 65535, max_length: null },
    { key: 'api_key', label: 'API encryption key', type: 'string', help: 'From the device’s YAML (api: encryption: key)', required: true, secret: true, default: null, options: [], placeholder: null, minimum: null, maximum: null, max_length: null },
  ],
  capabilities: ['brew', 'telemetry'],
  can_test: true,
  extra_config: false,
  stale_after_seconds: 60,
  extensions: {},
}]
const ready = (): EquipmentState => ({ status: 'ready', health: 'ok', detail: null, metrics: { cups: 12 }, facts: { Firmware: '1.1.0' }, updated_at: new Date().toISOString(), stale: false })
const rows: Equipment[] = []
let next = 1
const wait = () => new Promise(resolve => setTimeout(resolve, 400))
const tested = () => ({ ok: true, message: 'Connected, firmware 1.1.0', details: { firmware: '1.1.0' }, state: ready(), checked_at: new Date().toISOString() })

const client: EquipmentClient = {
  providers: async () => providers,
  list: async () => rows.map(row => ({ ...row })),
  async create(input) {
    await wait()
    const { api_key: key, ...config } = input.config
    const row: Equipment = {
      id: `eq-${next++}`, provider_id: input.provider_id, provider_label: providers[0]!.label, provider_available: true,
      kind: 'coffee machine', name: input.name, notes: input.notes ?? null, config, stored_secrets: key ? ['api_key'] : [],
      capabilities: ['brew', 'telemetry'], can_test: true, state: ready(), created_at: null, updated_at: null,
    }
    rows.push(row)
    return { ...row }
  },
  async update(id, input) {
    await wait()
    const row = rows.find(item => item.id === id)!
    const { api_key: _, ...config } = input.config
    Object.assign(row, { name: input.name, notes: input.notes ?? null, config })
    return { ...row }
  },
  async remove(id) { rows.splice(rows.findIndex(item => item.id === id), 1) },
  async test() { await wait(); return tested() },
  async testDraft() { await wait(); return tested() },
  async diagnostics(id) {
    const row = rows.find(item => item.id === id)!
    return {
      equipment_id: id, name: row.name, provider_id: row.provider_id, provider_label: row.provider_label, state: row.state,
      freshness: { state: 'live', last_update_at: row.state.updated_at, age_seconds: 1, stale_after_seconds: 60 },
      events: [{ id: 'e-1', at: new Date().toISOString(), kind: 'frame', summary: 'State ready', level: 'info', direction: 'in', data: { state: 'ready' }, raw_hex: 'd00775' }],
      latest_event_id: 'e-1',
    }
  },
}
</script>

<template>
  <EquipmentPage :client="client" app-name="Cookinator" note="Offline equipment never blocks cooking." />
</template>
