import type {
  MeasurementDefinition,
  MeasurementEvent,
  MeasurementGroup,
  MeasurementGroupMember,
  MeasurementRepository,
} from './measurementTypes'
import {
  latestMeasurementSnapshot,
  measurementEventChartTimestamp,
  measurementEventsForGroup,
  measurementImportDateOnlyMetadata,
} from './measurementModel'

export const inlineMeasurementHistoryValueLimit = 4

export function formatMeasurementValue(value: number, definition: MeasurementDefinition) {
  return `${value.toFixed(definition.decimals)}${definition.display_unit ? ` ${definition.display_unit}` : ''}`
}

export function visibleMeasurementEventValues(
  event: MeasurementEvent,
  members: MeasurementGroupMember[],
) {
  return members.flatMap((member) => {
    const value = event.values.find((item) => item.definition_id === member.definition.id)
    return value ? [{ value, definition: member.definition }] : []
  })
}

export function buildMeasurementHistory(
  events: MeasurementEvent[],
  members: MeasurementGroupMember[],
  timeZone: string,
) {
  const historyEvents = [...events]
    .filter((event) => visibleMeasurementEventValues(event, members).length > 0)
    .reverse()
  const recentHistoryEvents = historyEvents.slice(0, 3)
  const drawerAvailable = historyEvents.length > recentHistoryEvents.length
    || recentHistoryEvents.some((event) => (
      visibleMeasurementEventValues(event, members).length > inlineMeasurementHistoryValueLimit
    ))
  const months = new Map<string, MeasurementEvent[]>()
  historyEvents.forEach((event) => {
    const label = new Intl.DateTimeFormat(undefined, {
      month: 'long',
      year: 'numeric',
      timeZone,
    }).format(new Date(measurementEventChartTimestamp(event, timeZone)))
    const rows = months.get(label) ?? []
    rows.push(event)
    months.set(label, rows)
  })
  return {
    drawerAvailable,
    events: historyEvents,
    months: [...months].map(([label, monthEvents]) => ({ label, events: monthEvents })),
    recentEvents: recentHistoryEvents,
  }
}

function primaryMember(group: MeasurementGroup) {
  return group.members.find((member) => member.is_primary && !member.definition.hidden)
    ?? group.members.find((member) => !member.definition.hidden)
    ?? null
}

function latestValue(
  repository: MeasurementRepository,
  member: MeasurementGroupMember,
  group: MeasurementGroup,
) {
  const events = [...measurementEventsForGroup(repository.events, group)].reverse()
  for (const event of events) {
    const value = event.values.find((item) => item.definition_id === member.definition.id)
    if (value) return { event, value }
  }
  return null
}

/**
 * A group's latest values for its card, one string per value ("113 mmHg",
 * "77 mmHg", "60 bpm"); empty when the group has no data. The card keeps each
 * value on one line and lets a narrow card wrap between them.
 */
export function measurementGroupSummary(repository: MeasurementRepository, group: MeasurementGroup): string[] {
  if (group.chart_mode !== 'all') {
    const member = primaryMember(group)
    const latest = member ? latestValue(repository, member, group) : null
    return member && latest ? [formatMeasurementValue(latest.value.value, member.definition)] : []
  }
  const members = group.members.filter((member) => !member.definition.hidden)
  const snapshot = latestMeasurementSnapshot(
    repository.events,
    group,
    members.map((member) => member.definition.id),
  )
  return members.flatMap((member) => {
    const value = snapshot?.values.find((item) => item.definition_id === member.definition.id)
    return value ? [formatMeasurementValue(value.value, member.definition)] : []
  })
}

export function measurementEventDisplayDate(event: MeasurementEvent, timeZone: string) {
  const importedDate = measurementImportDateOnlyMetadata(event)
  const calendarDate = new Date(measurementEventChartTimestamp(event, timeZone))
  return importedDate
    ? new Intl.DateTimeFormat(undefined, { dateStyle: 'medium', timeZone }).format(calendarDate)
    : new Intl.DateTimeFormat(undefined, {
        dateStyle: 'medium',
        timeStyle: 'short',
        timeZone,
      }).format(new Date(event.measured_at))
}

export function measurementEventPrecisionLabel(event: MeasurementEvent, timeZone: string) {
  if (!measurementImportDateOnlyMetadata(event)) return ''
  const technicalTime = new Intl.DateTimeFormat(undefined, {
    hour: 'numeric',
    minute: '2-digit',
    second: '2-digit',
    timeZoneName: 'short',
    timeZone,
  }).format(new Date(event.measured_at))
  return `Date only · technical time ${technicalTime}`
}

export function measurementEventDateTitle(event: MeasurementEvent) {
  const importedDate = measurementImportDateOnlyMetadata(event)
  if (!importedDate) return undefined
  const source = importedDate.measuredAtRaw ? ` Source: ${importedDate.measuredAtRaw}.` : ''
  return `Source precision is date only (${importedDate.measuredOn}).${source} Technical timestamp ${event.measured_at} is used only for ordering.`
}

function measurementSourceLabel(event: MeasurementEvent) {
  if (event.source === 'xiaomi-scale') return 'Xiaomi scale'
  if (event.source === 'xiaomi-profile') return 'Xiaomi profile'
  return event.source || 'manual'
}

export function measurementEventContextLabel(
  event: MeasurementEvent,
  repository: MeasurementRepository,
  selectedGroup: MeasurementGroup | null,
) {
  const origin = repository.groups.find((group) => group.id === event.group_id) ?? null
  return origin && origin.id !== selectedGroup?.id
    ? `${measurementSourceLabel(event)} · ${origin.name}`
    : measurementSourceLabel(event)
}

export function measurementDeleteConfirmation(
  event: MeasurementEvent,
  repository: MeasurementRepository,
) {
  const origin = repository.groups.find((group) => group.id === event.group_id) ?? null
  return origin
    ? `Delete this complete ${origin.name} event?`
    : 'Delete this complete measurement event?'
}
