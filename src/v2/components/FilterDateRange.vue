<script setup lang="ts">
// A filter's "from … to" days: two v2 `DateInput`s side by side under one
// caption (a `FilterField` group, `label`), each named on its own
// (`startAriaLabel`, `endAriaLabel`). The start cannot be after the end nor
// the end before the start: each calendar stops at the other's day, and a
// day typed past it is taken as that day. The
// root's `FilterDateRange`, the same `v-model:start` / `v-model:end`: the
// local midnight of the day in milliseconds, or null. The calendar's first day
// of the week and the field's date format are the page's preferences.
import { computed, nextTick, useTemplateRef } from 'vue'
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

const fields = useTemplateRef<HTMLElement>('fields')

// The calendars stop at the other day, but a day can also be typed (the
// root's naive fields could not be): one past the other day is not taken,
// so the range never turns inside out. A year is typed a digit at a time and
// passes 0002, 0020 and 0202 on the way to 2026: a day before the year 1000
// is a year still being typed and is not taken either, so the page's filter
// never jumps to it. Once the focus leaves the fields, each shows its day
// again. Keys are YYYY-MM-DD, so they order as text.
function commit(which: 'start' | 'end', key: string | null) {
  if (key !== null && key < '1000') return
  const other = which === 'start' ? keyOf(end.value) : keyOf(start.value)
  if (key !== null && other !== null && (which === 'start' ? key > other : key < other)) return
  if (which === 'start') start.value = timeOf(key)
  else end.value = timeOf(key)
}

function showModel(event: FocusEvent) {
  if (fields.value?.contains(event.relatedTarget as Node | null)) return
  void nextTick(() => {
    const inputs = fields.value?.querySelectorAll<HTMLInputElement>('input[type="date"]') ?? []
    ;[startKey.value, endKey.value].forEach((key, index) => {
      const input = inputs[index]
      if (input && input.value !== (key ?? '')) input.value = key ?? ''
    })
  })
}

const startKey = computed({ get: () => keyOf(start.value), set: key => commit('start', key) })
const endKey = computed({ get: () => keyOf(end.value), set: key => commit('end', key) })
</script>

<template>
  <FilterField class="ik-filter-date-range" :label="label" group>
    <div ref="fields" class="ik-filter-date-range__fields" @focusout="showModel">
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
