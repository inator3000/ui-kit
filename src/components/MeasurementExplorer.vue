<script setup lang="ts">
import { computed, onBeforeUnmount, ref, watch } from 'vue'
import { CopyOutline, TrashOutline } from '@vicons/ionicons5'
import { NButton, NDrawer, NDrawerContent, NIcon, NPopconfirm, NSpin } from 'naive-ui'
import type { EntityId } from '../types'
import type {
  MeasurementDateRange,
  MeasurementDefinition,
  MeasurementEvent,
  MeasurementGroup,
  MeasurementGroupMember,
  MeasurementMissingTarget,
  MeasurementRepository,
  MeasurementViewLinkPayload,
} from './measurementTypes'
import {
  canonicalMeasurementTimeZone,
  latestMeasurementSnapshot,
  measurementEventsInDateRange,
  measurementEventChartTimestamp,
  measurementEventsForGroup,
} from './measurementModel'
import { buildMeasurementChart } from './measurementChart'
import { useMeasurementChartInteraction } from './measurementChartInteraction'
import { measurementMemberComparison } from './measurementComparison'
import { useMeasurementExplorerLayout } from './measurementExplorerLayout'
import {
  buildMeasurementHistory,
  formatMeasurementValue,
  inlineMeasurementHistoryValueLimit,
  measurementDeleteConfirmation,
  measurementEventContextLabel,
  measurementEventDateTitle,
  measurementEventDisplayDate,
  measurementEventPrecisionLabel,
  measurementGroupSummary,
  visibleMeasurementEventValues,
} from './measurementHistory'
import { useMeasurementRange } from './measurementRange'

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
    'var(--color-brand, var(--primary-color, var(--inator-color-text-muted)))',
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
const ignoredInitialEventId = ref<EntityId | null>(null)
const comparisonNotice = ref('')
const historyOpen = ref(false)
const chartSvg = ref<SVGSVGElement | null>(null)
const selectionValueEl = ref<HTMLElement | null>(null)
const selectionValueOverflowing = ref(false)
const chartWidth = ref(760)
let comparisonNoticeTimer: ReturnType<typeof setTimeout> | null = null
let lastMissingEventTargetKey: string | null = null
let lastMissingDefinitionTargetKey: string | null = null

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
const {
  applyRange,
  chooseRangePreset,
  customPickerEnd,
  customPickerStart,
  customRangeInvalid,
  dateFrom,
  dateTo,
  rangePreset,
  rangePresetOptions,
  showCustomRange,
  updateCustomEnd,
  updateCustomStart,
} = useMeasurementRange({
  initialDateFrom: () => props.initialDateFrom,
  initialDateTo: () => props.initialDateTo,
  timeZone: effectiveTimeZone,
  groupEvents,
  onApply(range, notify) {
    previewEventId.value = null
    if (notify) {
      ignoredInitialEventId.value = props.initialEventId
      setPinnedEvent(null, true, props.initialEventId !== null)
      emit('update:dateRange', { ...range })
    }
  },
})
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

function visibleEventValues(event: MeasurementEvent) {
  return visibleMeasurementEventValues(event, visibleMembers.value)
}

const history = computed(() => buildMeasurementHistory(
  visibleGroupEvents.value,
  visibleMembers.value,
  effectiveTimeZone.value,
))
const historyEvents = computed(() => history.value.events)
const recentHistoryEvents = computed(() => history.value.recentEvents)
const historyDrawerAvailable = computed(() => history.value.drawerAvailable)
const historyMonths = computed(() => history.value.months)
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

function groupSummary(group: MeasurementGroup) {
  return measurementGroupSummary(props.repository, group)
}

function formatNumber(value: number, definition: MeasurementDefinition) {
  return formatMeasurementValue(value, definition)
}

function eventDisplayDate(event: MeasurementEvent) {
  return measurementEventDisplayDate(event, effectiveTimeZone.value)
}

function eventPrecisionLabel(event: MeasurementEvent) {
  return measurementEventPrecisionLabel(event, effectiveTimeZone.value)
}

function eventDateTitle(event: MeasurementEvent) {
  return measurementEventDateTitle(event)
}

function eventContextLabel(event: MeasurementEvent) {
  return measurementEventContextLabel(event, props.repository, selectedGroup.value)
}

function deleteConfirmation(event: MeasurementEvent) {
  return measurementDeleteConfirmation(event, props.repository)
}

function inlineHistoryValues(event: MeasurementEvent) {
  return visibleEventValues(event).slice(0, inlineMeasurementHistoryValueLimit)
}

function hiddenInlineHistoryValueCount(event: MeasurementEvent) {
  return Math.max(0, visibleEventValues(event).length - inlineMeasurementHistoryValueLimit)
}

const chart = computed(() => buildMeasurementChart({
  width: chartWidth.value,
  members: chartMembers.value,
  events: visibleGroupEvents.value,
  seriesColors: props.seriesColors,
  dateFrom: dateFrom.value,
  dateTo: dateTo.value,
  timeZone: effectiveTimeZone.value,
}))
const {
  beginBrush,
  brushOverlay,
  cancelBrush,
  clearPreview,
  finishBrush,
  pinAt,
  updateBrush,
} = useMeasurementChartInteraction({
  chart,
  chartSvg,
  previewEventId,
  pinnedEventId,
  timeZone: effectiveTimeZone,
  applyRange,
  pinEvent: (eventId) => setPinnedEvent(eventId),
  resetSnapshot,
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

function displayedValue(member: MeasurementGroupMember) {
  if (!snapshotActive.value) return selectedRangeLatestValue(member)
  const event = selectedEvent.value
  const value = event?.values.find((item) => item.definition_id === member.definition.id)
  return event && value ? { event, value } : null
}

function comparison(member: MeasurementGroupMember) {
  return measurementMemberComparison({
    displayed: displayedValue(member),
    events: visibleGroupEvents.value,
    latest: selectedRangeLatestValue(member),
    member,
    snapshotActive: snapshotActive.value,
  })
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

useMeasurementExplorerLayout({
  chartSvg,
  chartWidth,
  selectedChartSummary,
  selectionValueEl,
  selectionValueOverflowing,
})
onBeforeUnmount(() => {
  clearComparisonNotice()
})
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
          <strong v-if="groupSummary(group).length"><template v-for="(value, index) in groupSummary(group)" :key="index"><template v-if="index"> / </template><span>{{ value }}</span></template></strong>
          <strong v-else>No data</strong>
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
                :max="customPickerEnd ?? '9999-12-31'"
                :aria-invalid="customRangeInvalid"
                type="date"
                aria-label="Chart range start date"
                @input="updateCustomStart"
              >
              <span>–</span>
              <input
                :value="customPickerEnd ?? ''"
                :min="customPickerStart ?? undefined"
                max="9999-12-31"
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
                <template #icon><n-icon aria-hidden="true" :component="CopyOutline" /></template>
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
                  <template #icon><n-icon aria-hidden="true" :component="CopyOutline" /></template>
                </n-button>
                <n-popconfirm v-if="allowDelete" @positive-click="emit('delete', event)">
                  <template #trigger>
                    <n-button quaternary circle size="small" type="error" :loading="deletingId === event.id" aria-label="Delete measurement event">
                      <template #icon><n-icon aria-hidden="true" :component="TrashOutline" /></template>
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

    <n-drawer v-if="showHistory" v-model:show="historyOpen" class="inator-measurement-history" placement="right" width="min(620px, 100vw)">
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
                    <template #icon><n-icon aria-hidden="true" :component="CopyOutline" /></template>
                  </n-button>
                  <n-popconfirm v-if="allowDelete" @positive-click="emit('delete', event)">
                    <template #trigger>
                      <n-button quaternary circle size="small" type="error" :loading="deletingId === event.id" aria-label="Delete measurement event">
                        <template #icon><n-icon aria-hidden="true" :component="TrashOutline" /></template>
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

<style scoped src="./measurementExplorer.css"></style>
