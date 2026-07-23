import type {
  MeasurementDateRangePreset,
  MeasurementEvent,
  MeasurementGroup,
} from './measurementTypes'

export type MeasurementChartAxis = 'left' | 'right'

export interface MeasurementImportDateOnlyMetadata {
  datePrecision: 'date'
  measuredOn: string
  measuredAtRaw: string | null
}

const measurementTimeZoneAliases: Readonly<Record<string, string>> = {
  'Europe/Kiev': 'Europe/Kyiv',
}

/**
 * Browsers can still expose the retired Europe/Kiev identifier even when
 * their Intl implementation accepts Europe/Kyiv. Keep shared chart state on
 * the current IANA identifier so hosts can safely reuse it in API URLs.
 */
export function canonicalMeasurementTimeZone(timeZone: string): string {
  return measurementTimeZoneAliases[timeZone] ?? timeZone
}

/** Preserve the source's calendar precision while the technical timestamp orders events. */
export function measurementImportDateOnlyMetadata(event: MeasurementEvent): MeasurementImportDateOnlyMetadata | null {
  const metadata = event.metadata?.measurement_import
  if (!metadata || typeof metadata !== 'object' || Array.isArray(metadata)) return null
  const value = metadata as Record<string, unknown>
  if (value.date_precision !== 'date'
    || typeof value.measured_on !== 'string'
    || measurementDateKeyTimestamp(value.measured_on, false, 'UTC') === null) {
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
 * technical timestamp. Noon in the requested IANA zone keeps the source
 * calendar date stable when axis labels are rendered; measured_at remains the
 * event ordering and tie-break value.
 */
function defaultMeasurementTimeZone() {
  return canonicalMeasurementTimeZone(Intl.DateTimeFormat().resolvedOptions().timeZone || 'UTC')
}

function zonedDateTimeTimestamp(
  year: number,
  month: number,
  day: number,
  hour: number,
  minute: number,
  second: number,
  millisecond: number,
  timeZone: string,
) {
  const desired = Date.UTC(year, month - 1, day, hour, minute, second, millisecond)
  let timestamp = desired
  const formatter = new Intl.DateTimeFormat('en-CA', {
    timeZone,
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
    hour: '2-digit',
    minute: '2-digit',
    second: '2-digit',
    hourCycle: 'h23',
  })
  for (let attempt = 0; attempt < 3; attempt += 1) {
    const parts = Object.fromEntries(
      formatter.formatToParts(new Date(timestamp))
        .filter((part) => part.type !== 'literal')
        .map((part) => [part.type, Number(part.value)]),
    )
    const represented = Date.UTC(parts.year, parts.month - 1, parts.day, parts.hour, parts.minute, parts.second, millisecond)
    timestamp += desired - represented
  }
  return timestamp
}

export function measurementEventChartTimestamp(event: MeasurementEvent, timeZone = defaultMeasurementTimeZone()): number {
  const importedDate = measurementImportDateOnlyMetadata(event)
  if (!importedDate) return Date.parse(event.measured_at)
  const [year, month, day] = importedDate.measuredOn.split('-').map(Number)
  return zonedDateTimeTimestamp(year, month, day, 12, 0, 0, 0, timeZone)
}

export function measurementDateKeyInTimeZone(value: Date, timeZone = defaultMeasurementTimeZone()): string {
  const parts = Object.fromEntries(
    new Intl.DateTimeFormat('en-CA', {
      timeZone,
      year: 'numeric',
      month: '2-digit',
      day: '2-digit',
    }).formatToParts(value)
      .filter((part) => part.type !== 'literal')
      .map((part) => [part.type, part.value]),
  )
  return `${parts.year}-${parts.month}-${parts.day}`
}

/** Calendar date used by range filters; date-only imports never cross zones. */
export function measurementEventDateKey(event: MeasurementEvent, timeZone = defaultMeasurementTimeZone()): string {
  return measurementImportDateOnlyMetadata(event)?.measuredOn
    ?? measurementDateKeyInTimeZone(new Date(event.measured_at), timeZone)
}

export function measurementDateKeyTimestamp(
  value: string,
  endOfDay = false,
  timeZone = defaultMeasurementTimeZone(),
): number | null {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(value)) return null
  const [year, month, day] = value.split('-').map(Number)
  const calendarCheck = new Date(Date.UTC(year, month - 1, day))
  if (`${calendarCheck.getUTCFullYear()}-${String(calendarCheck.getUTCMonth() + 1).padStart(2, '0')}-${String(calendarCheck.getUTCDate()).padStart(2, '0')}` !== value) {
    return null
  }
  if (endOfDay) {
    calendarCheck.setUTCDate(calendarCheck.getUTCDate() + 1)
    return zonedDateTimeTimestamp(
      calendarCheck.getUTCFullYear(),
      calendarCheck.getUTCMonth() + 1,
      calendarCheck.getUTCDate(),
      0,
      0,
      0,
      0,
      timeZone,
    ) - 1
  }
  return zonedDateTimeTimestamp(
    year,
    month,
    day,
    0,
    0,
    0,
    0,
    timeZone,
  )
}

export function measurementEventsInDateRange(
  events: MeasurementEvent[],
  dateFrom: string | null,
  dateTo: string | null,
  timeZone = defaultMeasurementTimeZone(),
) {
  return events.filter((event) => {
    const key = measurementEventDateKey(event, timeZone)
    return (dateFrom === null || key >= dateFrom) && (dateTo === null || key <= dateTo)
  })
}

export function measurementPresetDateRange(
  preset: Exclude<MeasurementDateRangePreset, 'custom'>,
  today = new Date(),
  timeZone = defaultMeasurementTimeZone(),
): { dateFrom: string | null; dateTo: string | null } {
  if (preset === 'all') return { dateFrom: null, dateTo: null }
  const [year, month, day] = measurementDateKeyInTimeZone(today, timeZone).split('-').map(Number)
  const end = new Date(Date.UTC(year, month - 1, day, 12))
  const start = new Date(end)
  if (preset === '1y') start.setUTCFullYear(start.getUTCFullYear() - 1)
  else start.setUTCDate(start.getUTCDate() - ({ '7d': 6, '30d': 29, '90d': 89 } as const)[preset])
  const utcDateKey = (date: Date) => `${date.getUTCFullYear()}-${String(date.getUTCMonth() + 1).padStart(2, '0')}-${String(date.getUTCDate()).padStart(2, '0')}`
  return { dateFrom: utcDateKey(start), dateTo: utcDateKey(end) }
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
    .sort((a, b) => a.measured_at.localeCompare(b.measured_at) || a.id.localeCompare(b.id))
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
