import type {
  MeasurementEvent,
  MeasurementGroup,
} from './measurementTypes'

export type MeasurementChartAxis = 'left' | 'right'

export interface MeasurementImportDateOnlyMetadata {
  datePrecision: 'date'
  measuredOn: string
  measuredAtRaw: string | null
}

/** Preserve the source's calendar precision while the technical timestamp orders events. */
export function measurementImportDateOnlyMetadata(event: MeasurementEvent): MeasurementImportDateOnlyMetadata | null {
  const metadata = event.metadata?.measurement_import
  if (!metadata || typeof metadata !== 'object' || Array.isArray(metadata)) return null
  const value = metadata as Record<string, unknown>
  if (value.date_precision !== 'date' || typeof value.measured_on !== 'string' || !/^\d{4}-\d{2}-\d{2}$/.test(value.measured_on)) {
    return null
  }
  return {
    datePrecision: 'date',
    measuredOn: value.measured_on,
    measuredAtRaw: typeof value.measured_at_raw === 'string' ? value.measured_at_raw : null,
  }
}

/**
 * Date-only imports use a calendar coordinate instead of their reviewed
 * technical timestamp. Browser-local noon keeps the source calendar date
 * stable when axis labels are rendered; measured_at remains the event ordering
 * and tie-break value.
 */
export function measurementEventChartTimestamp(event: MeasurementEvent): number {
  const importedDate = measurementImportDateOnlyMetadata(event)
  if (!importedDate) return Date.parse(event.measured_at)
  const [year, month, day] = importedDate.measuredOn.split('-').map(Number)
  const calendarDate = new Date(0)
  calendarDate.setFullYear(year, month - 1, day)
  calendarDate.setHours(12, 0, 0, 0)
  return calendarDate.getTime()
}

export function measurementChartDateOptions(
  span: number,
  containsDateOnly: boolean,
): Intl.DateTimeFormatOptions {
  if (span > 86_400_000 * 540) return { month: 'short', year: 'numeric' }
  if (span > 86_400_000 * 2) {
    return { day: 'numeric', month: 'short', year: span > 86_400_000 * 300 ? '2-digit' : undefined }
  }
  return containsDateOnly
    ? { day: 'numeric', month: 'short' }
    : { day: 'numeric', month: 'short', hour: '2-digit', minute: '2-digit' }
}

/**
 * Native events always remain visible in their own group. An event owned by a
 * different group is projected only when it contains every definition the
 * destination group requires. This lets shared definitions participate in
 * composite captures without making partial captures look like full panels.
 */
export function measurementEventSatisfiesGroup(event: MeasurementEvent, group: MeasurementGroup) {
  const requiredDefinitionIds = group.members
    .filter((member) => member.required)
    .map((member) => member.definition.id)
  if (!requiredDefinitionIds.length) return true
  const eventDefinitionIds = new Set(event.values.map((value) => value.definition_id))
  return requiredDefinitionIds.every((definitionId) => eventDefinitionIds.has(definitionId))
}

export function measurementEventBelongsToGroup(event: MeasurementEvent, group: MeasurementGroup) {
  if (event.group_id === group.id) return true
  const hasRequiredMembers = group.members.some((member) => member.required)
  return hasRequiredMembers && measurementEventSatisfiesGroup(event, group)
}

export function measurementEventsForGroup(events: MeasurementEvent[], group: MeasurementGroup | null) {
  if (!group) return []
  return events
    .filter((event) => measurementEventBelongsToGroup(event, group))
    .sort((a, b) => a.measured_at.localeCompare(b.measured_at))
}

export function latestMeasurementSnapshot(
  events: MeasurementEvent[],
  group: MeasurementGroup,
  definitionIds: string[],
) {
  return [...measurementEventsForGroup(events, group)]
    .reverse()
    .find((event) => measurementEventSatisfiesGroup(event, group)
      && definitionIds.some((definitionId) => event.values.some((value) => value.definition_id === definitionId)))
    ?? null
}

export function measurementGroupVisibleOptionalKeys(group: MeasurementGroup | null) {
  const keys = group?.metadata?.entry_visible_optional_keys
  return Array.isArray(keys)
    ? keys.filter((key): key is string => typeof key === 'string' && key.length > 0)
    : []
}

function niceStep(raw: number) {
  if (!Number.isFinite(raw) || raw <= 0) return 1
  const magnitude = 10 ** Math.floor(Math.log10(raw))
  const fraction = raw / magnitude
  return (fraction <= 1 ? 1 : fraction <= 2 ? 2 : fraction <= 2.5 ? 2.5 : fraction <= 5 ? 5 : 10) * magnitude
}

function tickDecimals(step: number) {
  for (let decimals = 0; decimals <= 4; decimals += 1) {
    if (Math.abs(step * 10 ** decimals - Math.round(step * 10 ** decimals)) < 1e-7) return decimals
  }
  return 4
}

export interface MeasurementAxisScale {
  min: number
  max: number
  ticks: Array<{ y: number; label: string }>
  y: (value: number) => number
}

/** Build one independent Y domain. Call once per chart axis. */
export function buildMeasurementAxisScale(values: number[], top: number, bottom: number): MeasurementAxisScale | null {
  const finiteValues = values.filter(Number.isFinite)
  if (!finiteValues.length) return null
  const dataMin = Math.min(...finiteValues)
  const dataMax = Math.max(...finiteValues)
  const spread = dataMax - dataMin || Math.max(Math.abs(dataMax) * 0.08, 1)
  const step = niceStep((spread * 1.24) / 4)
  const min = Math.floor((dataMin - spread * 0.12) / step) * step
  const max = Math.ceil((dataMax + spread * 0.12) / step) * step
  const range = max - min || 1
  const y = (value: number) => bottom - ((value - min) / range) * (bottom - top)
  const decimals = tickDecimals(step)
  const ticks = Array.from({ length: Math.round(range / step) + 1 }, (_, index) => {
    const value = min + step * index
    return { y: y(value), label: value.toFixed(decimals) }
  })
  return { min, max, ticks, y }
}
