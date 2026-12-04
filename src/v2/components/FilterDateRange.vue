<script setup lang="ts">
// A filter's "from … to" days: two v2 `DateInput`s side by side under one
// caption (a `FilterField` group, `label`), each named on its own
// (`startAriaLabel`, `endAriaLabel`). The start cannot be after the end nor
// the end before the start (each calendar stops at the other's day). The
// root's `FilterDateRange`, the same `v-model:start` / `v-model:end`: the
// local midnight of the day in milliseconds, or null. The calendar's first day
// of the week and the field's date format are the page's preferences.
import { computed } from 'vue'
import { localDateKey, parseLocalDate } from '../runtime/dates'
import DateInput from './DateInput.vue'
import FilterField from './FilterField.vue'

withDefaults(defineProps<{
  label?: string
  startAriaLabel?: string
  endAriaLabel?: string
  startPlaceholder?: string
  endPlaceholder?: string
  clearable?: boolean
}>(), {
  label: 'Date range',
  startAriaLabel: 'Start date',
  endAriaLabel: 'End date',
  startPlaceholder: 'Start',
  endPlaceholder: 'End',
  clearable: true,
})

const start = defineModel<number | null>('start', { default: null })
const end = defineModel<number | null>('end', { default: null })

const keyOf = (value: number | null) => (value === null ? null : localDateKey(value))
const timeOf = (key: string | null) => (key ? parseLocalDate(key)?.getTime() ?? null : null)

const startKey = computed({ get: () => keyOf(start.value), set: key => { start.value = timeOf(key) } })
const endKey = computed({ get: () => keyOf(end.value), set: key => { end.value = timeOf(key) } })
</script>

<template>
  <FilterField class="ik-filter-date-range" :label="label" group>
    <div class="ik-filter-date-range__fields">
      <DateInput
        v-model="startKey"
        :aria-label="startAriaLabel"
        :placeholder="startPlaceholder"
        :max="endKey ?? undefined"
        :clearable="clearable"
      />
      <DateInput
        v-model="endKey"
        :aria-label="endAriaLabel"
        :placeholder="endPlaceholder"
        :min="startKey ?? undefined"
        :clearable="clearable"
      />
    </div>
  </FilterField>
</template>

<style>
.ik-filter-date-range__fields {
  display: grid;
  grid-template-columns: repeat(2, minmax(0, 1fr));
  gap: 8px;
}
</style>
