import type {
  MeasurementDefinition,
  MeasurementEvent,
  MeasurementGroupMember,
  MeasurementValue,
} from './measurementTypes'

/** An entity's id (the root's `EntityId`; v2 says `string`). */
type EntityId = string

export type MeasurementComparisonTone = 'neutral' | 'toward-target' | 'away-from-target'

export interface MeasurementValueAtEvent {
  event: MeasurementEvent
  value: MeasurementValue
}

interface MeasurementComparisonOptions {
  displayed: MeasurementValueAtEvent | null
  events: MeasurementEvent[]
  latest: MeasurementValueAtEvent | null
  member: MeasurementGroupMember
  snapshotActive: boolean
}

function finiteNumber(value: number | null | undefined): value is number {
  return typeof value === 'number' && Number.isFinite(value)
}

function formatDelta(value: number, definition: MeasurementDefinition): string {
  const rounded = Math.abs(value).toFixed(definition.decimals)
  const sign = value > 0 ? '+' : value < 0 ? '−' : ''
  return `${sign}${rounded}${definition.display_unit ? ` ${definition.display_unit}` : ''}`
}

function previousValue(
  events: MeasurementEvent[],
  member: MeasurementGroupMember,
  eventId: EntityId,
): MeasurementValueAtEvent | null {
  const values = events.flatMap((event) => {
    const value = event.values.find((item) => item.definition_id === member.definition.id)
    return value ? [{ event, value }] : []
  })
  const index = values.findIndex((item) => item.event.id === eventId)
  return index > 0 ? values[index - 1] : null
}

function targetPoint(definition: MeasurementDefinition): number | null {
  const low = finiteNumber(definition.target_low) ? definition.target_low : null
  const high = finiteNumber(definition.target_high) ? definition.target_high : null
  if (low !== null && high !== null) return (low + high) / 2
  return low ?? high
}

function comparisonTone(
  current: number,
  reference: number,
  definition: MeasurementDefinition,
): MeasurementComparisonTone {
  const target = targetPoint(definition)
  if (target === null) return 'neutral'
  const threshold = 0.5 * 10 ** -definition.decimals
  const distanceChange = Math.abs(current - target) - Math.abs(reference - target)
  if (Math.abs(distanceChange) < threshold) return 'neutral'
  return distanceChange < 0 ? 'toward-target' : 'away-from-target'
}

export function measurementMemberComparison({
  displayed,
  events,
  latest,
  member,
  snapshotActive,
}: MeasurementComparisonOptions): { label: string; tone: MeasurementComparisonTone } {
  if (!displayed) {
    return {
      label: snapshotActive ? 'Not measured' : 'No measurements',
      tone: 'neutral',
    }
  }

  const comparingWithLatest = snapshotActive && latest?.event.id !== displayed.event.id
  const reference = comparingWithLatest
    ? latest
    : previousValue(events, member, displayed.event.id)
  const comparisonSuffix = comparingWithLatest ? ' vs latest' : ''

  if (!reference) return { label: 'No previous value', tone: 'neutral' }
  const delta = displayed.value.value - reference.value.value
  const threshold = 0.5 * 10 ** -member.definition.decimals
  if (Math.abs(delta) < threshold) {
    return { label: `No change${comparisonSuffix}`, tone: 'neutral' }
  }
  return {
    label: `${formatDelta(delta, member.definition)}${comparisonSuffix}`,
    tone: comparisonTone(
      displayed.value.value,
      reference.value.value,
      member.definition,
    ),
  }
}
