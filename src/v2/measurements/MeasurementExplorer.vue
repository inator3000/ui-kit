<script setup lang="ts">
// The measurement explorer on v2 (2.70.0; owner decision 2026-12-05: the
// Measurement family moves into the kit, for healthinator's measurements
// and fitnessinator's body page). The root's explorer with the same props,
// events and model (the measurement model, chart, range and history are the
// root's, shared): the groups as cards, the chosen group's panel (its
// snapshot or latest values beside the title, the parameters, the trend with
// its range, a brush to zoom, a pin and the arrow keys to move between
// events, a link to the view or an event), and its history. The naive parts
// are v2 ones: the range a `SegmentedPicker` with two `DateInput`s for a
// custom one, the actions `Button`s with the kit's icons, a deletion asked
// in the kit's confirm dialog (`useConfirmAction`; a `ConfirmHost` shows it,
// `AppScaffold` has one), the whole history a `Modal` (a phone's sheet),
// and the loading state the kit's `Loading` over the panel.
import { computed, onBeforeUnmount, ref, watch } from 'vue'
import type { EntityId } from '../../types'
import type {
  MeasurementDateRange,
  MeasurementDefinition,
  MeasurementEvent,
  MeasurementGroup,
  MeasurementGroupMember,
  MeasurementMissingTarget,
  MeasurementRepository,
  MeasurementViewLinkPayload,
} from '../../components/measurementTypes'
import {
  canonicalMeasurementTimeZone,
  latestMeasurementSnapshot,
  measurementEventsInDateRange,
  measurementEventChartTimestamp,
  measurementEventsForGroup,
} from '../../components/measurementModel'
import { buildMeasurementChart } from '../../components/measurementChart'
import { useMeasurementChartInteraction } from '../../components/measurementChartInteraction'
import { measurementMemberComparison } from '../../components/measurementComparison'
import { useMeasurementExplorerLayout } from '../../components/measurementExplorerLayout'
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
} from '../../components/measurementHistory'
import { useMeasurementRange } from '../../components/measurementRange'
import Button from '../components/Button.vue'
import DateInput from '../components/DateInput.vue'
import Icon from '../components/Icon.vue'
import Loading from '../components/Loading.vue'
import Modal from '../components/Modal.vue'
import SegmentedPicker from '../components/SegmentedPicker.vue'
import { useConfirmAction } from '../confirm'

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
    'var(--color-brand, var(--color-text-muted))',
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
  setCustomEnd,
  setCustomStart,
  showCustomRange,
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

// The range: the presets and Custom in one segmented control.
const rangeSegments = computed(() => [
  ...rangePresetOptions.map(option => ({ value: option.value, label: option.label })),
  { value: 'custom' as const, label: 'Custom' },
])

function chooseRangeSegment(value: string) {
  if (value === 'custom') showCustomRange()
  else chooseRangePreset(value as Exclude<typeof rangePreset.value, 'custom'>)
}

// Deleting an event asks first, as the kit's other deletions do.
const confirmAction = useConfirmAction()

async function requestDelete(event: MeasurementEvent) {
  const confirmed = await confirmAction({
    title: 'Delete measurement event?',
    content: deleteConfirmation(event),
    confirmLabel: 'Delete',
    tone: 'danger',
  })
  if (confirmed) emit('delete', event)
}
</script>

<template>
  <div class="ik-measurement-explorer-shell" :aria-busy="loading || undefined">
    <div v-if="groups.length" class="ik-measurement-explorer" :class="{ 'ik-measurement-explorer--compact': compact }">
      <nav v-if="showGroupNavigation" class="ik-measurement-groups" aria-label="Measurement groups">
        <button
          v-for="group in groups"
          :key="group.id"
          type="button"
          class="ik-measurement-group-card"
          :class="{ 'ik-measurement-group-card--active': group.id === selectedGroup?.id }"
          :aria-pressed="group.id === selectedGroup?.id"
          @click="chooseGroup(group)"
        >
          <span>{{ group.name }}</span>
          <strong v-if="groupSummary(group).length"><template v-for="(value, index) in groupSummary(group)" :key="index"><template v-if="index"> / </template><span>{{ value }}</span></template></strong>
          <strong v-else>No data</strong>
        </button>
      </nav>

      <section v-if="selectedGroup" class="ik-measurement-panel">
        <header class="ik-measurement-panel__header">
          <div>
            <div class="ik-measurement-eyebrow">{{ selectedGroup.kind }}</div>
            <h2>{{ selectedGroup.name }}</h2>
          </div>
          <div v-if="selectedEvent" class="ik-measurement-selection" aria-live="polite" aria-atomic="true">
            <div class="ik-measurement-selection__mode">
              <span>{{ selectionMode }}</span>
              <button v-if="pinnedEventId !== null" type="button" @click="resetSnapshot">Back to latest</button>
              <button v-if="pinnedEventId !== null && selectedEvent" type="button" @click="requestCopyEvent(selectedEvent)">Copy link</button>
            </div>
            <strong
              ref="selectionValueEl"
              class="ik-measurement-selection__value"
              :class="{ 'ik-measurement-selection__value--overflowing': selectionValueOverflowing }"
            >{{ selectedChartSummary }}</strong>
            <span :title="eventDateTitle(selectedEvent)">
              {{ eventDisplayDate(selectedEvent) }}<template v-if="eventPrecisionLabel(selectedEvent)"> · {{ eventPrecisionLabel(selectedEvent) }}</template> · {{ eventContextLabel(selectedEvent) }}
            </span>
          </div>
        </header>

        <div v-if="requestedEventMissing" class="ik-measurement-target-missing" role="alert">
          <span>Requested measurement event is unavailable.</span>
          <button type="button" @click="resetSnapshot">Show latest</button>
        </div>

        <div v-if="requestedDefinitionMissing" class="ik-measurement-target-missing" role="alert">
          <span>Requested measurement parameter is unavailable in this group.</span>
          <button type="button" @click="requestClearMissingDefinition">Show default parameter</button>
        </div>

        <div v-if="!requestedDefinitionMissing && selectedGroup.chart_mode !== 'all' && visibleMembers.length > 1" class="ik-measurement-members">
          <button
            v-for="member in visibleMembers"
            :key="member.definition.id"
            type="button"
            class="ik-measurement-member"
            :class="{
              'ik-measurement-member--active': isChartMember(member),
              'ik-measurement-member--missing': snapshotActive && !displayedValue(member),
            }"
            :style="chartMemberStyle(member)"
            :aria-pressed="isChartMember(member)"
            title="Select parameter · Shift-click to compare matching units"
            @click="chooseMember(member, $event)"
          >
            <span :title="member.definition.name">{{ member.definition.name }}</span>
            <strong v-if="displayedValue(member)" class="ik-measurement-member__value">{{ formatNumber(displayedValue(member)!.value.value, member.definition) }}</strong>
            <strong v-else class="ik-measurement-member__value">—</strong>
            <small
              class="ik-measurement-member__comparison"
              :class="`ik-measurement-member__comparison--${memberComparison(member).tone}`"
            >{{ memberComparison(member).label }}</small>
          </button>
        </div>

        <div v-if="!requestedDefinitionMissing" class="ik-measurement-chart-card">
          <div class="ik-measurement-chart-title">
            <div>
              <span class="ik-measurement-eyebrow">Trend</span>
              <strong>{{ chartTitle }}</strong>
              <small
                v-if="selectedGroup.chart_mode !== 'all' && visibleMembers.length > 1"
                class="ik-measurement-compare-hint"
                :class="{ 'ik-measurement-compare-hint--error': comparisonNotice }"
              >{{ comparisonNotice || 'Shift-click matching units to compare' }}</small>
            </div>
            <div v-if="chart.series.length > 1 || chart.targets.length" class="ik-measurement-legend">
              <span v-for="series in chart.series" :key="series.definition.id">
                <i :style="{ background: series.color }" />{{ series.definition.short_name || series.definition.name }}
                <b v-if="chart.series.length > 1 && selectedEvent">{{ selectedSeriesValue(series.definition) ? formatNumber(selectedSeriesValue(series.definition)!.value, series.definition) : '—' }}</b>
              </span>
              <span v-for="target in chart.targets" :key="`target-${target.definitionId}`" class="ik-measurement-target-label"><i :style="{ background: target.color }" />{{ target.label }}</span>
            </div>
          </div>
          <div class="ik-measurement-range-toolbar">
            <SegmentedPicker
              class="ik-measurement-range-presets"
              :model-value="rangePreset"
              :options="rangeSegments"
              size="small"
              fit="content"
              aria-label="Chart date range"
              @update:model-value="chooseRangeSegment"
            />
            <div v-if="rangePreset === 'custom'" class="ik-measurement-date-pickers">
              <DateInput
                :model-value="customPickerStart"
                :max="customPickerEnd ?? '9999-12-31'"
                :aria-invalid="customRangeInvalid || undefined"
                aria-label="Chart range start date"
                @update:model-value="setCustomStart"
              />
              <span aria-hidden="true">–</span>
              <DateInput
                :model-value="customPickerEnd"
                :min="customPickerStart ?? undefined"
                max="9999-12-31"
                :aria-invalid="customRangeInvalid || undefined"
                aria-label="Chart range end date"
                @update:model-value="setCustomEnd"
              />
            </div>
            <small v-if="rangePreset === 'custom' && customRangeInvalid" class="ik-measurement-date-range-error" role="alert">
              Start date must be on or before end date.
            </small>
            <div class="ik-measurement-range-actions">
              <Button v-if="rangePreset !== 'all'" variant="ghost" size="small" @click="chooseRangePreset('all')">Reset</Button>
              <Button variant="ghost" size="small" aria-label="Copy link to current chart view" @click="requestCopyView">
                <template #icon><Icon name="copy" /></template>
                Copy view
              </Button>
            </div>
          </div>
          <svg
            ref="chartSvg"
            class="ik-measurement-chart"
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
                class="ik-measurement-target-band"
              />
              <line v-if="target.lowY !== null" :x1="chart.plot.left" :x2="chart.plot.right" :y1="target.lowY" :y2="target.lowY" :stroke="target.color" class="ik-measurement-target-boundary" />
              <line v-if="target.highY !== null" :x1="chart.plot.left" :x2="chart.plot.right" :y1="target.highY" :y2="target.highY" :stroke="target.color" class="ik-measurement-target-boundary" />
            </template>
            <template v-for="tick in chart.gridTicks" :key="`grid-y-${tick.y}`">
              <line :x1="chart.plot.left" :x2="chart.plot.right" :y1="tick.y" :y2="tick.y" class="ik-measurement-grid-line" />
            </template>
            <template v-for="tick in chart.leftTicks" :key="`left-y-${tick.y}`">
              <text :x="chart.plot.left - 8" :y="tick.y + 4" text-anchor="end" class="ik-measurement-axis-label">{{ tick.label }}</text>
            </template>
            <template v-for="tick in chart.rightTicks" :key="`right-y-${tick.y}`">
              <text :x="chart.plot.right + 8" :y="tick.y + 4" text-anchor="start" class="ik-measurement-axis-label">{{ tick.label }}</text>
            </template>
            <text v-if="leftAxisUnit" :x="4" :y="12" class="ik-measurement-axis-label">{{ leftAxisUnit }}</text>
            <text v-if="rightAxisUnit && chart.rightTicks.length" :x="chart.width - 4" :y="12" text-anchor="end" class="ik-measurement-axis-label">{{ rightAxisUnit }}</text>
            <template v-for="tick in chart.xTicks" :key="`x-${tick.x}`">
              <text :x="tick.x" :y="chart.height - 10" :text-anchor="tick.anchor" class="ik-measurement-axis-label">{{ tick.label }}</text>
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
                  class="ik-measurement-selected-point"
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
              class="ik-measurement-brush-selection"
            />
            <line v-if="selectedX !== null" :x1="selectedX" :x2="selectedX" :y1="chart.plot.top" :y2="chart.plot.bottom" class="ik-measurement-cursor" />
            <text v-if="!chart.series.length" :x="chart.width / 2" :y="chart.height / 2" text-anchor="middle" class="ik-measurement-empty-chart">No measurements yet</text>
          </svg>
        </div>

        <div v-if="showHistory" class="ik-measurement-history">
          <div class="ik-measurement-history__title"><span class="ik-measurement-eyebrow">History</span><strong>{{ historyEvents.length }} events</strong></div>
          <div v-if="historyEvents.length" class="ik-measurement-history__list">
            <article v-for="event in recentHistoryEvents" :key="event.id" class="ik-measurement-history-row">
              <div>
                <strong :title="eventDateTitle(event)">{{ eventDisplayDate(event) }}</strong>
                <span><b v-if="eventPrecisionLabel(event)" class="ik-measurement-date-only">{{ eventPrecisionLabel(event) }}</b><template v-if="eventPrecisionLabel(event)"> · </template>{{ eventContextLabel(event) }}<template v-if="event.notes"> · {{ event.notes }}</template></span>
              </div>
              <div class="ik-measurement-history-values">
                <span v-for="item in inlineHistoryValues(event)" :key="item.value.id">
                  {{ item.definition.short_name || item.definition.name }}
                  <strong>{{ formatNumber(item.value.value, item.definition) }}</strong>
                </span>
                <span v-if="hiddenInlineHistoryValueCount(event)" class="ik-measurement-history-values__more">+{{ hiddenInlineHistoryValueCount(event) }} more</span>
              </div>
              <div class="ik-measurement-history-actions">
                <Button variant="quiet" size="small" icon-only aria-label="Copy link to measurement event" title="Copy link" @click="requestCopyEvent(event)">
                  <template #icon><Icon name="copy" /></template>
                </Button>
                <Button
                  v-if="allowDelete"
                  variant="quiet"
                  tone="danger"
                  size="small"
                  icon-only
                  :loading="deletingId === event.id"
                  aria-label="Delete measurement event"
                  title="Delete"
                  @click="requestDelete(event)"
                >
                  <template #icon><Icon name="delete" /></template>
                </Button>
              </div>
            </article>
            <button v-if="historyDrawerAvailable" type="button" class="ik-measurement-history__view-all" @click="historyOpen = true">
              View all · {{ historyEvents.length }}
            </button>
          </div>
          <div v-else class="ik-measurement-history__empty">No events in this group yet.</div>
        </div>
      </section>
    </div>
    <Loading v-else-if="loading" class="ik-measurement-repository-empty" label="Loading measurements…" />
    <div v-else class="ik-measurement-repository-empty" role="status">No measurement groups available.</div>

    <Modal v-if="showHistory" v-model:show="historyOpen" class="ik-measurement-history-modal" size="wide" :title="`${selectedGroup?.name ?? 'Measurement'} history`">
        <div class="ik-measurement-history-drawer">
          <section v-for="month in historyMonths" :key="month.label" class="ik-measurement-history-month">
            <header>{{ month.label }}</header>
            <div class="ik-measurement-history__list">
              <article v-for="event in month.events" :key="event.id" class="ik-measurement-history-row">
                <div>
                  <strong :title="eventDateTitle(event)">{{ eventDisplayDate(event) }}</strong>
                  <span><b v-if="eventPrecisionLabel(event)" class="ik-measurement-date-only">{{ eventPrecisionLabel(event) }}</b><template v-if="eventPrecisionLabel(event)"> · </template>{{ eventContextLabel(event) }}<template v-if="event.notes"> · {{ event.notes }}</template></span>
                </div>
                <div class="ik-measurement-history-values">
                  <span v-for="item in visibleEventValues(event)" :key="item.value.id">
                    {{ item.definition.short_name || item.definition.name }}
                    <strong>{{ formatNumber(item.value.value, item.definition) }}</strong>
                  </span>
                </div>
                <div class="ik-measurement-history-actions">
                  <Button variant="quiet" size="small" icon-only aria-label="Copy link to measurement event" title="Copy link" @click="requestCopyEvent(event)">
                    <template #icon><Icon name="copy" /></template>
                  </Button>
                  <Button
                    v-if="allowDelete"
                    variant="quiet"
                    tone="danger"
                    size="small"
                    icon-only
                    :loading="deletingId === event.id"
                    aria-label="Delete measurement event"
                    title="Delete"
                    @click="requestDelete(event)"
                  >
                    <template #icon><Icon name="delete" /></template>
                  </Button>
                </div>
              </article>
            </div>
          </section>
        </div>
    </Modal>
    <div v-if="loading && groups.length" class="ik-measurement-explorer-shell__busy"><Loading label="Loading measurements…" /></div>
  </div>
</template>

<style>
/* minmax(0, 1fr): the panel is as wide as the page gives it, never as wide as its content asks. */
.ik-measurement-explorer { display: grid; grid-template-columns: minmax(0, 1fr); gap: 18px; }
.ik-measurement-groups { display: grid; grid-template-columns: repeat(auto-fit, minmax(170px, 1fr)); gap: 10px; }
.ik-measurement-group-card, .ik-measurement-member { appearance: none; color: inherit; text-align: left; cursor: pointer; border: 1px solid var(--color-border); background: var(--color-surface-1); transition: border-color .18s ease, background .18s ease, transform .18s ease; }
.ik-measurement-group-card { min-width: 0; min-height: 82px; border-radius: 14px; padding: 14px 16px; display: grid; align-content: space-between; gap: 8px; overflow: hidden; }
.ik-measurement-group-card > span { display: block; min-width: 0; overflow: hidden; color: var(--color-text-muted); font-size: 13px; white-space: nowrap; -webkit-mask-image: linear-gradient(to right, #000 0, #000 calc(100% - 18px), transparent 100%); mask-image: linear-gradient(to right, #000 0, #000 calc(100% - 18px), transparent 100%); }
/* A narrow card wraps between values ("113 mmHg / 77 mmHg / 60 bpm"), never inside one. */
.ik-measurement-group-card strong { display: block; min-width: 0; overflow: hidden; font-size: 16px; }
.ik-measurement-group-card strong span { white-space: nowrap; }
.ik-measurement-group-card:hover, .ik-measurement-member:hover { border-color: color-mix(in srgb, var(--color-brand, var(--color-text-muted)) 45%, transparent); transform: translateY(-1px); }
.ik-measurement-group-card:focus-visible { outline: 2px solid color-mix(in srgb, var(--color-brand, var(--color-text-muted)) 70%, transparent); outline-offset: 2px; }
.ik-measurement-group-card--active { border-color: var(--color-brand, var(--color-text-muted)); background: color-mix(in srgb, var(--color-brand, var(--color-text-muted)) 10%, transparent); }
.ik-measurement-panel { min-width: 0; border: 1px solid var(--color-border); border-radius: 18px; background: var(--color-surface-1); overflow: hidden; }
.ik-measurement-panel__header { min-height: 109px; padding: 18px 20px; display: flex; align-items: center; justify-content: space-between; gap: 20px; border-bottom: 1px solid var(--color-divider, var(--color-border)); }
.ik-measurement-panel__header > div:first-child { min-width: 0; }
.ik-measurement-panel__header h2 { margin: 3px 0 0; font-size: 20px; overflow-wrap: anywhere; }
.ik-measurement-target-missing { display: flex; align-items: center; justify-content: space-between; gap: 12px; padding: 12px 20px; border-bottom: 1px solid color-mix(in srgb, var(--color-warning, #fbbf24) 30%, transparent); color: var(--color-warning, #fbbf24); background: color-mix(in srgb, var(--color-warning, #fbbf24) 8%, transparent); font-size: 12px; font-weight: 700; }
.ik-measurement-target-missing button { appearance: none; flex: none; border: 0; padding: 2px; color: inherit; background: transparent; cursor: pointer; font: inherit; text-decoration: underline; text-underline-offset: 2px; }
.ik-measurement-target-missing button:focus-visible { outline: 2px solid currentColor; outline-offset: 2px; }
.ik-measurement-eyebrow { color: var(--color-text-muted); font-size: 12px; letter-spacing: .14em; text-transform: uppercase; }
.ik-measurement-selection { display: grid; grid-template-columns: minmax(0, 1fr); min-width: 0; max-width: 70%; justify-items: end; gap: 3px; text-align: right; }
.ik-measurement-selection__value { display: block; max-width: 100%; overflow: hidden; font-size: 14px; white-space: nowrap; }
.ik-measurement-selection__value--overflowing { -webkit-mask-image: linear-gradient(to right, #000 0, #000 calc(100% - 18px), transparent 100%); mask-image: linear-gradient(to right, #000 0, #000 calc(100% - 18px), transparent 100%); }
.ik-measurement-selection > span { color: var(--color-text-muted); font-size: 12px; overflow-wrap: anywhere; }
.ik-measurement-selection__mode { display: flex; flex-wrap: wrap; min-height: 24px; align-items: center; justify-content: flex-end; gap: 2px 8px; }
.ik-measurement-selection__mode > span { color: var(--color-brand, var(--color-text-muted)); font-size: 11px; font-weight: 700; letter-spacing: .12em; text-transform: uppercase; }
.ik-measurement-selection__mode button { appearance: none; flex: none; min-height: 24px; margin: -4px; border: 0; border-radius: 5px; padding: 4px; color: var(--color-text-muted); background: transparent; cursor: pointer; font: inherit; font-size: 12px; white-space: nowrap; text-decoration: underline; text-underline-offset: 2px; }
.ik-measurement-selection__mode button:hover { color: var(--color-text-strong); }
.ik-measurement-selection__mode button:focus-visible { outline: 2px solid color-mix(in srgb, var(--color-brand, var(--color-text-muted)) 65%, transparent); outline-offset: 1px; }
.ik-measurement-members { display: grid; grid-template-columns: repeat(auto-fit, minmax(145px, 1fr)); gap: 0; background: var(--color-surface-inset, var(--color-surface-2)); border-bottom: 1px solid var(--color-divider, var(--color-border)); }
.ik-measurement-member { min-width: 0; min-height: 92px; overflow: hidden; border: 0; background: var(--color-surface-inset, var(--color-surface-2)); padding: 14px 16px; display: grid; gap: 4px; box-shadow: inset -1px -1px var(--color-divider, var(--color-border)); transform: none; }
.ik-measurement-member > span {
  display: block;
  min-width: 0;
  overflow: hidden;
  color: var(--color-text-muted);
  font-size: 12px;
  white-space: nowrap;
  -webkit-mask-image: linear-gradient(to right, #000 0, #000 calc(100% - 18px), transparent 100%);
  mask-image: linear-gradient(to right, #000 0, #000 calc(100% - 18px), transparent 100%);
}
.ik-measurement-member strong { font-size: 18px; font-variant-numeric: tabular-nums; }
.ik-measurement-member__value { display: block; min-width: 0; overflow: hidden; white-space: nowrap; -webkit-mask-image: linear-gradient(to right, #000 0, #000 calc(100% - 18px), transparent 100%); mask-image: linear-gradient(to right, #000 0, #000 calc(100% - 18px), transparent 100%); }
.ik-measurement-member small { color: var(--color-text-muted); font-size: 11px; }
.ik-measurement-member small.ik-measurement-member__comparison {
  display: block;
  min-width: 0;
  overflow: hidden;
  color: var(--color-text-muted);
  white-space: nowrap;
  -webkit-mask-image: linear-gradient(to right, #000 0, #000 calc(100% - 18px), transparent 100%);
  mask-image: linear-gradient(to right, #000 0, #000 calc(100% - 18px), transparent 100%);
}
.ik-measurement-member small.ik-measurement-member__comparison--toward-target { color: var(--color-success, #5be7a9); }
.ik-measurement-member small.ik-measurement-member__comparison--away-from-target { color: var(--color-danger, #ff8fa1); }
.ik-measurement-member--missing { opacity: .62; }
.ik-measurement-member--active { box-shadow: inset -1px -1px var(--color-divider, var(--color-border)), inset 0 -2px var(--measurement-member-active-color, var(--color-brand, var(--color-text-muted))); background: color-mix(in srgb, var(--measurement-member-active-color, var(--color-brand, var(--color-text-muted))) 7%, var(--color-surface-inset, var(--color-surface-2))); }
.ik-measurement-member:focus-visible { outline: 2px solid color-mix(in srgb, var(--measurement-member-active-color, var(--color-brand, var(--color-text-muted))) 72%, transparent); outline-offset: -3px; }
.ik-measurement-chart-card { padding: 18px 20px 8px; border-bottom: 1px solid var(--color-divider, var(--color-border)); }
.ik-measurement-chart-title { display: flex; justify-content: space-between; align-items: end; gap: 16px; margin-bottom: 8px; }
.ik-measurement-chart-title > div:first-child { display: grid; gap: 4px; }
.ik-measurement-range-toolbar { display: flex; min-width: 0; flex-wrap: wrap; align-items: center; gap: 8px 12px; margin: 10px 0 4px; }
.ik-measurement-date-pickers { display: inline-flex; min-width: min(100%, 310px); align-items: center; gap: 6px; color: var(--color-text-muted); }
.ik-measurement-date-range-error { width: 100%; color: var(--color-danger, #ff8fa1); font-size: 12px; font-weight: 650; }
.ik-measurement-range-actions { display: flex; align-items: center; gap: 4px; margin-left: auto; }
.ik-measurement-compare-hint { color: var(--color-text-muted); font-size: 11px; font-weight: 400; white-space: nowrap; }
.ik-measurement-compare-hint--error { color: var(--color-danger, #ff8fa1); }
.ik-measurement-legend { display: flex; flex-wrap: wrap; justify-content: flex-end; gap: 10px; color: var(--color-text-muted); font-size: 12px; }
.ik-measurement-legend span { display: inline-flex; align-items: center; gap: 5px; }
.ik-measurement-legend i { width: 7px; height: 7px; border-radius: 50%; }
.ik-measurement-legend b { color: var(--color-text-strong); font-weight: 600; font-variant-numeric: tabular-nums; }
.ik-measurement-target-label { color: var(--color-text); }
.ik-measurement-target-label i { opacity: .45; box-shadow: 0 0 0 1px currentColor; }
.ik-measurement-chart { display: block; width: 100%; min-height: 225px; outline: none; touch-action: pan-y; }
.ik-measurement-chart:focus-visible { border-radius: 8px; box-shadow: 0 0 0 2px color-mix(in srgb, var(--color-brand, var(--color-text-muted)) 75%, transparent); }
/* Off after a click, as every ring (src/v2/styles/modality.css). */
:root[data-inator-modality="pointer"] .ik-measurement-chart:focus-visible { box-shadow: none !important; }
.ik-measurement-grid-line { stroke: var(--color-divider, var(--color-border)); stroke-width: 1; }
.ik-measurement-target-band { opacity: .11; pointer-events: none; }
.ik-measurement-target-boundary { stroke-width: 1; stroke-dasharray: 5 4; opacity: .42; pointer-events: none; }
.ik-measurement-brush-selection { fill: color-mix(in srgb, var(--color-brand, var(--color-text-muted)) 24%, transparent); stroke: color-mix(in srgb, var(--color-brand, var(--color-text-muted)) 76%, transparent); stroke-width: 1; pointer-events: none; }
.ik-measurement-axis-label { fill: var(--color-text-muted); font-size: 11px; font-family: ui-monospace, SFMono-Regular, Menlo, monospace; }
.ik-measurement-cursor { stroke: var(--color-text); stroke-width: 1; stroke-dasharray: 3 3; opacity: .75; pointer-events: none; }
.ik-measurement-selected-point { pointer-events: none; }
.ik-measurement-empty-chart { fill: var(--color-text-muted); font-size: 13px; }
.ik-measurement-history { padding: 18px 20px 20px; }
.ik-measurement-history__title { display: flex; justify-content: space-between; align-items: center; margin-bottom: 10px; }
.ik-measurement-history__title strong { font-size: 12px; color: var(--color-text-muted); }
.ik-measurement-history__list { display: grid; }
.ik-measurement-history-row { display: grid; grid-template-columns: minmax(150px, .8fr) minmax(220px, 1.8fr) auto; gap: 16px; align-items: center; padding: 12px 0; border-top: 1px solid var(--color-divider, var(--color-border)); }
.ik-measurement-history-row > div:first-child { display: grid; gap: 3px; }
.ik-measurement-history-row > div:first-child strong { font-size: 13px; }
.ik-measurement-history-row > div:first-child span { color: var(--color-text-muted); font-size: 12px; }
.ik-measurement-date-only { color: var(--color-warning, #fbbf24); font-weight: 700; }
.ik-measurement-history-values { display: flex; flex-wrap: wrap; gap: 7px 14px; font-size: 12px; color: var(--color-text-muted); }
.ik-measurement-history-values span { display: inline-flex; gap: 5px; align-items: baseline; }
.ik-measurement-history-values strong { color: var(--color-text-strong); font-size: 12px; font-variant-numeric: tabular-nums; }
.ik-measurement-history-values span.ik-measurement-history-values__more { color: var(--color-text); font-weight: 700; }
.ik-measurement-history-actions { display: flex; align-items: center; justify-content: flex-end; gap: 2px; }
.ik-measurement-history__view-all { width: 100%; min-height: 38px; border: 0; border-top: 1px solid var(--color-divider, var(--color-border)); padding: 10px 0 0; color: var(--color-brand, var(--color-text-muted)); background: transparent; cursor: pointer; font: inherit; font-size: 12px; font-weight: 700; text-align: center; }
.ik-measurement-history__view-all:hover { color: color-mix(in srgb, var(--color-brand, var(--color-text-muted)) 76%, white); }
.ik-measurement-history__view-all:focus-visible { border-radius: 7px; outline: 2px solid color-mix(in srgb, var(--color-brand, var(--color-text-muted)) 60%, transparent); outline-offset: 2px; }
.ik-measurement-history-drawer { display: grid; gap: 22px; }
.ik-measurement-history-month { display: grid; gap: 6px; }
.ik-measurement-history-month > header { position: sticky; top: 0; z-index: 1; padding: 5px 0 7px; color: var(--color-text-muted); background: var(--color-surface-1); font-size: 12px; font-weight: 700; letter-spacing: .12em; text-transform: uppercase; }
.ik-measurement-history__empty, .ik-measurement-repository-empty { color: var(--color-text-muted); padding: 32px; text-align: center; }
.ik-measurement-explorer--compact { gap: 10px; }
.ik-measurement-explorer--compact .ik-measurement-panel__header { min-height: 82px; padding: 13px 16px; }
.ik-measurement-explorer--compact .ik-measurement-chart-card { padding: 14px 14px 6px; }
.ik-measurement-explorer--compact .ik-measurement-chart { min-height: 205px; }
@media (max-width: 640px) {
  /* A phone has no room for the snapshot beside the title: it goes below it. */
  .ik-measurement-panel__header { flex-direction: column; align-items: stretch; gap: 12px; padding: 16px; }
  .ik-measurement-selection { width: 100%; max-width: none; justify-items: start; text-align: left; }
  .ik-measurement-selection__mode { justify-content: flex-start; }
  .ik-measurement-members { grid-template-columns: repeat(2, minmax(0, 1fr)); }
  .ik-measurement-chart-card, .ik-measurement-history { padding-left: 14px; padding-right: 14px; }
  .ik-measurement-history-row { grid-template-columns: 1fr auto; gap: 10px; }
  .ik-measurement-history-values { grid-column: 1 / -1; grid-row: 2; }
  .ik-measurement-history-actions { grid-column: 2; grid-row: 1; }
  .ik-measurement-compare-hint { display: none; }
  .ik-measurement-range-toolbar { align-items: stretch; }
  .ik-measurement-date-pickers { width: 100%; }
  .ik-measurement-range-actions { width: 100%; justify-content: flex-end; }
}
@media (max-width: 360px) {
  .ik-measurement-date-pickers { display: grid; grid-template-columns: minmax(0, 1fr); gap: 4px; }
  .ik-measurement-date-pickers > span { display: none; }
}
/* The explorer's own frame: the busy layer over it while it loads again. */
.ik-measurement-explorer-shell { position: relative; }
.ik-measurement-explorer-shell__busy { position: absolute; inset: 0; z-index: 2; display: grid; place-items: center; border-radius: 18px; background: color-mix(in srgb, var(--color-bg, #0f1012) 45%, transparent); }
.ik-measurement-date-pickers > .ik-date { flex: 1; min-width: 128px; }
@media (max-width: 640px) {
  .ik-measurement-range-presets { width: 100%; }
}
@media (max-width: 360px) {
  .ik-measurement-date-pickers > .ik-date { width: 100%; min-width: 0; }
}
</style>
