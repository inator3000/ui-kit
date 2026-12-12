// The wire shapes of backend-kit's equipment routes (inator_backend_kit.equipment,
// its docs/equipment.md), and the client the v2 Equipment components call. v2
// does not reach the network itself: an application passes an
// `EquipmentClient`, usually `createEquipmentClient(client)` from
// `@inator3000/ui-kit/api`.

export type EquipmentId = string

export type EquipmentFieldType = 'string' | 'text' | 'integer' | 'number' | 'boolean' | 'select'
export type EquipmentFieldValue = string | number | boolean

export interface EquipmentFieldOption {
  value: string
  label: string
}

/** One setting of a provider's form. A `secret` one is never sent back by the server. */
export interface EquipmentConfigField {
  key: string
  label: string
  type: EquipmentFieldType
  help: string | null
  required: boolean
  secret: boolean
  default: EquipmentFieldValue | null
  options: EquipmentFieldOption[]
  placeholder: string | null
  minimum: number | null
  maximum: number | null
  max_length: number | null
}

export interface EquipmentProviderManifest {
  id: string
  label: string
  description: string
  /** What the device is ("coffee machine", "treadmill"): the card picks its icon by it. */
  kind: string
  fields: EquipmentConfigField[]
  capabilities: string[]
  can_test: boolean
  /** Settings outside `fields` are the application's to render; the forms keep them as they are. */
  extra_config: boolean
  stale_after_seconds: number
  extensions: Record<string, unknown>
}

export type EquipmentHealth = 'ok' | 'warning' | 'error' | 'unknown'
export type EquipmentMetricValue = string | number | boolean | null

export interface EquipmentState {
  /** The word shown: "online", "brewing", "unknown". */
  status: string
  health: EquipmentHealth
  detail: string | null
  metrics: Record<string, EquipmentMetricValue>
  facts: Record<string, string>
  updated_at: string | null
  /** Older than the provider's freshness window. */
  stale: boolean
}

export interface Equipment {
  id: EquipmentId
  provider_id: string
  provider_label: string | null
  provider_available: boolean
  kind: string | null
  name: string
  notes: string | null
  /** The non-secret settings. */
  config: Record<string, unknown>
  /** Keys of the secret settings that have a stored value. */
  stored_secrets: string[]
  capabilities: string[]
  can_test: boolean
  state: EquipmentState
  created_at: string | null
  updated_at: string | null
}

export interface EquipmentConnectionTest {
  ok: boolean
  message: string
  details: Record<string, EquipmentMetricValue>
  state: EquipmentState | null
  checked_at: string
}

export interface EquipmentDiagnosticEvent {
  id: string
  at: string
  kind: string
  summary: string
  level: 'info' | 'warning' | 'error'
  direction: 'in' | 'out' | 'internal'
  data: Record<string, unknown> | null
  raw_hex: string | null
}

export interface EquipmentFreshness {
  state: 'live' | 'stale' | 'never'
  last_update_at: string | null
  age_seconds: number | null
  stale_after_seconds: number
}

export interface EquipmentDiagnostics {
  equipment_id: EquipmentId
  name: string
  provider_id: string
  provider_label: string | null
  state: EquipmentState
  freshness: EquipmentFreshness
  /** Newest first. In a stream frame: only the events not sent before on that stream. */
  events: EquipmentDiagnosticEvent[]
  latest_event_id: string | null
}

export interface EquipmentStatusItem {
  id: EquipmentId
  state: EquipmentState
}

export interface EquipmentCreateInput {
  provider_id: string
  name: string
  notes?: string | null
  config: Record<string, unknown>
}

export interface EquipmentUpdateInput {
  name: string
  notes?: string | null
  /** A secret setting left out keeps its stored value. */
  config: Record<string, unknown>
  /** Secret settings whose stored value is removed. */
  clear_secrets?: string[]
}

export interface EquipmentDraftTestInput {
  provider_id: string
  config: Record<string, unknown>
  /** Saved equipment whose stored secrets fill the ones left out. */
  equipment_id?: EquipmentId | null
  clear_secrets?: string[]
}

export interface EquipmentStreamHandlers<T> {
  onFrame: (frame: T) => void
  onConnectionChange?: (connected: boolean) => void
  /** The stream ended for good (a refusal); the message says why. */
  onError?: (message: string) => void
}

/** Stops a stream. */
export type EquipmentStreamStop = () => void

/**
 * What the Equipment components need from the server. Each method rejects
 * with the application's error; `equipmentErrorFields` reads the settings
 * the server refused from backend-kit's body. Without the stream methods
 * the components poll.
 */
export interface EquipmentClient {
  providers(): Promise<EquipmentProviderManifest[]>
  list(): Promise<Equipment[]>
  create(input: EquipmentCreateInput): Promise<Equipment>
  update(id: EquipmentId, input: EquipmentUpdateInput): Promise<Equipment>
  remove(id: EquipmentId): Promise<void>
  test(id: EquipmentId): Promise<EquipmentConnectionTest>
  testDraft(input: EquipmentDraftTestInput): Promise<EquipmentConnectionTest>
  diagnostics(id: EquipmentId, options?: { after?: string | null, limit?: number }): Promise<EquipmentDiagnostics>
  streamDiagnostics?(
    id: EquipmentId,
    after: string | null,
    handlers: EquipmentStreamHandlers<EquipmentDiagnostics>,
  ): EquipmentStreamStop
  streamStatus?(handlers: EquipmentStreamHandlers<{ items: EquipmentStatusItem[] }>): EquipmentStreamStop
}
