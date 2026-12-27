// The settings form as data: what the wizard edits, what it sends, and how
// the server's refusals map back onto fields. A secret is never in a draft
// from the server: its field starts empty, an empty one is left out of the
// request (the server keeps the stored value), and removing a stored one is
// its own choice (`clearSecrets`).
import { equipmentFailure } from './failure'
import type {
  Equipment,
  EquipmentConfigField,
  EquipmentHealth,
  EquipmentProviderManifest,
  EquipmentState,
} from './types'

export interface EquipmentDraft {
  providerId: string
  name: string
  notes: string
  /** Field key → the control's value. Secret fields hold only what was typed. */
  values: Record<string, unknown>
  /** Stored secrets to remove on save. */
  clearSecrets: string[]
}

function initialValue(field: EquipmentConfigField, equipment: Equipment | null | undefined): unknown {
  if (field.secret) return ''
  const stored = equipment?.config[field.key]
  if (stored !== undefined && stored !== null) return stored
  // A choice and a switch show their default chosen; a typed setting shows
  // it as the placeholder and is left out, so the server applies it.
  if (field.type === 'boolean') return field.default ?? false
  if (field.type === 'select') return field.default ?? null
  if (field.type === 'integer' || field.type === 'number') return null
  return ''
}

/** A draft for a new piece of equipment, or for editing `equipment`. */
export function equipmentDraft(
  manifest: EquipmentProviderManifest,
  equipment?: Equipment | null,
): EquipmentDraft {
  const values: Record<string, unknown> = {}
  if (manifest.extra_config && equipment) {
    // Settings the kit's form does not render stay as they are.
    for (const [key, value] of Object.entries(equipment.config)) values[key] = value
  }
  for (const field of manifest.fields) values[field.key] = initialValue(field, equipment)
  return {
    providerId: manifest.id,
    name: equipment?.name ?? '',
    notes: equipment?.notes ?? '',
    values,
    clearSecrets: [],
  }
}

function blank(value: unknown): boolean {
  return value === null || value === undefined || (typeof value === 'string' && !value.trim())
}

/**
 * The `config` to send for `draft`: a blank setting is left out (the server
 * applies its default or keeps the stored secret), text is trimmed.
 */
export function equipmentConfigPayload(
  manifest: EquipmentProviderManifest,
  draft: EquipmentDraft,
): Record<string, unknown> {
  const fields = new Map(manifest.fields.map(field => [field.key, field]))
  const config: Record<string, unknown> = {}
  for (const [key, value] of Object.entries(draft.values)) {
    const field = fields.get(key)
    if (!field) {
      if (manifest.extra_config) config[key] = value
      continue
    }
    if (field.secret && draft.clearSecrets.includes(key)) continue
    if (blank(value)) continue
    config[key] = typeof value === 'string' ? value.trim() : value
  }
  return config
}

/** The secret fields a draft would remove (only stored ones). */
export function equipmentClearedSecrets(draft: EquipmentDraft, equipment?: Equipment | null): string[] {
  const stored = new Set(equipment?.stored_secrets ?? [])
  return draft.clearSecrets.filter(key => stored.has(key))
}

/**
 * What a client can check before sending: required settings that are empty
 * (a stored secret counts) and numbers out of bounds. The server checks
 * again and has the last word.
 */
export function equipmentDraftProblems(
  manifest: EquipmentProviderManifest,
  draft: EquipmentDraft,
  equipment?: Equipment | null,
): Record<string, string> {
  const problems: Record<string, string> = {}
  const stored = new Set(equipment?.stored_secrets ?? [])
  for (const field of manifest.fields) {
    const value = draft.values[field.key]
    const kept = field.secret && stored.has(field.key) && !draft.clearSecrets.includes(field.key)
    if (field.required && blank(value) && !kept && field.default === null) {
      problems[field.key] = 'Required'
      continue
    }
    if (typeof value === 'number') {
      if (field.minimum !== null && value < field.minimum) problems[field.key] = `Must be at least ${field.minimum}`
      else if (field.maximum !== null && value > field.maximum) problems[field.key] = `Must be at most ${field.maximum}`
    }
  }
  return problems
}

function record(value: unknown): Record<string, unknown> | null {
  return value !== null && typeof value === 'object' && !Array.isArray(value)
    ? value as Record<string, unknown>
    : null
}

export interface EquipmentErrorFields {
  /** The server's message, or the error's own. */
  message: string | null
  /** Setting key → what is wrong with it (`equipment.config_invalid`). */
  fields: Record<string, string>
  /** backend-kit's `detail.code`, when the body had one. */
  code: string | null
}

/**
 * The settings the server refused, from backend-kit's body
 * (`{detail: {code, message, fields}}`) on the error the client threw
 * (ui-kit's `ApiError` keeps it as `body`).
 */
export function equipmentErrorFields(error: unknown): EquipmentErrorFields {
  const body = record(record(error)?.body)
  const detail = record(body?.detail)
  const fields: Record<string, string> = {}
  for (const [key, value] of Object.entries(record(detail?.fields) ?? {})) {
    if (typeof value === 'string') fields[key] = value
  }
  const message = typeof detail?.message === 'string'
    ? detail.message
    : equipmentFailure(error, '') || null
  return { message, fields, code: typeof detail?.code === 'string' ? detail.code : null }
}

export type EquipmentTone = 'success' | 'warning' | 'danger' | 'neutral'

const HEALTH_TONES: Record<EquipmentHealth, EquipmentTone> = {
  ok: 'success',
  warning: 'warning',
  error: 'danger',
  unknown: 'neutral',
}

/** How a state is coloured: by its health; a stale good state is a warning. */
export function equipmentTone(state: Pick<EquipmentState, 'health' | 'stale'>): EquipmentTone {
  const tone = HEALTH_TONES[state.health] ?? 'neutral'
  return state.stale && tone === 'success' ? 'warning' : tone
}

/** An id ("speed_control", "connection_test") as words: "Speed control". */
export function humanize(value: string): string {
  const words = value.replaceAll('_', ' ').trim()
  return words ? words[0]!.toUpperCase() + words.slice(1) : value
}

const CAPABILITY_LABELS: Record<string, string> = {
  telemetry: 'Live data',
  start: 'Start',
  stop: 'Stop',
  speed_control: 'Speed control',
}

/** A capability as a person reads it; one this build does not know is spelled out. */
export function capabilityLabel(capability: string): string {
  return CAPABILITY_LABELS[capability] ?? humanize(capability)
}
