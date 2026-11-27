<template>
  <SettingsGroup :title="title" :description="description" class="ik-datetime-prefs">
    <SettingsRow label="Date format" anchor="date-format" :control-id="ids.date">
      <template #description>Now: <span class="ik-datetime-prefs__now">{{ example }}</span></template>
      <Select :id="ids.date" v-model="date" :options="dateOptions" />
    </SettingsRow>
    <SettingsRow label="Time" anchor="time-format">
      <template v-if="timeHint" #description><span :class="hintClass(time === 'auto')">{{ timeHint }}</span></template>
      <SegmentedPicker v-model="time" :options="timeOptions" aria-label="Time format" fit="content" size="small" />
    </SettingsRow>
    <SettingsRow label="First day of the week" anchor="week-start">
      <template #description><span :class="hintClass(weekStart === 'auto')">{{ weekHint }}</span></template>
      <SegmentedPicker v-model="weekStart" :options="weekOptions" aria-label="First day of the week" fit="content" size="small" />
    </SettingsRow>
    <SettingsRow label="Time zone" anchor="time-zone" :control-id="ids.zone">
      <template v-if="zoneHint" #description><span :class="hintClass(!timeZone)">{{ zoneHint }}</span></template>
      <ComboBox :id="ids.zone" v-model="zone" :options="zoneOptions" filterable :max-rows="8" placeholder="Search a zone" />
    </SettingsRow>
    <InlineNotice v-if="error" tone="error" :message="error" />
    <!-- The application's own preference rows, after the kit's and under a
         refused save's error, which is the kit rows' own. -->
    <slot />
  </SettingsGroup>
</template>

<script setup lang="ts">
// Settings → Account → Preferences: how dates and times are written. The
// date format (each named by today written in it), the clock, the first day
// of a calendar's week and the time zone, each a settings row with its
// control at the row's end; each saves as it changes. On Auto a row's hint
// says what Auto is here and where it comes from ("Auto: 24h, from
// browser's language"); a chosen value is in its control and has no hint,
// its line kept (hidden), so the card is one height whichever is picked.
// Each row is a setting a link opens (`date-format`, `time-format`,
// `week-start`, `time-zone`: `settingsLink('preferences', 'time-zone')`).
// Date format's hint is today in it. No line under the
// heading unless the application gives one (`description`). Signed
// in (backend-kit 2.8.0+, through the kit's `kit.me()`), they are the
// account's, the same in every browser and in what the server sends (push,
// ntfy); before that, this browser's. A refused save puts the choice back
// and says so, under these rows. An application's own preference rows
// (SettingsRows) go in the default slot, after these and that error.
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

withDefaults(defineProps<{
  title?: string
  /** A line under the heading; none by default. */
  description?: string
}>(), {
  title: 'Preferences',
  description: '',
})

const { date, time, weekStart, timeZone, error } = useDateTimePreferences()
const now = useNow()
const ids = { date: useId(), zone: useId() }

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
const FROM_LANGUAGE = 'from browser\'s language'
// Auto's clock is the one the formatters' default locale writes.
const localeClock = (() => {
  try {
    const cycle = new Intl.DateTimeFormat(undefined, { hour: 'numeric' }).resolvedOptions().hourCycle
    return cycle === 'h11' || cycle === 'h12' ? '12h' : '24h'
  } catch {
    return null
  }
})()
// What Auto is here. Off Auto the same words stay in place, hidden: the row
// keeps the hint's line(s) and the card does not jump when one switches.
const timeHint = localeClock ? `Auto: ${localeClock}, ${FROM_LANGUAGE}` : ''
const weekHint = `Auto: ${WEEKDAY_NAMES[localeFirstDayOfWeek()]}, ${FROM_LANGUAGE}`
const hintClass = (auto: boolean) => ['ik-datetime-prefs__hint', { 'ik-datetime-prefs__hint--off': !auto }]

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
const zoneHint = browserZone ? `Auto: ${browserZone}, from this device` : ''

const example = computed(() => formatDateTime(now.value))
</script>

<style>
.ik-datetime-prefs__hint--off {
  visibility: hidden;
}

.ik-datetime-prefs__now {
  color: var(--color-text-strong);
  font-variant-numeric: tabular-nums;
}
</style>
