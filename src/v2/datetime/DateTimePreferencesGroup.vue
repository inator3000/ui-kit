<template>
  <SettingsGroup :title="title" :description="description" class="ik-datetime-prefs">
    <SettingsRow label="Date format" :control-id="ids.date" layout="stacked">
      <template #description>Now: <span class="ik-datetime-prefs__now">{{ example }}</span></template>
      <Select :id="ids.date" v-model="date" :options="dateOptions" />
    </SettingsRow>
    <SettingsRow label="Time" description="Auto follows the browser's language.">
      <SegmentedPicker v-model="time" :options="timeOptions" aria-label="Time format" fit="content" size="small" />
    </SettingsRow>
    <SettingsRow label="First day of the week" :description="weekDescription" layout="stacked">
      <SegmentedPicker v-model="weekStart" :options="weekOptions" aria-label="First day of the week" fit="content" size="small" />
    </SettingsRow>
    <SettingsRow label="Time zone" :description="zoneDescription" :control-id="ids.zone" layout="stacked">
      <ComboBox :id="ids.zone" v-model="zone" :options="zoneOptions" filterable :max-rows="8" placeholder="Search a zone" />
    </SettingsRow>
    <InlineNotice v-if="error" tone="error" :message="error" />
  </SettingsGroup>
</template>

<script setup lang="ts">
// Settings → Account → Preferences: how dates and times are written. The
// date format (each named by today written in it), the clock, the first day
// of a calendar's week and the time zone; each saves as it changes. Signed
// in (backend-kit 2.8.0+, through the kit's `kit.me()`), they are the
// account's, the same in every browser and in what the server sends (push,
// ntfy); before that, this browser's. A refused save puts the choice back
// and says so.
import { computed, useId } from 'vue'
import ComboBox from '../components/ComboBox.vue'
import InlineNotice from '../components/InlineNotice.vue'
import SegmentedPicker from '../components/SegmentedPicker.vue'
import SettingsGroup from '../components/SettingsGroup.vue'
import SettingsRow from '../components/SettingsRow.vue'
import Select from '../components/Select.vue'
import type { SegmentOption } from '../components/segmentedPicker'
import type { SelectOption } from '../components/select'
import { useNow } from './now'
import { formatDate, formatDateTime } from './format'
import {
  browserTimeZone,
  localeFirstDayOfWeek,
  useDateTimePreferences,
  type DateFormat,
  type TimeFormat,
  type WeekStart,
} from './preferences'

const props = withDefaults(defineProps<{
  title?: string
  /** Under the heading; by default it says where the choice is kept. */
  description?: string
}>(), {
  title: 'Preferences',
  description: undefined,
})

const { date, time, weekStart, timeZone, signedIn, error } = useDateTimePreferences()
const now = useNow()
const ids = { date: useId(), zone: useId() }

const description = computed(() => props.description ?? (signedIn.value
  ? 'How dates and times are written, in every browser you sign in from and in notifications.'
  : 'How dates and times are written in this browser.'))

const dateOptions = computed<SelectOption<DateFormat>[]>(() => [
  { value: 'auto', label: `Auto (${formatDate(now.value, { preference: { date: 'auto' } })})` },
  ...(['named', 'dotted', 'iso'] as const).map(value => ({ value, label: formatDate(now.value, { preference: { date: value } }) })),
])
const timeOptions: SegmentOption<TimeFormat>[] = [
  { value: 'auto', label: 'Auto' },
  { value: '24h', label: '24h' },
  { value: '12h', label: '12h' },
]
const WEEKDAY_NAMES = { 0: 'Sunday', 1: 'Monday', 6: 'Saturday' } as const
const weekOptions: SegmentOption<WeekStart>[] = [
  { value: 'auto', label: 'Auto' },
  { value: 'mon', label: 'Mon' },
  { value: 'sun', label: 'Sun' },
  { value: 'sat', label: 'Sat' },
]
const weekDescription = computed(() => `Where calendars start. Auto: ${WEEKDAY_NAMES[localeFirstDayOfWeek()]}, as the browser's language has it.`)

const browserZone = browserTimeZone()
const AUTO_ZONE = 'auto'
// `Intl.supportedValuesOf` lists the canonical zones; an older engine offers the browser's and UTC.
const zones = (() => {
  try {
    return Intl.supportedValuesOf('timeZone')
  } catch {
    return [...new Set([browserZone, 'UTC'].filter((zone): zone is string => !!zone))]
  }
})()
const zoneOptions = computed<SelectOption<string>[]>(() => [
  { value: AUTO_ZONE, label: browserZone ? `Auto (${browserZone})` : 'Auto' },
  ...[...new Set([...zones, ...(timeZone.value ? [timeZone.value] : [])])].map(zone => ({ value: zone, label: zone.replace(/_/g, ' ') })),
])
const zone = computed<string | null>({
  get: () => timeZone.value ?? AUTO_ZONE,
  set(next) {
    timeZone.value = !next || next === AUTO_ZONE ? null : next
  },
})
const zoneDescription = computed(() => (timeZone.value
  ? 'Times are shown on this zone\'s clock.'
  : 'Times follow the device\'s zone.'))
const example = computed(() => formatDateTime(now.value))
</script>

<style>
.ik-datetime-prefs__now {
  color: var(--color-text-strong);
  font-variant-numeric: tabular-nums;
}
</style>
