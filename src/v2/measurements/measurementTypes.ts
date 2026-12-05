/** An entity's id (the root's `EntityId`; v2 says `string`). */
type EntityId = string

export interface MeasurementDefinition {
  id: EntityId
  key: string
  name: string
  short_name?: string | null
  value_type: string
  canonical_unit: string
  display_unit: string
  decimals: number
  code_system?: string | null
  code?: string | null
  origin: 'system' | 'provider' | 'user'
  provider_key?: string | null
  target_low?: number | null
  target_high?: number | null
  hidden: boolean
  display_order?: number | null
  editable: boolean
}

export interface MeasurementGroupMember {
  sort_order: number
  is_primary: boolean
  required: boolean
  chart_axis: 'left' | 'right'
  definition: MeasurementDefinition
}

export interface MeasurementGroup {
  id: EntityId
  key: string
  name: string
  kind: 'panel' | 'section'
  chart_mode: 'primary' | 'all'
  code_system?: string | null
  code?: string | null
  origin: 'system' | 'provider' | 'user'
  sort_order: number
  metadata?: Record<string, unknown>
  members: MeasurementGroupMember[]
}

export interface MeasurementValue {
  id: EntityId
  definition_id: EntityId
  key: string
  value: number
  provenance: 'measured' | 'manual' | 'imported' | 'derived'
  algorithm_version?: string | null
  metadata?: Record<string, unknown>
}

export interface MeasurementEvent {
  id: EntityId
  group_id: EntityId
  group_key?: string | null
  measured_at: string
  source: string
  notes?: string | null
  external_id?: string | null
  metadata?: Record<string, unknown>
  created_at?: string | null
  values: MeasurementValue[]
}

export interface MeasurementRepository {
  connected?: boolean
  groups: MeasurementGroup[]
  events: MeasurementEvent[]
}

export type MeasurementDateRangePreset = '7d' | '30d' | '90d' | '1y' | 'all' | 'custom'

export interface MeasurementDateRange {
  dateFrom: string | null
  dateTo: string | null
  preset: MeasurementDateRangePreset
}

export interface MeasurementViewLinkPayload {
  groupId: EntityId
  definitionId: EntityId | null
  dateFrom: string | null
  dateTo: string | null
}

export interface MeasurementMissingTarget {
  kind: 'event' | 'definition'
  id: EntityId
  groupId: EntityId | null
}

export interface MeasurementEventDraft {
  group_id: EntityId
  values: Array<{
    definition_id: EntityId
    value: number
    provenance: 'manual'
  }>
  measured_at: string
  source: string
  notes: string | null
}
