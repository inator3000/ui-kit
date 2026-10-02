<script setup lang="ts">
import { NDatePicker } from 'naive-ui'
import { vFocusLabel } from '../directives/focusLabel'
import FilterField from './FilterField.vue'

const props = withDefaults(defineProps<{
  label?: string
  startAriaLabel?: string
  endAriaLabel?: string
  startPlaceholder?: string
  endPlaceholder?: string
  firstDayOfWeek?: 0 | 1 | 2 | 3 | 4 | 5 | 6
  clearable?: boolean
  inputReadonly?: boolean
}>(), {
  label: 'Date range',
  startAriaLabel: 'Start date',
  endAriaLabel: 'End date',
  startPlaceholder: 'Start',
  endPlaceholder: 'End',
  firstDayOfWeek: 0,
  clearable: true,
  inputReadonly: true,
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
      :first-day-of-week="props.firstDayOfWeek"
      :is-date-disabled="isStartDisabled"
      :clearable="clearable"
      :input-readonly="inputReadonly"
      v-focus-label="startAriaLabel"
      :placeholder="startPlaceholder"
      placement="bottom-start"
    />
    <n-date-picker
      v-model:value="end"
      type="date"
      :first-day-of-week="props.firstDayOfWeek"
      :is-date-disabled="isEndDisabled"
      :clearable="clearable"
      :input-readonly="inputReadonly"
      v-focus-label="endAriaLabel"
      :placeholder="endPlaceholder"
      placement="bottom-end"
    />
  </FilterField>
</template>
