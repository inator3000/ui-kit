<template>
  <div class="ik-calendar" :aria-label="label" role="group">
    <div class="ik-calendar__head">
      <button type="button" class="ik-calendar__step" :aria-label="previousLabel" :disabled="!canStep(-1)" @click="step(-1)">
        <svg viewBox="0 0 16 16" aria-hidden="true"><path d="M10 3.5L5.5 8l4.5 4.5" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round" /></svg>
      </button>
      <span class="ik-calendar__month" aria-live="polite">{{ monthLabel }}</span>
      <button type="button" class="ik-calendar__step" :aria-label="nextLabel" :disabled="!canStep(1)" @click="step(1)">
        <svg viewBox="0 0 16 16" aria-hidden="true"><path d="M6 3.5L10.5 8 6 12.5" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round" /></svg>
      </button>
    </div>
    <table class="ik-calendar__grid" role="grid" :aria-label="monthLabel" @keydown="onKeydown">
      <thead>
        <tr>
          <th v-for="day in weekdays" :key="day.short" scope="col" :abbr="day.long" class="ik-calendar__weekday">{{ day.short }}</th>
        </tr>
      </thead>
      <tbody ref="body">
        <tr v-for="(week, w) in weeks" :key="w">
          <td v-for="cell in week" :key="cell.key" role="gridcell" :aria-selected="cell.key === modelValue">
            <button
              type="button"
              class="ik-calendar__day"
              :class="{
                'ik-calendar__day--outside': !cell.inMonth,
                'ik-calendar__day--today': cell.key === today,
                'ik-calendar__day--selected': cell.key === modelValue,
              }"
              :data-day="cell.key"
              :tabindex="cell.key === focused ? 0 : -1"
              :disabled="cell.disabled"
              :aria-label="cell.label"
              :aria-current="cell.key === today ? 'date' : undefined"
              @click="pick(cell.key)"
            >{{ cell.day }}</button>
          </td>
        </tr>
      </tbody>
    </table>
  </div>
</template>

<script setup lang="ts">
// A month of days to pick one from: the week starts on the page's first
// day of the week (Settings → Account → Preferences; `firstDay` overrides
// it), the month is named in the page's date preference, today is marked.
// The arrows move a day or a week, Page Up / Page Down a month, Home / End
// to the week's ends, Enter or Space picks; days outside `min`–`max` are
// off. Values are `yyyy-MM-dd` calendar days.
import { computed, nextTick, ref, useTemplateRef, watch } from 'vue'
import { formatDate, formatMonth, todayKey } from './format'
import { firstDayOfWeek } from './preferences'

const props = withDefaults(defineProps<{
  modelValue?: string | null
  min?: string
  max?: string
  /** 0 Sunday, 1 Monday, 6 Saturday. Default: the page's first day of the week. */
  firstDay?: 0 | 1 | 2 | 3 | 4 | 5 | 6
  label?: string
  previousLabel?: string
  nextLabel?: string
}>(), {
  modelValue: null,
  min: undefined,
  max: undefined,
  firstDay: undefined,
  label: 'Calendar',
  previousLabel: 'Previous month',
  nextLabel: 'Next month',
})
const emit = defineEmits<{ 'update:modelValue': [value: string], pick: [value: string] }>()
const body = useTemplateRef<HTMLElement>('body')

const KEY = /^(\d{4})-(\d{2})-(\d{2})$/
const pad = (n: number, width = 2) => String(n).padStart(width, '0')
const keyOf = (date: Date) => `${pad(date.getUTCFullYear(), 4)}-${pad(date.getUTCMonth() + 1)}-${pad(date.getUTCDate())}`
function dateOf(key: string | null | undefined): Date | null {
  const match = key ? KEY.exec(key) : null
  if (!match) return null
  const date = new Date(Date.UTC(Number(match[1]), Number(match[2]) - 1, Number(match[3]), 12))
  return keyOf(date) === key ? date : null
}
function addDays(key: string, days: number): string {
  const date = dateOf(key)!
  date.setUTCDate(date.getUTCDate() + days)
  return keyOf(date)
}
function addMonths(key: string, months: number): string {
  const date = dateOf(key)!
  const day = date.getUTCDate()
  date.setUTCDate(1)
  date.setUTCMonth(date.getUTCMonth() + months)
  const last = new Date(Date.UTC(date.getUTCFullYear(), date.getUTCMonth() + 1, 0, 12)).getUTCDate()
  date.setUTCDate(Math.min(day, last))
  return keyOf(date)
}

// Today on the page's zone's clock (the chosen one, else the browser's): the
// day the date headings call Today.
const today = computed(() => todayKey())
// The focused day never leaves min–max: a day that is off cannot hold focus.
function clamp(key: string): string {
  if (props.min && key < props.min) return props.min
  if (props.max && key > props.max) return props.max
  return key
}
const focused = ref(clamp(props.modelValue && dateOf(props.modelValue) ? props.modelValue : today.value))
watch(() => props.modelValue, (value) => { if (value && dateOf(value)) focused.value = clamp(value) })

const start = computed(() => props.firstDay ?? firstDayOfWeek())
const monthKey = computed(() => `${focused.value.slice(0, 7)}-01`)
const monthLabel = computed(() => formatMonth(monthKey.value))

const WEEKDAY_SHORT = ['Su', 'Mo', 'Tu', 'We', 'Th', 'Fr', 'Sa']
const WEEKDAY_LONG = ['Sunday', 'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday']
const weekdays = computed(() => Array.from({ length: 7 }, (_, i) => {
  const day = (start.value + i) % 7
  return { short: WEEKDAY_SHORT[day], long: WEEKDAY_LONG[day] }
}))

function outside(key: string): boolean {
  return (!!props.min && key < props.min) || (!!props.max && key > props.max)
}

const weeks = computed(() => {
  const first = dateOf(monthKey.value)!
  const lead = (first.getUTCDay() - start.value + 7) % 7
  let key = addDays(monthKey.value, -lead)
  const rows = []
  for (let w = 0; w < 6; w += 1) {
    const row = []
    for (let d = 0; d < 7; d += 1) {
      row.push({
        key,
        day: Number(key.slice(8)),
        inMonth: key.slice(0, 7) === monthKey.value.slice(0, 7),
        disabled: outside(key),
        label: formatDate(key, { weekday: true }),
      })
      key = addDays(key, 1)
    }
    rows.push(row)
  }
  return rows
})

function canStep(months: number): boolean {
  const target = addMonths(monthKey.value, months)
  if (months < 0 && props.min) return target.slice(0, 7) >= props.min.slice(0, 7)
  if (months > 0 && props.max) return target.slice(0, 7) <= props.max.slice(0, 7)
  return true
}
function step(months: number) {
  focused.value = clamp(addMonths(focused.value, months))
}
function pick(key: string) {
  if (outside(key)) return
  focused.value = key
  emit('update:modelValue', key)
  emit('pick', key)
}
function focusDay() {
  void nextTick(() => body.value?.querySelector<HTMLElement>(`[data-day="${focused.value}"]`)?.focus())
}

function onKeydown(event: KeyboardEvent) {
  const weekday = (dateOf(focused.value)!.getUTCDay() - start.value + 7) % 7
  const moves: Record<string, () => string> = {
    ArrowLeft: () => addDays(focused.value, -1),
    ArrowRight: () => addDays(focused.value, 1),
    ArrowUp: () => addDays(focused.value, -7),
    ArrowDown: () => addDays(focused.value, 7),
    PageUp: () => addMonths(focused.value, -1),
    PageDown: () => addMonths(focused.value, 1),
    Home: () => addDays(focused.value, -weekday),
    End: () => addDays(focused.value, 6 - weekday),
  }
  const move = moves[event.key]
  if (!move) return
  event.preventDefault()
  focused.value = clamp(move())
  focusDay()
}

defineExpose({ focus: focusDay })
</script>

<style>
.ik-calendar {
  display: grid;
  gap: 6px;
  padding: 8px;
  font-variant-numeric: tabular-nums;
}

.ik-calendar__head {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 8px;
}

.ik-calendar__month {
  color: var(--color-text-strong);
  font-weight: 600;
}

.ik-calendar__step,
.ik-calendar__day {
  appearance: none;
  border: 0;
  border-radius: 7px;
  background: transparent;
  color: inherit;
  font: inherit;
  cursor: pointer;
}

.ik-calendar__step {
  display: inline-grid;
  place-items: center;
  width: 30px;
  height: 30px;
  color: var(--color-text-muted);
}

.ik-calendar__step svg {
  width: 16px;
  height: 16px;
}

.ik-calendar__grid {
  border-collapse: collapse;
}

.ik-calendar__weekday {
  padding: 2px 0 4px;
  color: var(--color-text-muted);
  font-size: 11px;
  font-weight: 600;
  text-align: center;
}

.ik-calendar__grid td {
  padding: 1px;
  text-align: center;
}

.ik-calendar__day {
  width: 34px;
  height: 32px;
  color: var(--color-text-strong);
}

.ik-calendar__day--outside {
  color: var(--color-text-muted);
}

.ik-calendar__day--today {
  box-shadow: inset 0 0 0 1px var(--color-border);
}

.ik-calendar__day--selected {
  background: var(--color-brand);
  color: #fff;
}

.ik-calendar__day:disabled,
.ik-calendar__step:disabled {
  opacity: .35;
  cursor: not-allowed;
}

.ik-calendar__day:focus-visible,
.ik-calendar__step:focus-visible {
  outline: 2px solid var(--color-brand);
  outline-offset: 1px;
}

@media (hover: hover) and (pointer: fine) {
  .ik-calendar__day:hover:not(:disabled):not(.ik-calendar__day--selected),
  .ik-calendar__step:hover:not(:disabled) {
    background: var(--color-surface-raised);
  }
}
</style>
