<script setup lang="ts">
import { computed, inject, onBeforeUnmount, onMounted } from 'vue'
import { NDatePicker } from 'naive-ui'
import { vFocusLabel } from '../directives/focusLabel'
import FilterField from './FilterField.vue'
import { filterSheetKey } from './filterSheet'
import { dateTimeFormatPreference } from '../composables/useDateTimeFormat'
import { firstDayOfWeek } from '../v2/datetime/preferences'

const props = withDefaults(defineProps<{
  label?: string
  startAriaLabel?: string
  endAriaLabel?: string
  startPlaceholder?: string
  endPlaceholder?: string
  /** naive's count, 0 Monday … 6 Sunday. Default: the page's first day of the week (Settings → Account → Preferences). */
  firstDayOfWeek?: 0 | 1 | 2 | 3 | 4 | 5 | 6
  clearable?: boolean
  inputReadonly?: boolean
}>(), {
  label: 'Date range',
  startAriaLabel: 'Start date',
  endAriaLabel: 'End date',
  startPlaceholder: 'Start',
  endPlaceholder: 'End',
  firstDayOfWeek: undefined,
  clearable: true,
  inputReadonly: true,
})
// naive counts from Monday (0) to Sunday (6); the page's choice counts as
// Date.getDay() does (0 Sunday).
const weekStartsOn = computed(() => props.firstDayOfWeek ?? ((firstDayOfWeek() + 6) % 7) as 0 | 1 | 2 | 3 | 4 | 5 | 6)

// In the phone's filter sheet the calendars open on the page's top layer:
// naive would draw them inside the sheet body, which cuts them off at the
// sheet's top edge (month header and first week) whenever the sheet is
// shorter than a calendar. In the desktop popover they stay where naive puts
// them, so that picking a day is not a click outside the popover.
const inSheet = inject(filterSheetKey, null)
const calendarTarget = computed(() => (inSheet?.value ? 'body' : undefined))
// Outside the sheet the calendar is also outside the sheet's focus trap: a
// tap on its arrows or header would move focus to the sheet's close button,
// and Escape would then close the whole sheet instead of the calendar. A
// press on the calendar keeps focus on the date field instead.
function keepFocusOnField(event: MouseEvent) {
  if (inSheet?.value && (event.target as Element | null)?.closest?.('.n-date-panel')) {
    event.preventDefault()
  }
}
onMounted(() => document.addEventListener('mousedown', keepFocusOnField, true))
onBeforeUnmount(() => document.removeEventListener('mousedown', keepFocusOnField, true))
// The field shows the day in the page's date format; Auto keeps naive's
// yyyy-MM-dd. naive writes the text only when the value changes, so a new
// format is a new picker.
const DATE_FIELD_FORMATS = { named: 'd MMM yyyy', dotted: 'dd.MM.yyyy', iso: 'yyyy-MM-dd' } as const
const fieldFormat = computed(() => {
  const format = dateTimeFormatPreference().date
  return format === 'auto' ? undefined : DATE_FIELD_FORMATS[format]
})
const start = defineModel<number | null>('start', { default: null })
const end = defineModel<number | null>('end', { default: null })

function isStartDisabled(timestamp: number) {
  return end.value !== null && timestamp > end.value
}

function isEndDisabled(timestamp: number) {
  return start.value !== null && timestamp < start.value
}
</script>

<template>
  <FilterField class="inator-filter-date-range" :label="label" :columns="2">
    <n-date-picker
      v-model:value="start"
      type="date"
      :key="`start ${fieldFormat}`"
      :format="fieldFormat"
      :first-day-of-week="weekStartsOn"
      :is-date-disabled="isStartDisabled"
      :clearable="clearable"
      :input-readonly="inputReadonly"
      v-focus-label="startAriaLabel"
      :placeholder="startPlaceholder"
      placement="bottom-start"
      :to="calendarTarget"
    />
    <n-date-picker
      v-model:value="end"
      type="date"
      :key="`end ${fieldFormat}`"
      :format="fieldFormat"
      :first-day-of-week="weekStartsOn"
      :is-date-disabled="isEndDisabled"
      :clearable="clearable"
      :input-readonly="inputReadonly"
      v-focus-label="endAriaLabel"
      :placeholder="endPlaceholder"
      placement="bottom-end"
      :to="calendarTarget"
    />
  </FilterField>
</template>
