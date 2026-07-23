<script setup lang="ts">
import { computed, nextTick, onBeforeUnmount, onMounted, ref, watch } from 'vue'
import { CopyOutline, TrashOutline } from '@vicons/ionicons5'
import { NButton, NDrawer, NDrawerContent, NIcon, NPopconfirm, NSpin } from 'naive-ui'
import type { EntityId } from '../types'
import type {
  MeasurementDateRange,
  MeasurementDateRangePreset,
  MeasurementDefinition,
  MeasurementEvent,
  MeasurementGroup,
  MeasurementGroupMember,
  MeasurementMissingTarget,
  MeasurementRepository,
  MeasurementViewLinkPayload,
} from './measurementTypes'
import {
  buildMeasurementAxisScale,
  canonicalMeasurementTimeZone,
  latestMeasurementSnapshot,
  measurementChartDateOptions,
  measurementDateKeyTimestamp,
  measurementDateKeyInTimeZone,
  measurementEventDateKey,
  measurementEventsInDateRange,
  measurementEventChartTimestamp,
  measurementImportDateOnlyMetadata,
  measurementEventsForGroup,
  measurementPresetDateRange,
  type MeasurementChartAxis,
} from './measurementModel'

const browserTimeZone = canonicalMeasurementTimeZone(
  Intl.DateTimeFormat().resolvedOptions().timeZone || 'UTC',
)

const props = withDefaults(defineProps<{
  repository: MeasurementRepository
  loading?: boolean
  deletingId?: EntityId | null
  allowDelete?: boolean
  seriesColors?: string[]
  initialGroupId?: EntityId | null
  initialEventId?: EntityId | null
  initialDefinitionId?: EntityId | null
  initialDateFrom?: string | null
  initialDateTo?: string | null
  compact?: boolean
  showGroupNavigation?: boolean
  showHistory?: boolean
  timezone?: string
}>(), {
  loading: false,
  deletingId: null,
  allowDelete: true,
  initialGroupId: null,
  initialEventId: null,
  initialDefinitionId: null,
  initialDateFrom: null,
  initialDateTo: null,
  compact: false,
  showGroupNavigation: true,
  showHistory: true,
  timezone: '',
  seriesColors: () => [
    'var(--color-brand, var(--primary-color, #ff805d))',
    'var(--color-accent, #67c6ff)',
    '#9b8cff',
    '#7fd8a8',
    '#f5c76a',
    '#ee82bd',
  ],
})

const emit = defineEmits<{
  delete: [event: MeasurementEvent]
  'update:activeGroupId': [groupId: EntityId | null]
  'update:selectedDefinitionId': [definitionId: EntityId | null]
  'update:pinnedEventId': [eventId: EntityId | null]
  'update:dateRange': [range: MeasurementDateRange]
  targetMissing: [target: MeasurementMissingTarget]
  copyEvent: [event: MeasurementEvent, definition: MeasurementDefinition | null]
  copyView: [payload: MeasurementViewLinkPayload]
}>()
const selectedGroupId = ref<EntityId | null>(null)
const selectedDefinitionId = ref<EntityId | null>(null)
const comparedDefinitionIds = ref<EntityId[]>([])
const previewEventId = ref<EntityId | null>(null)
const pinnedEventId = ref<EntityId | null>(null)
const dateFrom = ref<string | null>(null)
const dateTo = ref<string | null>(null)
const rangePreset = ref<MeasurementDateRangePreset>('all')
const customPickerStart = ref<string | null>(null)
const customPickerEnd = ref<string | null>(null)
const brushStartX = ref<number | null>(null)
const brushCurrentX = ref<number | null>(null)
const brushPointerId = ref<number | null>(null)
const brushMoved = ref(false)
const ignoredInitialEventId = ref<EntityId | null>(null)
const comparisonNotice = ref('')
const historyOpen = ref(false)
const chartSvg = ref<SVGSVGElement | null>(null)
const selectionValueEl = ref<HTMLElement | null>(null)
const selectionValueOverflowing = ref(false)
const chartWidth = ref(760)
let chartObserver: ResizeObserver | null = null
let selectionValueObserver: ResizeObserver | null = null
let comparisonNoticeTimer: ReturnType<typeof setTimeout> | null = null
let lastMissingEventTargetKey: string | null = null
let lastMissingDefinitionTargetKey: string | null = null
let suppressNextChartClick = false

const effectiveTimeZone = computed(() => {
  const requested = canonicalMeasurementTimeZone(props.timezone || browserTimeZone)
  try {
    new Intl.DateTimeFormat('en', { timeZone: requested }).format()
    return requested
  } catch {
    return 'UTC'
  }
})

const groups = computed(() => props.repository.groups
  .filter((group) => group.members.some((member) => !member.definition.hidden))
  .sort((a, b) => a.sort_order - b.sort_order))
const selectedGroup = computed(() => groups.value.find((group) => group.id === selectedGroupId.value) ?? groups.value[0] ?? null)
const visibleMembers = computed(() => (selectedGroup.value?.members ?? [])
  .filter((member) => !member.definition.hidden)
  .sort((a, b) => (a.definition.display_order ?? a.sort_order) - (b.definition.display_order ?? b.sort_order)))
const requestedDefinitionMissing = computed(() => props.initialDefinitionId !== null
  && !props.loading
  && !visibleMembers.value.some((member) => member.definition.id === props.initialDefinitionId))
const selectedMember = computed(() => requestedDefinitionMissing.value
  ? null
  : visibleMembers.value.find((member) => member.definition.id === selectedDefinitionId.value)
    ?? visibleMembers.value.find((member) => member.is_primary)
    ?? visibleMembers.value[0]
    ?? null)
const groupEvents = computed(() => measurementEventsForGroup(props.repository.events, selectedGroup.value))
const visibleGroupEvents = computed(() => measurementEventsInDateRange(
  groupEvents.value,
  dateFrom.value,
  dateTo.value,
  effectiveTimeZone.value,
))
const requestedEventMissing = computed(() => props.initialEventId !== null
  && props.initialEventId !== ignoredInitialEventId.value
  && selectedGroup.value !== null
  && !props.loading
  && !groupEvents.value.some((event) => event.id === props.initialEventId))

function validDateKey(value: string | null | undefined): value is string {
  return typeof value === 'string' && measurementDateKeyTimestamp(value, false, effectiveTimeZone.value) !== null
}

const customRangeInvalid = computed(() => validDateKey(customPickerStart.value)
  && validDateKey(customPickerEnd.value)
  && customPickerStart.value > customPickerEnd.value)

function normalizeInitialRange(from: string | null | undefined, to: string | null | undefined): MeasurementDateRange {
  const nextFrom = validDateKey(from) ? from : null
  const nextTo = validDateKey(to) ? to : null
  if (nextFrom !== null && nextTo !== null && nextFrom > nextTo) {
    return { dateFrom: null, dateTo: null, preset: 'all' }
  }
  return {
    dateFrom: nextFrom,
    dateTo: nextTo,
    preset: nextFrom === null && nextTo === null ? 'all' : 'custom',
  }
}

function applyRange(range: MeasurementDateRange, notify = true) {
  dateFrom.value = range.dateFrom
  dateTo.value = range.dateTo
  rangePreset.value = range.preset
  customPickerStart.value = range.dateFrom
  customPickerEnd.value = range.dateTo
  previewEventId.value = null
  if (notify) {
    ignoredInitialEventId.value = props.initialEventId
    setPinnedEvent(null, true, props.initialEventId !== null)
    emit('update:dateRange', { ...range })
  }
}

watch(
  [() => props.initialDateFrom, () => props.initialDateTo, effectiveTimeZone],
  ([from, to]) => {
    const normalized = normalizeInitialRange(from, to)
    if (dateFrom.value === normalized.dateFrom && dateTo.value === normalized.dateTo) return
    applyRange(normalized, false)
  },
  { immediate: true },
)

function visibleEventValues(event: MeasurementEvent) {
  return visibleMembers.value.flatMap((member) => {
    const value = event.values.find((item) => item.definition_id === member.definition.id)
    return value ? [{ value, definition: member.definition }] : []
  })
}

const historyEvents = computed(() => [...visibleGroupEvents.value]
  .filter((event) => visibleEventValues(event).length > 0)
  .reverse())
const recentHistoryEvents = computed(() => historyEvents.value.slice(0, 3))
const INLINE_HISTORY_VALUE_LIMIT = 4
const historyDrawerAvailable = computed(() => historyEvents.value.length > recentHistoryEvents.value.length
  || recentHistoryEvents.value.some((event) => visibleEventValues(event).length > INLINE_HISTORY_VALUE_LIMIT))
const historyMonths = computed(() => {
  const months = new Map<string, MeasurementEvent[]>()
  historyEvents.value.forEach((event) => {
    const label = new Intl.DateTimeFormat(undefined, {
      month: 'long',
      year: 'numeric',
      timeZone: effectiveTimeZone.value,
    }).format(eventCalendarDate(event))
    const events = months.get(label) ?? []
    events.push(event)
    months.set(label, events)
  })
  return [...months].map(([label, events]) => ({ label, events }))
})
const comparedMembers = computed(() => comparedDefinitionIds.value.flatMap((definitionId) => {
  const member = visibleMembers.value.find((item) => item.definition.id === definitionId)
  return member && member.definition.id !== selectedMember.value?.definition.id
    && member.definition.canonical_unit === selectedMember.value?.definition.canonical_unit
    ? [member]
    : []
}))
const chartMembers = computed(() => requestedDefinitionMissing.value
  ? []
  : selectedGroup.value?.chart_mode === 'all'
    ? visibleMembers.value
    : selectedMember.value
      ? [selectedMember.value, ...comparedMembers.value]
      : [])
const leftAxisUnit = computed(() => chartMembers.value.find((member) => member.chart_axis === 'left')?.definition.display_unit ?? '')
const rightAxisUnit = computed(() => chartMembers.value.find((member) => member.chart_axis === 'right')?.definition.display_unit ?? '')
const chartTitle = computed(() => selectedGroup.value?.chart_mode === 'all' || chartMembers.value.length > 1
  ? selectedGroup.value?.name
  : selectedMember.value?.definition.name)
const snapshotActive = computed(() => previewEventId.value !== null
  || pinnedEventId.value !== null
  || requestedEventMissing.value
  || requestedDefinitionMissing.value)
const selectionMode = computed(() => requestedEventMissing.value || requestedDefinitionMissing.value
  ? 'Unavailable'
  : previewEventId.value !== null
    ? 'Preview'
    : pinnedEventId.value !== null
      ? 'Snapshot'
      : 'Latest')

watch([groups, () => props.initialGroupId], ([rows, initialGroupId]) => {
  const requested = rows.find((group) => group.id === initialGroupId)
  if (requested) selectedGroupId.value = requested.id
  else if (!rows.some((group) => group.id === selectedGroupId.value)) selectedGroupId.value = rows[0]?.id ?? null
}, { immediate: true })

watch(
  () => selectedGroup.value?.id ?? null,
  (groupId) => emit('update:activeGroupId', groupId),
  { immediate: true, flush: 'sync' },
)

watch([selectedGroup, () => props.initialDefinitionId, visibleMembers], ([, initialDefinitionId, members]) => {
  historyOpen.value = false
  comparedDefinitionIds.value = []
  clearComparisonNotice()
  const requested = members.find((member) => member.definition.id === initialDefinitionId)
  const primary = members.find((member) => member.is_primary) ?? members[0]
  selectedDefinitionId.value = initialDefinitionId !== null
    ? requested?.definition.id ?? null
    : primary?.definition.id ?? null
}, { immediate: true })

watch(
  selectedDefinitionId,
  (definitionId) => {
    if (props.initialDefinitionId !== null && (props.loading || requestedDefinitionMissing.value)) return
    emit('update:selectedDefinitionId', definitionId)
  },
  { immediate: true, flush: 'sync' },
)

function latestValue(member: MeasurementGroupMember, group: MeasurementGroup | null = selectedGroup.value) {
  const events = [...measurementEventsForGroup(props.repository.events, group)].reverse()
  for (const event of events) {
    const value = event.values.find((item) => item.definition_id === member.definition.id)
    if (value) return { event, value }
  }
  return null
}

const selectedRangeCompositeSnapshot = computed(() => {
  const group = selectedGroup.value
  if (!group || group.chart_mode !== 'all') return null
  return latestMeasurementSnapshot(
    visibleGroupEvents.value,
    group,
    visibleMembers.value.map((member) => member.definition.id),
  )
})

function selectedRangeLatestValue(member: MeasurementGroupMember) {
  if (selectedGroup.value?.chart_mode === 'all') {
    const event = selectedRangeCompositeSnapshot.value
    const value = event?.values.find((item) => item.definition_id === member.definition.id)
    return event && value ? { event, value } : null
  }
  for (const event of [...visibleGroupEvents.value].reverse()) {
    const value = event.values.find((item) => item.definition_id === member.definition.id)
    if (value) return { event, value }
  }
  return null
}

function primaryMember(group: MeasurementGroup) {
  return group.members.find((member) => member.is_primary && !member.definition.hidden)
    ?? group.members.find((member) => !member.definition.hidden)
    ?? null
}

function groupSummary(group: MeasurementGroup) {
  if (group.chart_mode !== 'all') {
    const member = primaryMember(group)
    const latest = member ? latestValue(member, group) : null
    return member && latest ? formatNumber(latest.value.value, member.definition) : 'No data'
  }
  const members = group.members.filter((member) => !member.definition.hidden)
  const snapshot = latestMeasurementSnapshot(
    props.repository.events,
    group,
    members.map((member) => member.definition.id),
  )
  const values = members.flatMap((member) => {
    const value = snapshot?.values.find((item) => item.definition_id === member.definition.id)
    return value ? [formatNumber(value.value, member.definition)] : []
  })
  return values.length ? values.join(' / ') : 'No data'
}

function formatNumber(value: number, definition: MeasurementDefinition) {
  return `${value.toFixed(definition.decimals)}${definition.display_unit ? ` ${definition.display_unit}` : ''}`
}

function formatDate(value: string) {
  return new Intl.DateTimeFormat(undefined, {
    dateStyle: 'medium',
    timeStyle: 'short',
    timeZone: effectiveTimeZone.value,
  }).format(new Date(value))
}

function eventCalendarDate(event: MeasurementEvent) {
  return new Date(measurementEventChartTimestamp(event, effectiveTimeZone.value))
}

function eventDisplayDate(event: MeasurementEvent) {
  const importedDate = measurementImportDateOnlyMetadata(event)
  return importedDate
    ? new Intl.DateTimeFormat(undefined, { dateStyle: 'medium', timeZone: effectiveTimeZone.value }).format(eventCalendarDate(event))
    : formatDate(event.measured_at)
}

function eventPrecisionLabel(event: MeasurementEvent) {
  if (!measurementImportDateOnlyMetadata(event)) return ''
  const technicalTime = new Intl.DateTimeFormat(undefined, {
    hour: 'numeric',
    minute: '2-digit',
    second: '2-digit',
    timeZoneName: 'short',
    timeZone: effectiveTimeZone.value,
  }).format(new Date(event.measured_at))
  return `Date only · technical time ${technicalTime}`
}

function eventDateTitle(event: MeasurementEvent) {
  const importedDate = measurementImportDateOnlyMetadata(event)
  if (!importedDate) return undefined
  const source = importedDate.measuredAtRaw ? ` Source: ${importedDate.measuredAtRaw}.` : ''
  return `Source precision is date only (${importedDate.measuredOn}).${source} Technical timestamp ${event.measured_at} is used only for ordering.`
}

function formatDelta(value: number, definition: MeasurementDefinition) {
  const rounded = Math.abs(value).toFixed(definition.decimals)
  const sign = value > 0 ? '+' : value < 0 ? '−' : ''
  return `${sign}${rounded}${definition.display_unit ? ` ${definition.display_unit}` : ''}`
}

function sourceLabel(event: MeasurementEvent) {
  if (event.source === 'xiaomi-scale') return 'Xiaomi scale'
  if (event.source === 'xiaomi-profile') return 'Xiaomi profile'
  return event.source || 'manual'
}

function eventOriginGroup(event: MeasurementEvent) {
  return props.repository.groups.find((group) => group.id === event.group_id) ?? null
}

function eventContextLabel(event: MeasurementEvent) {
  const origin = eventOriginGroup(event)
  return origin && origin.id !== selectedGroup.value?.id
    ? `${sourceLabel(event)} · ${origin.name}`
    : sourceLabel(event)
}

function deleteConfirmation(event: MeasurementEvent) {
  const origin = eventOriginGroup(event)
  return origin
    ? `Delete this complete ${origin.name} event?`
    : 'Delete this complete measurement event?'
}

function inlineHistoryValues(event: MeasurementEvent) {
  return visibleEventValues(event).slice(0, INLINE_HISTORY_VALUE_LIMIT)
}

function hiddenInlineHistoryValueCount(event: MeasurementEvent) {
  return Math.max(0, visibleEventValues(event).length - INLINE_HISTORY_VALUE_LIMIT)
}

function axisDate(timestamp: number, span: number, containsDateOnly: boolean) {
  return new Intl.DateTimeFormat(
    undefined,
    { ...measurementChartDateOptions(span, containsDateOnly), timeZone: effectiveTimeZone.value },
  ).format(new Date(timestamp))
}

type ChartPoint = { x: number; y: number; value: number; eventId: EntityId; measuredAt: string }
type ChartSeries = { definition: MeasurementDefinition; axis: MeasurementChartAxis; color: string; points: ChartPoint[]; path: string }
type ChartTarget = {
  definitionId: EntityId
  axis: MeasurementChartAxis
  top: number
  bottom: number
  lowY: number | null
  highY: number | null
  color: string
  label: string
}

function finiteNumber(value: number | null | undefined): value is number {
  return typeof value === 'number' && Number.isFinite(value)
}

function targetLabel(definition: MeasurementDefinition, low: number | null, high: number | null, includeName = false) {
  const prefix = includeName ? `${definition.short_name || definition.name} · ` : ''
  const unit = definition.display_unit ? ` ${definition.display_unit}` : ''
  if (low !== null && high !== null) return `${prefix}Target ${low.toFixed(definition.decimals)}–${high.toFixed(definition.decimals)}${unit}`
  if (low !== null) return `${prefix}Target ≥ ${low.toFixed(definition.decimals)}${unit}`
  return `${prefix}Target ≤ ${high!.toFixed(definition.decimals)}${unit}`
}

const chart = computed(() => {
  const width = Math.max(chartWidth.value, 280)
  const compact = width < 560
  const height = compact ? 225 : 270
  const raw = chartMembers.value.map((member, seriesIndex) => ({
    definition: member.definition,
    axis: member.chart_axis,
    color: props.seriesColors[seriesIndex % props.seriesColors.length],
    rows: visibleGroupEvents.value.flatMap((event) => {
      const value = event.values.find((item) => item.definition_id === member.definition.id)
      return value ? [{ event, value: value.value, timestamp: measurementEventChartTimestamp(event, effectiveTimeZone.value) }] : []
    }),
  }))
  const hasRightAxis = raw.some((item) => item.axis === 'right' && (
    item.rows.length
    || finiteNumber(item.definition.target_low)
    || finiteNumber(item.definition.target_high)
  ))
  const hasDateOnlyEvents = raw.some((item) => item.rows.some((row) => measurementImportDateOnlyMetadata(row.event)))
  const plot = {
    left: compact ? 46 : 58,
    right: width - (hasRightAxis ? compact ? 44 : 54 : compact ? 10 : 18),
    top: 20,
    bottom: height - 40,
  }
  const groupTimestamps = raw
    .flatMap((item) => item.rows.map((row) => row.timestamp))
    .filter((timestamp) => Number.isFinite(timestamp))
  const rangeMinTime = dateFrom.value === null ? null : measurementDateKeyTimestamp(dateFrom.value, false, effectiveTimeZone.value)
  const rangeMaxTime = dateTo.value === null ? null : measurementDateKeyTimestamp(dateTo.value, true, effectiveTimeZone.value)
  let minTime = rangeMinTime ?? (groupTimestamps.length ? Math.min(...groupTimestamps) : 0)
  let maxTime = rangeMaxTime ?? (groupTimestamps.length ? Math.max(...groupTimestamps) : 0)
  if (maxTime < minTime) {
    if (rangeMinTime !== null && rangeMaxTime === null) maxTime = minTime + 86_400_000
    else if (rangeMaxTime !== null && rangeMinTime === null) minTime = maxTime - 86_400_000
  }
  const timeRange = maxTime - minTime
  const x = (timestamp: number) => plot.left + (timeRange ? (timestamp - minTime) / timeRange : 0.5) * (plot.right - plot.left)
  const xCount = timeRange === 0 ? 1 : compact ? 3 : 5
  const hasTimeDomain = groupTimestamps.length > 0 || (rangeMinTime !== null && rangeMaxTime !== null)
  const xTicks = hasTimeDomain
    ? Array.from({ length: xCount }, (_, index) => {
      const ratio = xCount === 1 ? 0.5 : index / (xCount - 1)
      const timestamp = minTime + timeRange * ratio
      return { x: plot.left + ratio * (plot.right - plot.left), label: axisDate(timestamp, timeRange, hasDateOnlyEvents), anchor: index === 0 ? 'start' : index === xCount - 1 ? 'end' : 'middle' }
    })
    : []
  const allRows = raw.flatMap((series) => series.rows).filter((row) => Number.isFinite(row.timestamp))
  const rawTargets = raw.flatMap((item) => {
    const low = finiteNumber(item.definition.target_low) ? item.definition.target_low : null
    const high = finiteNumber(item.definition.target_high) ? item.definition.target_high : null
    return low === null && high === null ? [] : [{ definition: item.definition, axis: item.axis, color: item.color, low, high }]
  })
  const axisScale = (axis: MeasurementChartAxis) => buildMeasurementAxisScale([
    ...raw.filter((item) => item.axis === axis).flatMap((item) => item.rows.map((row) => row.value)),
    ...rawTargets.filter((target) => target.axis === axis)
      .flatMap((target) => [target.low, target.high].filter((value): value is number => value !== null)),
  ], plot.top, plot.bottom)
  const leftAxis = axisScale('left')
  const rightAxis = axisScale('right')
  const axes = { left: leftAxis, right: rightAxis }
  if (!allRows.length) return {
    width, height, plot, series: [] as ChartSeries[], targets: [] as ChartTarget[], xTicks,
    leftTicks: leftAxis?.ticks ?? [], rightTicks: rightAxis?.ticks ?? [],
    gridTicks: leftAxis?.ticks.length ? leftAxis.ticks : rightAxis?.ticks ?? [], minTime, maxTime,
  }
  const series: ChartSeries[] = raw.map((item) => {
    const scale = axes[item.axis]
    const points = item.rows.map((row) => ({
      x: x(row.timestamp), y: scale?.y(row.value) ?? plot.bottom, value: row.value, eventId: row.event.id, measuredAt: row.event.measured_at,
    }))
    return { definition: item.definition, axis: item.axis, color: item.color, points, path: points.map((point, index) => `${index ? 'L' : 'M'} ${point.x} ${point.y}`).join(' ') }
  })
  const targets: ChartTarget[] = rawTargets.flatMap((target) => {
    const scale = axes[target.axis]
    if (!scale) return []
    return [{
      definitionId: target.definition.id,
      axis: target.axis,
      top: scale.y(target.high ?? scale.max),
      bottom: scale.y(target.low ?? scale.min),
      lowY: target.low === null ? null : scale.y(target.low),
      highY: target.high === null ? null : scale.y(target.high),
      color: target.color,
      label: targetLabel(target.definition, target.low, target.high, raw.length > 1),
    }]
  })
  return {
    width, height, plot, series, targets, xTicks,
    leftTicks: leftAxis?.ticks ?? [], rightTicks: rightAxis?.ticks ?? [],
    gridTicks: leftAxis?.ticks.length ? leftAxis.ticks : rightAxis?.ticks ?? [], minTime, maxTime,
  }
})

const latestChartEvent = computed(() => [...visibleGroupEvents.value].reverse()
  .find((event) => chartMembers.value.some((member) => event.values.some((value) => value.definition_id === member.definition.id))) ?? null)

const selectedEvent = computed(() => {
  const selectedId = previewEventId.value ?? pinnedEventId.value
  if (selectedId !== null) return groupEvents.value.find((event) => event.id === selectedId) ?? null
  if (requestedEventMissing.value || requestedDefinitionMissing.value) return null
  return latestChartEvent.value
})

const selectedChartValues = computed(() => chartMembers.value.map((member) => ({
  definition: member.definition,
  value: selectedEvent.value?.values.find((value) => value.definition_id === member.definition.id) ?? null,
})))
const selectedChartSummary = computed(() => selectedChartValues.value.map((item) => (
  `${item.definition.short_name || item.definition.name} ${item.value ? formatNumber(item.value.value, item.definition) : '—'}`
)).join(' · '))

function updateSelectionValueOverflow() {
  const element = selectionValueEl.value
  selectionValueOverflowing.value = Boolean(element && element.scrollWidth > element.clientWidth + 1)
}

function displayedValue(member: MeasurementGroupMember) {
  if (!snapshotActive.value) return selectedRangeLatestValue(member)
  const event = selectedEvent.value
  const value = event?.values.find((item) => item.definition_id === member.definition.id)
  return event && value ? { event, value } : null
}

type ComparisonTone = 'neutral' | 'toward-target' | 'away-from-target'

function memberValues(member: MeasurementGroupMember) {
  return visibleGroupEvents.value.flatMap((event) => {
    const value = event.values.find((item) => item.definition_id === member.definition.id)
    return value ? [{ event, value }] : []
  })
}

function previousValue(member: MeasurementGroupMember, eventId: EntityId) {
  const values = memberValues(member)
  const index = values.findIndex((item) => item.event.id === eventId)
  return index > 0 ? values[index - 1] : null
}

function targetPoint(definition: MeasurementDefinition) {
  const low = finiteNumber(definition.target_low) ? definition.target_low : null
  const high = finiteNumber(definition.target_high) ? definition.target_high : null
  if (low !== null && high !== null) return (low + high) / 2
  return low ?? high
}

function comparisonTone(current: number, reference: number, definition: MeasurementDefinition): ComparisonTone {
  const target = targetPoint(definition)
  if (target === null) return 'neutral'
  const threshold = 0.5 * 10 ** -definition.decimals
  const distanceChange = Math.abs(current - target) - Math.abs(reference - target)
  if (Math.abs(distanceChange) < threshold) return 'neutral'
  return distanceChange < 0 ? 'toward-target' : 'away-from-target'
}

function comparison(member: MeasurementGroupMember): { label: string; tone: ComparisonTone } {
  const displayed = displayedValue(member)
  if (!displayed) return { label: snapshotActive.value ? 'Not measured' : 'No measurements', tone: 'neutral' }

  const latest = selectedRangeLatestValue(member)
  const comparingWithLatest = snapshotActive.value && latest?.event.id !== displayed.event.id
  const reference = comparingWithLatest
    ? latest
    : previousValue(member, displayed.event.id)
  const comparisonSuffix = comparingWithLatest ? ' vs latest' : ''

  if (!reference) return { label: 'No previous value', tone: 'neutral' }
  const delta = displayed.value.value - reference.value.value
  const threshold = 0.5 * 10 ** -member.definition.decimals
  if (Math.abs(delta) < threshold) return { label: `No change${comparisonSuffix}`, tone: 'neutral' }
  return {
    label: `${formatDelta(delta, member.definition)}${comparisonSuffix}`,
    tone: comparisonTone(displayed.value.value, reference.value.value, member.definition),
  }
}

const memberComparisons = computed(() => new Map(visibleMembers.value.map((member) => [member.definition.id, comparison(member)])))

function memberComparison(member: MeasurementGroupMember) {
  return memberComparisons.value.get(member.definition.id) ?? { label: 'No measurements', tone: 'neutral' as const }
}

function selectedSeriesValue(definition: MeasurementDefinition) {
  return selectedEvent.value?.values.find((value) => value.definition_id === definition.id) ?? null
}

const selectedX = computed(() => {
  const event = selectedEvent.value
  const timestamp = event ? measurementEventChartTimestamp(event, effectiveTimeZone.value) : Number.NaN
  if (!Number.isFinite(timestamp) || !chart.value.xTicks.length) return null
  const timeRange = chart.value.maxTime - chart.value.minTime
  if (timestamp < chart.value.minTime || timestamp > chart.value.maxTime) return null
  return chart.value.plot.left + (timeRange ? (timestamp - chart.value.minTime) / timeRange : 0.5) * (chart.value.plot.right - chart.value.plot.left)
})

watch(groupEvents, (events) => {
  const eventIds = new Set(events.map((event) => event.id))
  if (previewEventId.value !== null && !eventIds.has(previewEventId.value)) previewEventId.value = null
  if (pinnedEventId.value !== null && !eventIds.has(pinnedEventId.value)) setPinnedEvent(null)
}, { immediate: true })

watch(() => props.initialEventId, (initialEventId, previous) => {
  if (initialEventId !== previous) ignoredInitialEventId.value = null
})

watch([() => props.initialEventId, groupEvents], ([initialEventId, events]) => {
  if (initialEventId === null) {
    if (pinnedEventId.value !== null) setPinnedEvent(null, false)
    return
  }
  if (initialEventId !== ignoredInitialEventId.value && events.some((event) => event.id === initialEventId)) {
    previewEventId.value = null
    setPinnedEvent(initialEventId, false)
  }
}, { immediate: true })

watch(requestedEventMissing, (missing) => {
  if (!missing || props.initialEventId === null) {
    lastMissingEventTargetKey = null
    return
  }
  const target: MeasurementMissingTarget = {
    kind: 'event',
    id: props.initialEventId,
    groupId: selectedGroup.value?.id ?? null,
  }
  const key = `${target.groupId ?? ''}:${target.id}`
  if (key === lastMissingEventTargetKey) return
  lastMissingEventTargetKey = key
  emit('targetMissing', target)
}, { immediate: true })

watch(
  [requestedDefinitionMissing, () => props.initialDefinitionId, () => selectedGroup.value?.id ?? null],
  ([missing, initialDefinitionId, groupId]) => {
    if (!missing || initialDefinitionId === null) {
      lastMissingDefinitionTargetKey = null
      return
    }
    const target: MeasurementMissingTarget = {
      kind: 'definition',
      id: initialDefinitionId,
      groupId,
    }
    const key = `${target.groupId ?? ''}:${target.id}`
    if (key === lastMissingDefinitionTargetKey) return
    lastMissingDefinitionTargetKey = key
    emit('targetMissing', target)
  },
  { immediate: true },
)

const rangePresetOptions: Array<{ value: Exclude<MeasurementDateRangePreset, 'custom'>; label: string }> = [
  { value: '7d', label: '7d' },
  { value: '30d', label: '30d' },
  { value: '90d', label: '90d' },
  { value: '1y', label: '1y' },
  { value: 'all', label: 'All' },
]

function chooseRangePreset(preset: Exclude<MeasurementDateRangePreset, 'custom'>) {
  applyRange({ ...measurementPresetDateRange(preset, new Date(), effectiveTimeZone.value), preset })
}

function showCustomRange() {
  rangePreset.value = 'custom'
  if (customPickerStart.value === null && groupEvents.value.length) {
    customPickerStart.value = measurementEventDateKey(groupEvents.value[0], effectiveTimeZone.value)
  }
  if (customPickerEnd.value === null && groupEvents.value.length) {
    customPickerEnd.value = measurementEventDateKey(groupEvents.value[groupEvents.value.length - 1], effectiveTimeZone.value)
  }
}

function commitCustomRange() {
  const nextFrom = validDateKey(customPickerStart.value) ? customPickerStart.value : null
  const nextTo = validDateKey(customPickerEnd.value) ? customPickerEnd.value : null
  if (customRangeInvalid.value) return
  applyRange({
    dateFrom: nextFrom,
    dateTo: nextTo,
    preset: nextFrom === null && nextTo === null ? 'all' : 'custom',
  })
}

function updateCustomStart(event: Event) {
  customPickerStart.value = (event.target as HTMLInputElement).value || null
  commitCustomRange()
}

function updateCustomEnd(event: Event) {
  customPickerEnd.value = (event.target as HTMLInputElement).value || null
  commitCustomRange()
}

function copyFocusedDefinition() {
  return selectedGroup.value?.chart_mode === 'all' ? null : selectedMember.value?.definition ?? null
}

function requestCopyEvent(event: MeasurementEvent) {
  emit('copyEvent', event, copyFocusedDefinition())
}

function requestCopyView() {
  if (!selectedGroup.value) return
  emit('copyView', {
    groupId: selectedGroup.value.id,
    definitionId: selectedGroup.value.chart_mode === 'all' ? null : selectedMember.value?.definition.id ?? null,
    dateFrom: dateFrom.value,
    dateTo: dateTo.value,
  })
}

function chartPointerX(event: PointerEvent | MouseEvent) {
  const svg = event.currentTarget as SVGSVGElement
  const bounds = svg.getBoundingClientRect()
  if (!bounds.width) return null
  return ((event.clientX - bounds.left) / bounds.width) * chart.value.width
}

function beginBrush(event: PointerEvent) {
  if (event.button !== 0 || chart.value.maxTime <= chart.value.minTime) return
  const x = chartPointerX(event)
  if (x === null || x < chart.value.plot.left || x > chart.value.plot.right) return
  brushPointerId.value = event.pointerId
  brushStartX.value = x
  brushCurrentX.value = x
  brushMoved.value = false
  chartSvg.value?.setPointerCapture?.(event.pointerId)
}

function updateBrush(event: PointerEvent) {
  if (brushPointerId.value !== event.pointerId || brushStartX.value === null) {
    previewAt(event)
    return
  }
  const x = chartPointerX(event)
  if (x === null) return
  brushCurrentX.value = Math.max(chart.value.plot.left, Math.min(chart.value.plot.right, x))
  brushMoved.value = Math.abs(brushCurrentX.value - brushStartX.value) >= 6
  if (brushMoved.value) {
    previewEventId.value = null
    event.preventDefault()
  }
}

function finishBrush(event: PointerEvent) {
  if (brushPointerId.value !== event.pointerId || brushStartX.value === null || brushCurrentX.value === null) return
  const start = Math.max(chart.value.plot.left, Math.min(chart.value.plot.right, brushStartX.value))
  const end = Math.max(chart.value.plot.left, Math.min(chart.value.plot.right, brushCurrentX.value))
  const moved = brushMoved.value && Math.abs(end - start) >= 8
  chartSvg.value?.releasePointerCapture?.(event.pointerId)
  brushPointerId.value = null
  brushStartX.value = null
  brushCurrentX.value = null
  brushMoved.value = false
  if (!moved) return

  const plotWidth = chart.value.plot.right - chart.value.plot.left
  const domain = chart.value.maxTime - chart.value.minTime
  const fromTime = chart.value.minTime + ((Math.min(start, end) - chart.value.plot.left) / plotWidth) * domain
  const toTime = chart.value.minTime + ((Math.max(start, end) - chart.value.plot.left) / plotWidth) * domain
  applyRange({
    dateFrom: measurementDateKeyInTimeZone(new Date(fromTime), effectiveTimeZone.value),
    dateTo: measurementDateKeyInTimeZone(new Date(toTime), effectiveTimeZone.value),
    preset: 'custom',
  })
  suppressNextChartClick = true
  setTimeout(() => { suppressNextChartClick = false }, 0)
}

function cancelBrush(event: PointerEvent) {
  if (brushPointerId.value !== event.pointerId) return
  brushPointerId.value = null
  brushStartX.value = null
  brushCurrentX.value = null
  brushMoved.value = false
}

const brushOverlay = computed(() => {
  if (!brushMoved.value || brushStartX.value === null || brushCurrentX.value === null) return null
  return {
    x: Math.min(brushStartX.value, brushCurrentX.value),
    width: Math.abs(brushCurrentX.value - brushStartX.value),
  }
})

function eventIdAt(event: PointerEvent | MouseEvent) {
  const svg = event.currentTarget as SVGSVGElement
  const bounds = svg.getBoundingClientRect()
  const points = chart.value.series.flatMap((series) => series.points)
  if (!bounds.width || !points.length) return null
  const pointerX = ((event.clientX - bounds.left) / bounds.width) * chart.value.width
  return points.reduce((nearest, point) => Math.abs(point.x - pointerX) < Math.abs(nearest.x - pointerX) ? point : nearest).eventId
}

function previewAt(event: PointerEvent) {
  if (event.pointerType === 'touch' || pinnedEventId.value !== null) return
  previewEventId.value = eventIdAt(event)
}

function pinAt(event: MouseEvent) {
  if (suppressNextChartClick) return
  if (pinnedEventId.value !== null) {
    resetSnapshot()
    return
  }
  const eventId = eventIdAt(event)
  if (eventId === null) return
  setPinnedEvent(eventId)
  previewEventId.value = null
}

function clearPreview() {
  previewEventId.value = null
}

function resetSnapshot() {
  previewEventId.value = null
  ignoredInitialEventId.value = props.initialEventId
  setPinnedEvent(null, true, props.initialEventId !== null)
}

function requestClearMissingDefinition() {
  emit('update:selectedDefinitionId', null)
}

function setPinnedEvent(eventId: EntityId | null, notify = true, forceNotify = false) {
  if (pinnedEventId.value === eventId) {
    if (notify && forceNotify) emit('update:pinnedEventId', eventId)
    return
  }
  pinnedEventId.value = eventId
  if (notify) emit('update:pinnedEventId', eventId)
}

function moveSelection(event: KeyboardEvent) {
  if (event.key === 'Escape') {
    resetSnapshot()
    return
  }
  if (!['ArrowLeft', 'ArrowRight', 'Home', 'End'].includes(event.key)) return
  const events = visibleGroupEvents.value.filter((row) => chartMembers.value.some((member) => row.values.some((value) => value.definition_id === member.definition.id)))
  if (!events.length) return
  event.preventDefault()
  const current = Math.max(0, events.findIndex((row) => row.id === selectedEvent.value?.id))
  const index = event.key === 'Home' ? 0 : event.key === 'End' ? events.length - 1 : event.key === 'ArrowLeft' ? Math.max(0, current - 1) : Math.min(events.length - 1, current + 1)
  previewEventId.value = null
  setPinnedEvent(events[index].id)
}

function chooseGroup(group: MeasurementGroup) {
  ignoredInitialEventId.value = props.initialEventId
  previewEventId.value = null
  setPinnedEvent(null, true, props.initialEventId !== null)
  selectedGroupId.value = group.id
}

function clearComparisonNotice() {
  comparisonNotice.value = ''
  if (comparisonNoticeTimer !== null) clearTimeout(comparisonNoticeTimer)
  comparisonNoticeTimer = null
}

function showComparisonNotice(message: string) {
  clearComparisonNotice()
  comparisonNotice.value = message
  comparisonNoticeTimer = setTimeout(clearComparisonNotice, 2800)
}

function isChartMember(member: MeasurementGroupMember) {
  return chartMembers.value.some((item) => item.definition.id === member.definition.id)
}

function chartMemberStyle(member: MeasurementGroupMember) {
  const index = chartMembers.value.findIndex((item) => item.definition.id === member.definition.id)
  return index < 0 ? undefined : { '--measurement-member-active-color': props.seriesColors[index % props.seriesColors.length] }
}

function chooseMember(member: MeasurementGroupMember, event: MouseEvent) {
  const selected = selectedMember.value
  if (!event.shiftKey || selectedGroup.value?.chart_mode === 'all' || !selected) {
    clearComparisonNotice()
    comparedDefinitionIds.value = []
    selectedDefinitionId.value = member.definition.id
    return
  }

  const definitionId = member.definition.id
  if (definitionId === selected.definition.id) {
    const [nextDefinitionId, ...remainingIds] = comparedDefinitionIds.value
    if (nextDefinitionId !== undefined) {
      selectedDefinitionId.value = nextDefinitionId
      comparedDefinitionIds.value = remainingIds
    }
    clearComparisonNotice()
    return
  }

  if (comparedDefinitionIds.value.includes(definitionId)) {
    comparedDefinitionIds.value = comparedDefinitionIds.value.filter((id) => id !== definitionId)
    clearComparisonNotice()
    return
  }

  if (member.definition.canonical_unit !== selected.definition.canonical_unit) {
    showComparisonNotice('Only parameters with the same unit can share one graph')
    return
  }

  comparedDefinitionIds.value = [...comparedDefinitionIds.value, definitionId]
  clearComparisonNotice()
}

function updateChartWidth() {
  const width = chartSvg.value?.getBoundingClientRect().width
  if (width && Math.abs(width - chartWidth.value) >= 1) chartWidth.value = Math.round(width)
}

onMounted(() => {
  chartObserver = new ResizeObserver(updateChartWidth)
  if (chartSvg.value) chartObserver.observe(chartSvg.value)
  selectionValueObserver = new ResizeObserver(updateSelectionValueOverflow)
  if (selectionValueEl.value) selectionValueObserver.observe(selectionValueEl.value)
  updateChartWidth()
  updateSelectionValueOverflow()
})
onBeforeUnmount(() => {
  chartObserver?.disconnect()
  selectionValueObserver?.disconnect()
  clearComparisonNotice()
})
watch(chartSvg, (svg, previous) => {
  if (previous) chartObserver?.unobserve(previous)
  if (svg) chartObserver?.observe(svg)
  updateChartWidth()
})
watch(selectionValueEl, (element, previous) => {
  if (previous) selectionValueObserver?.unobserve(previous)
  if (element) selectionValueObserver?.observe(element)
  void nextTick(updateSelectionValueOverflow)
})
watch(selectedChartSummary, () => {
  void nextTick(updateSelectionValueOverflow)
}, { flush: 'post' })
</script>

<template>
  <n-spin :show="loading">
    <div v-if="groups.length" class="measurement-explorer" :class="{ 'measurement-explorer--compact': compact }">
      <nav v-if="showGroupNavigation" class="measurement-groups" aria-label="Measurement groups">
        <button
          v-for="group in groups"
          :key="group.id"
          type="button"
          class="measurement-group-card"
          :class="{ 'measurement-group-card--active': group.id === selectedGroup?.id }"
          :aria-pressed="group.id === selectedGroup?.id"
          @click="chooseGroup(group)"
        >
          <span>{{ group.name }}</span>
          <strong>{{ groupSummary(group) }}</strong>
        </button>
      </nav>

      <section v-if="selectedGroup" class="measurement-panel">
        <header class="measurement-panel__header">
          <div>
            <div class="measurement-eyebrow">{{ selectedGroup.kind }}</div>
            <h2>{{ selectedGroup.name }}</h2>
          </div>
          <div v-if="selectedEvent" class="measurement-selection" aria-live="polite" aria-atomic="true">
            <div class="measurement-selection__mode">
              <span>{{ selectionMode }}</span>
              <button v-if="pinnedEventId !== null" type="button" @click="resetSnapshot">Back to latest</button>
              <button v-if="pinnedEventId !== null && selectedEvent" type="button" @click="requestCopyEvent(selectedEvent)">Copy link</button>
            </div>
            <strong
              ref="selectionValueEl"
              class="measurement-selection__value"
              :class="{ 'measurement-selection__value--overflowing': selectionValueOverflowing }"
            >{{ selectedChartSummary }}</strong>
            <span :title="eventDateTitle(selectedEvent)">
              {{ eventDisplayDate(selectedEvent) }}<template v-if="eventPrecisionLabel(selectedEvent)"> · {{ eventPrecisionLabel(selectedEvent) }}</template> · {{ eventContextLabel(selectedEvent) }}
            </span>
          </div>
        </header>

        <div v-if="requestedEventMissing" class="measurement-target-missing" role="alert">
          <span>Requested measurement event is unavailable.</span>
          <button type="button" @click="resetSnapshot">Show latest</button>
        </div>

        <div v-if="requestedDefinitionMissing" class="measurement-target-missing" role="alert">
          <span>Requested measurement parameter is unavailable in this group.</span>
          <button type="button" @click="requestClearMissingDefinition">Show default parameter</button>
        </div>

        <div v-if="!requestedDefinitionMissing && selectedGroup.chart_mode !== 'all' && visibleMembers.length > 1" class="measurement-members">
          <button
            v-for="member in visibleMembers"
            :key="member.definition.id"
            type="button"
            class="measurement-member"
            :class="{
              'measurement-member--active': isChartMember(member),
              'measurement-member--missing': snapshotActive && !displayedValue(member),
            }"
            :style="chartMemberStyle(member)"
            :aria-pressed="isChartMember(member)"
            title="Select parameter · Shift-click to compare matching units"
            @click="chooseMember(member, $event)"
          >
            <span :title="member.definition.name">{{ member.definition.name }}</span>
            <strong v-if="displayedValue(member)" class="measurement-member__value">{{ formatNumber(displayedValue(member)!.value.value, member.definition) }}</strong>
            <strong v-else class="measurement-member__value">—</strong>
            <small
              class="measurement-member__comparison"
              :class="`measurement-member__comparison--${memberComparison(member).tone}`"
            >{{ memberComparison(member).label }}</small>
          </button>
        </div>

        <div v-if="!requestedDefinitionMissing" class="measurement-chart-card">
          <div class="measurement-chart-title">
            <div>
              <span class="measurement-eyebrow">Trend</span>
              <strong>{{ chartTitle }}</strong>
              <small
                v-if="selectedGroup.chart_mode !== 'all' && visibleMembers.length > 1"
                class="measurement-compare-hint"
                :class="{ 'measurement-compare-hint--error': comparisonNotice }"
              >{{ comparisonNotice || 'Shift-click matching units to compare' }}</small>
            </div>
            <div v-if="chart.series.length > 1 || chart.targets.length" class="measurement-legend">
              <span v-for="series in chart.series" :key="series.definition.id">
                <i :style="{ background: series.color }" />{{ series.definition.short_name || series.definition.name }}
                <b v-if="chart.series.length > 1 && selectedEvent">{{ selectedSeriesValue(series.definition) ? formatNumber(selectedSeriesValue(series.definition)!.value, series.definition) : '—' }}</b>
              </span>
              <span v-for="target in chart.targets" :key="`target-${target.definitionId}`" class="measurement-target-label"><i :style="{ background: target.color }" />{{ target.label }}</span>
            </div>
          </div>
          <div class="measurement-range-toolbar">
            <div class="measurement-range-presets" role="group" aria-label="Chart date range">
              <button
                v-for="option in rangePresetOptions"
                :key="option.value"
                type="button"
                :class="{ 'measurement-range-preset--active': rangePreset === option.value }"
                :aria-pressed="rangePreset === option.value"
                @click="chooseRangePreset(option.value)"
              >{{ option.label }}</button>
              <button
                type="button"
                :class="{ 'measurement-range-preset--active': rangePreset === 'custom' }"
                :aria-pressed="rangePreset === 'custom'"
                @click="showCustomRange"
              >Custom</button>
            </div>
            <div v-if="rangePreset === 'custom'" class="measurement-date-pickers">
              <input
                :value="customPickerStart ?? ''"
                :max="customPickerEnd ?? undefined"
                :aria-invalid="customRangeInvalid"
                type="date"
                aria-label="Chart range start date"
                @input="updateCustomStart"
              >
              <span>–</span>
              <input
                :value="customPickerEnd ?? ''"
                :min="customPickerStart ?? undefined"
                :aria-invalid="customRangeInvalid"
                type="date"
                aria-label="Chart range end date"
                @input="updateCustomEnd"
              >
            </div>
            <small v-if="rangePreset === 'custom' && customRangeInvalid" class="measurement-date-range-error" role="alert">
              Start date must be on or before end date.
            </small>
            <div class="measurement-range-actions">
              <button v-if="rangePreset !== 'all'" type="button" @click="chooseRangePreset('all')">Reset</button>
              <n-button quaternary size="small" aria-label="Copy link to current chart view" @click="requestCopyView">
                <template #icon><n-icon :component="CopyOutline" /></template>
                Copy view
              </n-button>
            </div>
          </div>
          <svg
            ref="chartSvg"
            class="measurement-chart"
            :viewBox="`0 0 ${chart.width} ${chart.height}`"
            role="img"
            tabindex="0"
            :aria-label="`${selectedGroup.name} trend. Hover to preview, click to pin, drag horizontally to zoom, and use arrow keys to move between events.`"
            @pointerdown="beginBrush"
            @pointermove="updateBrush"
            @pointerup="finishBrush"
            @pointercancel="cancelBrush"
            @pointerleave="clearPreview"
            @click="pinAt"
            @keydown="moveSelection"
          >
            <template v-for="target in chart.targets" :key="`target-range-${target.definitionId}`">
              <rect
                :x="chart.plot.left"
                :y="Math.min(target.top, target.bottom)"
                :width="chart.plot.right - chart.plot.left"
                :height="Math.abs(target.bottom - target.top)"
                :fill="target.color"
                class="measurement-target-band"
              />
              <line v-if="target.lowY !== null" :x1="chart.plot.left" :x2="chart.plot.right" :y1="target.lowY" :y2="target.lowY" :stroke="target.color" class="measurement-target-boundary" />
              <line v-if="target.highY !== null" :x1="chart.plot.left" :x2="chart.plot.right" :y1="target.highY" :y2="target.highY" :stroke="target.color" class="measurement-target-boundary" />
            </template>
            <template v-for="tick in chart.gridTicks" :key="`grid-y-${tick.y}`">
              <line :x1="chart.plot.left" :x2="chart.plot.right" :y1="tick.y" :y2="tick.y" class="measurement-grid-line" />
            </template>
            <template v-for="tick in chart.leftTicks" :key="`left-y-${tick.y}`">
              <text :x="chart.plot.left - 8" :y="tick.y + 4" text-anchor="end" class="measurement-axis-label">{{ tick.label }}</text>
            </template>
            <template v-for="tick in chart.rightTicks" :key="`right-y-${tick.y}`">
              <text :x="chart.plot.right + 8" :y="tick.y + 4" text-anchor="start" class="measurement-axis-label">{{ tick.label }}</text>
            </template>
            <text v-if="leftAxisUnit" :x="4" :y="12" class="measurement-axis-label">{{ leftAxisUnit }}</text>
            <text v-if="rightAxisUnit && chart.rightTicks.length" :x="chart.width - 4" :y="12" text-anchor="end" class="measurement-axis-label">{{ rightAxisUnit }}</text>
            <template v-for="tick in chart.xTicks" :key="`x-${tick.x}`">
              <text :x="tick.x" :y="chart.height - 10" :text-anchor="tick.anchor" class="measurement-axis-label">{{ tick.label }}</text>
            </template>
            <template v-for="series in chart.series" :key="series.definition.id">
              <path v-if="series.points.length > 1" :d="series.path" fill="none" :stroke="series.color" stroke-width="2.5" stroke-linecap="round" stroke-linejoin="round" />
              <g v-for="point in series.points" :key="`${series.definition.id}-${point.eventId}`">
                <circle
                  v-if="point.eventId === selectedEvent?.id"
                  :cx="point.x"
                  :cy="point.y"
                  r="6"
                  fill="var(--card-color, var(--color-surface-1, #1d1d20))"
                  :stroke="series.color"
                  stroke-width="2"
                  class="measurement-selected-point"
                />
                <circle :cx="point.x" :cy="point.y" r="3" :fill="series.color" />
              </g>
            </template>
            <rect
              v-if="brushOverlay"
              :x="brushOverlay.x"
              :y="chart.plot.top"
              :width="brushOverlay.width"
              :height="chart.plot.bottom - chart.plot.top"
              class="measurement-brush-selection"
            />
            <line v-if="selectedX !== null" :x1="selectedX" :x2="selectedX" :y1="chart.plot.top" :y2="chart.plot.bottom" class="measurement-cursor" />
            <text v-if="!chart.series.length" :x="chart.width / 2" :y="chart.height / 2" text-anchor="middle" class="measurement-empty-chart">No measurements yet</text>
          </svg>
        </div>

        <div v-if="showHistory" class="measurement-history">
          <div class="measurement-history__title"><span class="measurement-eyebrow">History</span><strong>{{ historyEvents.length }} events</strong></div>
          <div v-if="historyEvents.length" class="measurement-history__list">
            <article v-for="event in recentHistoryEvents" :key="event.id" class="measurement-history-row">
              <div>
                <strong :title="eventDateTitle(event)">{{ eventDisplayDate(event) }}</strong>
                <span><b v-if="eventPrecisionLabel(event)" class="measurement-date-only">{{ eventPrecisionLabel(event) }}</b><template v-if="eventPrecisionLabel(event)"> · </template>{{ eventContextLabel(event) }}<template v-if="event.notes"> · {{ event.notes }}</template></span>
              </div>
              <div class="measurement-history-values">
                <span v-for="item in inlineHistoryValues(event)" :key="item.value.id">
                  {{ item.definition.short_name || item.definition.name }}
                  <strong>{{ formatNumber(item.value.value, item.definition) }}</strong>
                </span>
                <span v-if="hiddenInlineHistoryValueCount(event)" class="measurement-history-values__more">+{{ hiddenInlineHistoryValueCount(event) }} more</span>
              </div>
              <div class="measurement-history-actions">
                <n-button quaternary circle size="small" aria-label="Copy link to measurement event" @click="requestCopyEvent(event)">
                  <template #icon><n-icon :component="CopyOutline" /></template>
                </n-button>
                <n-popconfirm v-if="allowDelete" @positive-click="emit('delete', event)">
                  <template #trigger>
                    <n-button quaternary circle size="small" type="error" :loading="deletingId === event.id" aria-label="Delete measurement event">
                      <template #icon><n-icon :component="TrashOutline" /></template>
                    </n-button>
                  </template>
                  {{ deleteConfirmation(event) }}
                </n-popconfirm>
              </div>
            </article>
            <button v-if="historyDrawerAvailable" type="button" class="measurement-history__view-all" @click="historyOpen = true">
              View all · {{ historyEvents.length }}
            </button>
          </div>
          <div v-else class="measurement-history__empty">No events in this group yet.</div>
        </div>
      </section>
    </div>
    <div v-else-if="loading" class="measurement-repository-empty" role="status" aria-live="polite">Loading measurements…</div>
    <div v-else class="measurement-repository-empty" role="status">No measurement groups available.</div>

    <n-drawer v-if="showHistory" v-model:show="historyOpen" placement="right" width="min(620px, 100vw)">
      <n-drawer-content :title="`${selectedGroup?.name ?? 'Measurement'} history`" closable>
        <div class="measurement-history-drawer">
          <section v-for="month in historyMonths" :key="month.label" class="measurement-history-month">
            <header>{{ month.label }}</header>
            <div class="measurement-history__list">
              <article v-for="event in month.events" :key="event.id" class="measurement-history-row">
                <div>
                  <strong :title="eventDateTitle(event)">{{ eventDisplayDate(event) }}</strong>
                  <span><b v-if="eventPrecisionLabel(event)" class="measurement-date-only">{{ eventPrecisionLabel(event) }}</b><template v-if="eventPrecisionLabel(event)"> · </template>{{ eventContextLabel(event) }}<template v-if="event.notes"> · {{ event.notes }}</template></span>
                </div>
                <div class="measurement-history-values">
                  <span v-for="item in visibleEventValues(event)" :key="item.value.id">
                    {{ item.definition.short_name || item.definition.name }}
                    <strong>{{ formatNumber(item.value.value, item.definition) }}</strong>
                  </span>
                </div>
                <div class="measurement-history-actions">
                  <n-button quaternary circle size="small" aria-label="Copy link to measurement event" @click="requestCopyEvent(event)">
                    <template #icon><n-icon :component="CopyOutline" /></template>
                  </n-button>
                  <n-popconfirm v-if="allowDelete" @positive-click="emit('delete', event)">
                    <template #trigger>
                      <n-button quaternary circle size="small" type="error" :loading="deletingId === event.id" aria-label="Delete measurement event">
                        <template #icon><n-icon :component="TrashOutline" /></template>
                      </n-button>
                    </template>
                    {{ deleteConfirmation(event) }}
                  </n-popconfirm>
                </div>
              </article>
            </div>
          </section>
        </div>
      </n-drawer-content>
    </n-drawer>
  </n-spin>
</template>

<style scoped>
.measurement-explorer { display: grid; gap: 18px; }
.measurement-groups { display: grid; grid-template-columns: repeat(auto-fit, minmax(170px, 1fr)); gap: 10px; }
.measurement-group-card, .measurement-member { appearance: none; color: inherit; text-align: left; cursor: pointer; border: 1px solid var(--border-color, rgba(255,255,255,.1)); background: var(--card-color, var(--color-surface-1, #1d1d20)); transition: border-color .18s ease, background .18s ease, transform .18s ease; }
.measurement-group-card { min-width: 0; min-height: 82px; border-radius: 14px; padding: 14px 16px; display: grid; align-content: space-between; gap: 8px; overflow: hidden; }
.measurement-group-card span { display: block; min-width: 0; overflow: hidden; color: var(--text-color-3, #90909a); font-size: var(--inator-font-body); white-space: nowrap; -webkit-mask-image: linear-gradient(to right, #000 0, #000 calc(100% - 18px), transparent 100%); mask-image: linear-gradient(to right, #000 0, #000 calc(100% - 18px), transparent 100%); }
.measurement-group-card strong { display: block; min-width: 0; overflow: hidden; white-space: nowrap; font-size: var(--inator-font-section); -webkit-mask-image: linear-gradient(to right, #000 0, #000 calc(100% - 18px), transparent 100%); mask-image: linear-gradient(to right, #000 0, #000 calc(100% - 18px), transparent 100%); }
.measurement-group-card:hover, .measurement-member:hover { border-color: color-mix(in srgb, var(--color-brand, var(--primary-color, #ff805d)) 45%, transparent); transform: translateY(-1px); }
.measurement-group-card:focus-visible { outline: 2px solid color-mix(in srgb, var(--color-brand, var(--primary-color, #ff805d)) 70%, transparent); outline-offset: 2px; }
.measurement-group-card--active { border-color: var(--color-brand, var(--primary-color, #ff805d)); background: color-mix(in srgb, var(--color-brand, var(--primary-color, #ff805d)) 10%, transparent); }
.measurement-panel { border: 1px solid var(--border-color, rgba(255,255,255,.1)); border-radius: 18px; background: var(--card-color, var(--color-surface-1, #1d1d20)); overflow: hidden; }
.measurement-panel__header { min-height: 109px; padding: 18px 20px; display: flex; align-items: center; justify-content: space-between; gap: 20px; border-bottom: 1px solid var(--border-color, rgba(255,255,255,.08)); }
.measurement-panel__header h2 { margin: 3px 0 0; font-size: var(--inator-font-title); }
.measurement-target-missing { display: flex; align-items: center; justify-content: space-between; gap: 12px; padding: 12px 20px; border-bottom: 1px solid color-mix(in srgb, var(--color-warning, #fbbf24) 30%, transparent); color: var(--color-warning, #fbbf24); background: color-mix(in srgb, var(--color-warning, #fbbf24) 8%, transparent); font-size: var(--inator-font-caption); font-weight: 700; }
.measurement-target-missing button { appearance: none; flex: none; border: 0; padding: 2px; color: inherit; background: transparent; cursor: pointer; font: inherit; text-decoration: underline; text-underline-offset: 2px; }
.measurement-target-missing button:focus-visible { outline: 2px solid currentColor; outline-offset: 2px; }
.measurement-eyebrow { color: var(--text-color-3, #90909a); font-size: var(--inator-font-caption); letter-spacing: .14em; text-transform: uppercase; }
.measurement-selection { display: grid; min-width: 0; max-width: 70%; justify-items: end; gap: 3px; text-align: right; }
.measurement-selection__value { display: block; max-width: 100%; overflow: hidden; font-size: var(--inator-font-control); white-space: nowrap; }
.measurement-selection__value--overflowing { -webkit-mask-image: linear-gradient(to right, #000 0, #000 calc(100% - 18px), transparent 100%); mask-image: linear-gradient(to right, #000 0, #000 calc(100% - 18px), transparent 100%); }
.measurement-selection > span { color: var(--text-color-3, #90909a); font-size: var(--inator-font-caption); }
.measurement-selection__mode { display: flex; min-height: 24px; align-items: center; justify-content: flex-end; gap: 8px; }
.measurement-selection__mode > span { color: var(--color-brand, var(--primary-color, #ff805d)); font-size: var(--inator-font-label); font-weight: 700; letter-spacing: .12em; text-transform: uppercase; }
.measurement-selection__mode button { appearance: none; flex: none; min-height: 24px; margin: -4px; border: 0; border-radius: 5px; padding: 4px; color: var(--text-color-3, #90909a); background: transparent; cursor: pointer; font: inherit; font-size: var(--inator-font-caption); white-space: nowrap; text-decoration: underline; text-underline-offset: 2px; }
.measurement-selection__mode button:hover { color: var(--text-color-1, #fff); }
.measurement-selection__mode button:focus-visible { outline: 2px solid color-mix(in srgb, var(--color-brand, var(--primary-color, #ff805d)) 65%, transparent); outline-offset: 1px; }
.measurement-members { display: grid; grid-template-columns: repeat(auto-fit, minmax(145px, 1fr)); gap: 0; background: var(--color-surface-inset, #17171b); border-bottom: 1px solid var(--border-color, rgba(255,255,255,.08)); }
.measurement-member { min-width: 0; min-height: 92px; overflow: hidden; border: 0; background: var(--color-surface-inset, #17171b); padding: 14px 16px; display: grid; gap: 4px; box-shadow: inset -1px -1px var(--border-color, rgba(255,255,255,.08)); transform: none; }
.measurement-member > span {
  display: block;
  min-width: 0;
  overflow: hidden;
  color: var(--text-color-3, #90909a);
  font-size: var(--inator-font-caption);
  white-space: nowrap;
  -webkit-mask-image: linear-gradient(to right, #000 0, #000 calc(100% - 18px), transparent 100%);
  mask-image: linear-gradient(to right, #000 0, #000 calc(100% - 18px), transparent 100%);
}
.measurement-member strong { font-size: var(--inator-font-heading); font-variant-numeric: tabular-nums; }
.measurement-member__value { display: block; min-width: 0; overflow: hidden; white-space: nowrap; -webkit-mask-image: linear-gradient(to right, #000 0, #000 calc(100% - 18px), transparent 100%); mask-image: linear-gradient(to right, #000 0, #000 calc(100% - 18px), transparent 100%); }
.measurement-member small { color: var(--text-color-3, #777780); font-size: var(--inator-font-label); }
.measurement-member small.measurement-member__comparison {
  display: block;
  min-width: 0;
  overflow: hidden;
  color: var(--text-color-3, var(--color-text-muted, #a0a0a8));
  white-space: nowrap;
  -webkit-mask-image: linear-gradient(to right, #000 0, #000 calc(100% - 18px), transparent 100%);
  mask-image: linear-gradient(to right, #000 0, #000 calc(100% - 18px), transparent 100%);
}
.measurement-member small.measurement-member__comparison--toward-target { color: var(--color-success, #5be7a9); }
.measurement-member small.measurement-member__comparison--away-from-target { color: var(--color-danger, #ff8fa1); }
.measurement-member--missing { opacity: .62; }
.measurement-member--active { box-shadow: inset -1px -1px var(--border-color, rgba(255,255,255,.08)), inset 0 -2px var(--measurement-member-active-color, var(--color-brand, var(--primary-color, #ff805d))); background: color-mix(in srgb, var(--measurement-member-active-color, var(--color-brand, var(--primary-color, #ff805d))) 7%, var(--color-surface-inset, #17171b)); }
.measurement-member:focus-visible { outline: 2px solid color-mix(in srgb, var(--measurement-member-active-color, var(--color-brand, var(--primary-color, #ff805d))) 72%, transparent); outline-offset: -3px; }
.measurement-chart-card { padding: 18px 20px 8px; border-bottom: 1px solid var(--border-color, rgba(255,255,255,.08)); }
.measurement-chart-title { display: flex; justify-content: space-between; align-items: end; gap: 16px; margin-bottom: 8px; }
.measurement-chart-title > div:first-child { display: grid; gap: 4px; }
.measurement-range-toolbar { display: flex; min-width: 0; flex-wrap: wrap; align-items: center; gap: 8px 12px; margin: 10px 0 4px; }
.measurement-range-presets { display: inline-flex; flex-wrap: wrap; gap: 3px; padding: 3px; border-radius: 9px; background: var(--color-surface-inset, #17171b); }
.measurement-range-presets button, .measurement-range-actions > button { appearance: none; min-height: 28px; border: 0; border-radius: 7px; padding: 4px 9px; color: var(--text-color-3, #90909a); background: transparent; cursor: pointer; font: inherit; font-size: var(--inator-font-caption); font-weight: 650; }
.measurement-range-presets button:hover, .measurement-range-actions > button:hover { color: var(--text-color-1, #fff); }
.measurement-range-presets button:focus-visible, .measurement-range-actions > button:focus-visible { outline: 2px solid color-mix(in srgb, var(--color-brand, var(--primary-color, #ff805d)) 65%, transparent); outline-offset: 1px; }
.measurement-range-presets button.measurement-range-preset--active { color: var(--text-color-1, #fff); background: color-mix(in srgb, var(--color-brand, var(--primary-color, #ff805d)) 22%, transparent); }
.measurement-date-pickers { display: inline-flex; min-width: min(100%, 310px); align-items: center; gap: 6px; color: var(--text-color-3, #90909a); }
.measurement-date-pickers input { min-width: 128px; min-height: 30px; flex: 1; border: 1px solid var(--border-color, rgba(255,255,255,.12)); border-radius: 7px; padding: 3px 8px; color: var(--text-color-1, #fff); color-scheme: dark; background: var(--color-surface-inset, #17171b); font: inherit; font-size: var(--inator-font-caption); }
.measurement-date-pickers input:focus-visible { outline: 2px solid color-mix(in srgb, var(--color-brand, var(--primary-color, #ff805d)) 65%, transparent); outline-offset: 1px; }
.measurement-date-range-error { width: 100%; color: var(--color-danger, #ff8fa1); font-size: var(--inator-font-caption); font-weight: 650; }
.measurement-range-actions { display: flex; align-items: center; gap: 4px; margin-left: auto; }
.measurement-compare-hint { color: var(--text-color-3, #777780); font-size: var(--inator-font-label); font-weight: 400; white-space: nowrap; }
.measurement-compare-hint--error { color: var(--color-danger, #ff8fa1); }
.measurement-legend { display: flex; flex-wrap: wrap; justify-content: flex-end; gap: 10px; color: var(--text-color-3, #90909a); font-size: var(--inator-font-caption); }
.measurement-legend span { display: inline-flex; align-items: center; gap: 5px; }
.measurement-legend i { width: 7px; height: 7px; border-radius: 50%; }
.measurement-legend b { color: var(--text-color-1, #fff); font-weight: 600; font-variant-numeric: tabular-nums; }
.measurement-target-label { color: var(--text-color-2, #c8c8cf); }
.measurement-target-label i { opacity: .45; box-shadow: 0 0 0 1px currentColor; }
.measurement-chart { display: block; width: 100%; min-height: 225px; outline: none; touch-action: pan-y; }
.measurement-chart:focus-visible { border-radius: 8px; box-shadow: 0 0 0 2px color-mix(in srgb, var(--color-brand, var(--primary-color, #ff805d)) 75%, transparent); }
.measurement-grid-line { stroke: var(--border-color, rgba(255,255,255,.08)); stroke-width: 1; }
.measurement-target-band { opacity: .11; pointer-events: none; }
.measurement-target-boundary { stroke-width: 1; stroke-dasharray: 5 4; opacity: .42; pointer-events: none; }
.measurement-brush-selection { fill: color-mix(in srgb, var(--color-brand, var(--primary-color, #ff805d)) 24%, transparent); stroke: color-mix(in srgb, var(--color-brand, var(--primary-color, #ff805d)) 76%, transparent); stroke-width: 1; pointer-events: none; }
.measurement-axis-label { fill: var(--text-color-3, #777780); font-size: var(--inator-font-label); font-family: ui-monospace, SFMono-Regular, Menlo, monospace; }
.measurement-cursor { stroke: var(--text-color-2, #c8c8cf); stroke-width: 1; stroke-dasharray: 3 3; opacity: .75; pointer-events: none; }
.measurement-selected-point { pointer-events: none; }
.measurement-empty-chart { fill: var(--text-color-3, #777780); font-size: var(--inator-font-body); }
.measurement-history { padding: 18px 20px 20px; }
.measurement-history__title { display: flex; justify-content: space-between; align-items: center; margin-bottom: 10px; }
.measurement-history__title strong { font-size: var(--inator-font-caption); color: var(--text-color-3, #90909a); }
.measurement-history__list { display: grid; }
.measurement-history-row { display: grid; grid-template-columns: minmax(150px, .8fr) minmax(220px, 1.8fr) auto; gap: 16px; align-items: center; padding: 12px 0; border-top: 1px solid var(--border-color, rgba(255,255,255,.07)); }
.measurement-history-row > div:first-child { display: grid; gap: 3px; }
.measurement-history-row > div:first-child strong { font-size: var(--inator-font-body); }
.measurement-history-row > div:first-child span { color: var(--text-color-3, #90909a); font-size: var(--inator-font-caption); }
.measurement-date-only { color: var(--color-warning, #fbbf24); font-weight: 700; }
.measurement-history-values { display: flex; flex-wrap: wrap; gap: 7px 14px; font-size: var(--inator-font-caption); color: var(--text-color-3, #90909a); }
.measurement-history-values span { display: inline-flex; gap: 5px; align-items: baseline; }
.measurement-history-values strong { color: var(--text-color-1, #fff); font-size: var(--inator-font-caption); font-variant-numeric: tabular-nums; }
.measurement-history-values span.measurement-history-values__more { color: var(--text-color-2, #c8c8cf); font-weight: 700; }
.measurement-history-actions { display: flex; align-items: center; justify-content: flex-end; gap: 2px; }
.measurement-history__view-all { width: 100%; min-height: 38px; border: 0; border-top: 1px solid var(--border-color, rgba(255,255,255,.07)); padding: 10px 0 0; color: var(--color-brand, var(--primary-color, #ff805d)); background: transparent; cursor: pointer; font: inherit; font-size: var(--inator-font-caption); font-weight: 700; text-align: center; }
.measurement-history__view-all:hover { color: color-mix(in srgb, var(--color-brand, var(--primary-color, #ff805d)) 76%, white); }
.measurement-history__view-all:focus-visible { border-radius: 7px; outline: 2px solid color-mix(in srgb, var(--color-brand, var(--primary-color, #ff805d)) 60%, transparent); outline-offset: 2px; }
.measurement-history-drawer { display: grid; gap: 22px; }
.measurement-history-month { display: grid; gap: 6px; }
.measurement-history-month > header { position: sticky; top: 0; z-index: 1; padding: 5px 0 7px; color: var(--text-color-3, #90909a); background: var(--color-surface-1, #1d1d20); font-size: var(--inator-font-caption); font-weight: 700; letter-spacing: .12em; text-transform: uppercase; }
.measurement-history__empty, .measurement-repository-empty { color: var(--text-color-3, #90909a); padding: 32px; text-align: center; }
.measurement-explorer--compact { gap: 10px; }
.measurement-explorer--compact .measurement-panel__header { min-height: 82px; padding: 13px 16px; }
.measurement-explorer--compact .measurement-chart-card { padding: 14px 14px 6px; }
.measurement-explorer--compact .measurement-chart { min-height: 205px; }
@media (max-width: 640px) {
  .measurement-panel__header { align-items: flex-start; padding: 16px; }
  .measurement-selection { max-width: 55%; }
  .measurement-members { grid-template-columns: repeat(2, minmax(0, 1fr)); }
  .measurement-chart-card, .measurement-history { padding-left: 14px; padding-right: 14px; }
  .measurement-history-row { grid-template-columns: 1fr auto; gap: 10px; }
  .measurement-history-values { grid-column: 1 / -1; grid-row: 2; }
  .measurement-history-actions { grid-column: 2; grid-row: 1; }
  .measurement-compare-hint { display: none; }
  .measurement-range-toolbar { align-items: stretch; }
  .measurement-range-presets { width: 100%; display: grid; grid-template-columns: repeat(6, minmax(0, 1fr)); }
  .measurement-range-presets button { padding-inline: 4px; }
  .measurement-date-pickers { width: 100%; }
  .measurement-range-actions { width: 100%; justify-content: flex-end; }
}
@media (max-width: 360px) {
  .measurement-date-pickers { display: grid; grid-template-columns: minmax(0, 1fr); gap: 4px; }
  .measurement-date-pickers input { width: 100%; min-width: 0; }
  .measurement-date-pickers > span { display: none; }
  .measurement-panel__header { flex-direction: column; align-items: stretch; gap: 12px; }
  .measurement-selection { width: 100%; max-width: none; justify-items: start; text-align: left; }
  .measurement-selection__mode { justify-content: flex-start; }
}
</style>
