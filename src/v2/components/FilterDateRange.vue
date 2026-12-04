<script setup lang="ts">
// A filter's "from … to" days: two v2 `DateInput`s side by side under one
// caption (a `FilterField` group, `label`), each named on its own
// (`startAriaLabel`, `endAriaLabel`). The start cannot be after the end nor
// the end before the start: each calendar stops at the other's day, and a
// day typed past it is not taken. The root's `FilterDateRange`, the same `v-model:start` / `v-model:end`: the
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
// so the range never turns inside out. A field is typed a segment at a time
// and sends a whole day after each: a year passes 0002, 0020 and 0202 on the
// way to 2026 (a day before the year 1000 is a year still being typed and is
// not taken), and a month and a day go through with the old year. So when
// the last day typed in a field was not taken, the field goes back, once the
// focus leaves the two fields, to the day it held when the focus came in: no
// part of a refused day stays in the filter (and if that turns the range
// inside out against the other field, both go back). Each field then shows
// its day.
// Keys are YYYY-MM-DD, so they order as text.
type End = 'start' | 'end'
const model = { start, end }
let entered: Record<End, number | null> | null = null
const refused: Record<End, boolean> = { start: false, end: false }

function commit(which: End, key: string | null) {
  const other = keyOf(model[which === 'start' ? 'end' : 'start'].value)
  const past = key !== null && (key < '1000' || (other !== null && (which === 'start' ? key > other : key < other)))
  refused[which] = past
  if (!past) model[which].value = timeOf(key)
}

function enter(event: FocusEvent) {
  if (fields.value?.contains(event.relatedTarget as Node | null)) return
  entered = { start: start.value, end: end.value }
  refused.start = false
  refused.end = false
}

function leave(event: FocusEvent) {
  if (fields.value?.contains(event.relatedTarget as Node | null)) return
  if (entered) {
    // The days to keep, worked out before any is set: a model reads the
    // parent's value until it renders again.
    const next = {
      start: refused.start ? entered.start : start.value,
      end: refused.end ? entered.end : end.value,
    }
    // The other field may have taken a day against the refused one's
    // intermediate, which its restore now passes: then both go back to the
    // days the focus came in on, which were in order.
    const kept = next.start !== null && next.end !== null && next.start > next.end ? entered : next
    if (kept.start !== start.value) start.value = kept.start
    if (kept.end !== end.value) end.value = kept.end
  }
  refused.start = false
  refused.end = false
  entered = null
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
    <div ref="fields" class="ik-filter-date-range__fields" @focusin="enter" @focusout="leave">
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
