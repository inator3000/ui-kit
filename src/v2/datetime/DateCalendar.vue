<template>
  <div class="ik-calendar" :aria-label="label" role="group" @keydown="onKeydown">
    <div class="ik-calendar__head">
      <button type="button" class="ik-calendar__step" :aria-label="stepLabels[0]" :disabled="!canStep(-1)" @click="step(-1)">
        <svg viewBox="0 0 16 16" aria-hidden="true"><path d="M10 3.5L5.5 8l4.5 4.5" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round" /></svg>
      </button>
      <span class="ik-calendar__month" aria-live="polite">
        <button v-if="view !== 'years'" type="button" class="ik-calendar__title" :aria-label="`${heading}, ${view === 'days' ? chooseMonthLabel : chooseYearLabel}`" @click="zoomOut">{{ heading }}</button>
        <template v-else>{{ heading }}</template>
      </span>
      <button type="button" class="ik-calendar__step" :aria-label="stepLabels[1]" :disabled="!canStep(1)" @click="step(1)">
        <svg viewBox="0 0 16 16" aria-hidden="true"><path d="M6 3.5L10.5 8 6 12.5" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round" /></svg>
      </button>
    </div>
    <div class="ik-calendar__stage" :class="{ 'ik-calendar__stage--moving': moving > 0 }">
    <Transition
      :name="`ik-calendar-${motion}`"
      :css="animate"
      @before-enter="moving += 1"
      @after-enter="moving -= 1"
      @enter-cancelled="moving -= 1"
      @before-leave="moving += 1"
      @after-leave="moving -= 1"
      @leave-cancelled="moving -= 1"
    >
    <table v-if="view === 'days'" :key="pane" class="ik-calendar__grid" role="grid" :aria-label="heading">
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
              class="ik-calendar__cell ik-calendar__day"
              :class="{
                'ik-calendar__cell--outside ik-calendar__day--outside': !cell.inMonth,
                'ik-calendar__cell--today ik-calendar__day--today': cell.key === today,
                'ik-calendar__cell--selected ik-calendar__day--selected': cell.key === modelValue,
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
    <table v-else :key="pane" class="ik-calendar__grid ik-calendar__grid--wide" role="grid" :aria-label="heading">
      <tbody ref="body">
        <tr v-for="(row, r) in cells" :key="r">
          <td v-for="cell in row" :key="cell.value" role="gridcell" :aria-selected="cell.selected">
            <button
              type="button"
              class="ik-calendar__cell ik-calendar__pick"
              :class="{
                'ik-calendar__cell--outside': cell.outside,
                'ik-calendar__cell--today': cell.today,
                'ik-calendar__cell--selected': cell.selected,
              }"
              v-bind="{ [view === 'months' ? 'data-month' : 'data-year']: cell.value }"
              :tabindex="cell.focused ? 0 : -1"
              :disabled="cell.disabled"
              :aria-label="cell.label"
              :aria-current="cell.today ? 'date' : undefined"
              @click="choose(cell.value)"
            >{{ cell.text }}</button>
          </td>
        </tr>
      </tbody>
    </table>
    </Transition>
    </div>
  </div>
</template>

<script setup lang="ts">
// A month of days to pick one from: the week starts on the page's first
// day of the week (Settings → Account → Preferences; `firstDay` overrides
// it), the month is named in the page's date preference, today is a ring in
// the brand with a bold number (the picked day is the filled one). The
// arrows move a day or a week, Page Up / Page Down a month, Home / End to
// the week's ends, Enter or Space picks; days outside `min`–`max` are off.
// The heading goes up a level, as the Windows calendar's does: a click on
// "November 2026" shows the year's twelve months (the arrows step a year),
// one on "2026" the decade's years with one either side, dimmed (the arrows
// step a decade). A year chosen shows its months, a month its days; Escape
// goes back down a level without choosing, and over the days is left to
// the popup around it. The arrows, Home / End, Page Up / Page Down (a year,
// a decade) and Enter or Space work in each grid; what is wholly outside
// `min`–`max` is off, today's month and year are ringed as today is.
// Going up a level zooms out, down a level zooms in, the arrows slide the
// page along; with prefers-reduced-motion the change is instant.
// Values are `yyyy-MM-dd` calendar days. Today picked keeps a ring of the
// surface under the calendar inside its fill: `--ik-calendar-surface`, the
// popup's `--color-surface-2` by default; a calendar placed on another
// surface sets it to that one. Hover fills with `--ik-calendar-hover`, the
// strong text colour at 14%: lighter than the popup on dark, darker on light.
import { computed, nextTick, ref, useTemplateRef, watch } from 'vue'
import { formatDate, formatMonth, formatMonthName, formatYear, todayKey } from './format'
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
  previousYearLabel?: string
  nextYearLabel?: string
  previousDecadeLabel?: string
  nextDecadeLabel?: string
  /** What the heading over the days does, after the month it names. */
  chooseMonthLabel?: string
  /** What the heading over the months does, after the year it names. */
  chooseYearLabel?: string
}>(), {
  modelValue: null,
  min: undefined,
  max: undefined,
  firstDay: undefined,
  label: 'Calendar',
  previousLabel: 'Previous month',
  nextLabel: 'Next month',
  previousYearLabel: 'Previous year',
  nextYearLabel: 'Next year',
  previousDecadeLabel: 'Previous decade',
  nextDecadeLabel: 'Next decade',
  chooseMonthLabel: 'choose the month',
  chooseYearLabel: 'choose the year',
})
const emit = defineEmits<{ 'update:modelValue': [value: string], pick: [value: string] }>()
const body = useTemplateRef<HTMLElement>('body')

type View = 'days' | 'months' | 'years'
const view = ref<View>('days')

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
// The focused day never leaves min–max: a day that is off cannot hold focus,
// nor a month or a year with no day that is on.
function clamp(key: string): string {
  if (props.min && key < props.min) return props.min
  if (props.max && key > props.max) return props.max
  return key
}
const focused = ref(clamp(props.modelValue && dateOf(props.modelValue) ? props.modelValue : today.value))
watch(() => props.modelValue, (value) => { if (value && dateOf(value)) focused.value = clamp(value) })

const start = computed(() => props.firstDay ?? firstDayOfWeek())
const monthKey = computed(() => `${focused.value.slice(0, 7)}-01`)
const year = computed(() => Number(focused.value.slice(0, 4)))
const decade = computed(() => Math.floor(year.value / 10) * 10)
const heading = computed(() => {
  if (view.value === 'days') return formatMonth(monthKey.value)
  if (view.value === 'months') return formatYear(year.value)
  return `${formatYear(decade.value)}–${formatYear(decade.value + 9)}`
})
// The page a grid shows: its month, its year or its decade. A new page is
// a new grid, and the old one moves out as the new one moves in, both in
// the same place (the calendar keeps its size): up a level everything
// shrinks, down a level it grows, a page on slides in from the right and
// one back from the left. With prefers-reduced-motion the grid is swapped
// at once.
const LEVEL: Record<View, number> = { days: 0, months: 1, years: 2 }
const pane = computed(() => {
  if (view.value === 'days') return `days:${monthKey.value}`
  if (view.value === 'months') return `months:${pad(year.value, 4)}`
  return `years:${pad(decade.value, 4)}`
})
const motion = ref<'up' | 'down' | 'next' | 'previous'>('next')
const animate = ref(true)
// How many grids are moving: the stage clips what a zoom draws beyond it.
const moving = ref(0)
const reducedMotion = () => typeof window !== 'undefined' && typeof window.matchMedia === 'function'
  && window.matchMedia('(prefers-reduced-motion: reduce)').matches
watch([view, pane], ([nextView, nextPane], [lastView, lastPane]) => {
  animate.value = !reducedMotion()
  if (nextView !== lastView) motion.value = LEVEL[nextView] > LEVEL[lastView] ? 'up' : 'down'
  else motion.value = nextPane > lastPane ? 'next' : 'previous'
}, { flush: 'sync' })

const stepLabels = computed(() => {
  if (view.value === 'days') return [props.previousLabel, props.nextLabel]
  if (view.value === 'months') return [props.previousYearLabel, props.nextYearLabel]
  return [props.previousDecadeLabel, props.nextDecadeLabel]
})

const WEEKDAY_SHORT = ['Su', 'Mo', 'Tu', 'We', 'Th', 'Fr', 'Sa']
const WEEKDAY_LONG = ['Sunday', 'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday']
const weekdays = computed(() => Array.from({ length: 7 }, (_, i) => {
  const day = (start.value + i) % 7
  return { short: WEEKDAY_SHORT[day], long: WEEKDAY_LONG[day] }
}))

function outside(key: string): boolean {
  return (!!props.min && key < props.min) || (!!props.max && key > props.max)
}
// A month (`yyyy-MM`) or a year (`yyyy`) is off when none of its days is on.
function spanOff(prefix: string): boolean {
  const length = prefix.length
  return (!!props.min && prefix < props.min.slice(0, length)) || (!!props.max && prefix > props.max.slice(0, length))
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

interface Cell { value: string, text: string, label: string, outside: boolean, today: boolean, selected: boolean, focused: boolean, disabled: boolean }
// Four to a row, three rows: the year's months, or the decade's years with
// the one before it and the one after.
const cells = computed(() => {
  const list: Cell[] = []
  if (view.value === 'months') {
    for (let month = 1; month <= 12; month += 1) {
      const value = `${pad(year.value, 4)}-${pad(month)}`
      list.push({
        value,
        text: formatMonthName(month),
        label: formatMonth(`${value}-01`),
        outside: false,
        today: value === today.value.slice(0, 7),
        selected: value === props.modelValue?.slice(0, 7),
        focused: value === focused.value.slice(0, 7),
        disabled: spanOff(value),
      })
    }
  } else {
    for (let at = decade.value - 1; at <= decade.value + 10; at += 1) {
      const value = pad(at, 4)
      list.push({
        value,
        text: formatYear(at),
        label: formatYear(at),
        outside: at < decade.value || at > decade.value + 9,
        today: value === today.value.slice(0, 4),
        selected: value === props.modelValue?.slice(0, 4),
        focused: value === focused.value.slice(0, 4),
        disabled: spanOff(value),
      })
    }
  }
  return [list.slice(0, 4), list.slice(4, 8), list.slice(8, 12)]
})

// The months a step of each view is: a month, a year, a decade.
const SPAN: Record<View, number> = { days: 1, months: 12, years: 120 }
function canStep(direction: -1 | 1): boolean {
  const target = addMonths(monthKey.value, direction * SPAN[view.value])
  const width = view.value === 'days' ? 7 : 4
  if (view.value === 'years') {
    const first = Math.floor(Number(target.slice(0, 4)) / 10) * 10
    if (direction < 0 && props.min) return pad(first + 9, 4) >= props.min.slice(0, 4)
    if (direction > 0 && props.max) return pad(first, 4) <= props.max.slice(0, 4)
    return true
  }
  if (direction < 0 && props.min) return target.slice(0, width) >= props.min.slice(0, width)
  if (direction > 0 && props.max) return target.slice(0, width) <= props.max.slice(0, width)
  return true
}
function step(direction: -1 | 1) {
  focused.value = clamp(addMonths(focused.value, direction * SPAN[view.value]))
}
function pick(key: string) {
  if (outside(key)) return
  focused.value = key
  emit('update:modelValue', key)
  emit('pick', key)
}
function show(next: View) {
  view.value = next
  focusCell()
}
function zoomOut() {
  show(view.value === 'days' ? 'months' : 'years')
}
// A month (`yyyy-MM`) or a year (`yyyy`) chosen: its days or its months,
// on the same day of the month as near as min–max let it.
function choose(value: string) {
  if (spanOff(value)) return
  if (view.value === 'months') {
    const [y, m] = value.split('-').map(Number)
    focused.value = clamp(addMonths(focused.value, (y - year.value) * 12 + m - Number(focused.value.slice(5, 7))))
    show('days')
  } else {
    focused.value = clamp(addMonths(focused.value, (Number(value) - year.value) * 12))
    show('months')
  }
}
function focusCell() {
  void nextTick(() => {
    const selector = view.value === 'days'
      ? `[data-day="${focused.value}"]`
      : view.value === 'months' ? `[data-month="${focused.value.slice(0, 7)}"]` : `[data-year="${focused.value.slice(0, 4)}"]`
    body.value?.querySelector<HTMLElement>(selector)?.focus()
  })
}

function dayMove(key: string): string | undefined {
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
  return moves[key]?.()
}
// Over the months a move is a month, a row four, a page a year; over the
// years a year, four, a decade.
function spanMove(key: string): string | undefined {
  const unit = view.value === 'months' ? 1 : 12
  const column = view.value === 'months'
    ? (Number(focused.value.slice(5, 7)) - 1) % 4
    : (year.value - decade.value + 1) % 4
  const moves: Record<string, number> = {
    ArrowLeft: -1, ArrowRight: 1, ArrowUp: -4, ArrowDown: 4, PageUp: -12, PageDown: 12, Home: -column, End: 3 - column,
  }
  if (!(key in moves)) return undefined
  const by = key.startsWith('Page') ? moves[key] * (view.value === 'months' ? 1 : 10) : moves[key] * unit
  return addMonths(focused.value, by)
}

function onKeydown(event: KeyboardEvent) {
  if (event.key === 'Escape') {
    if (view.value === 'days') return
    event.preventDefault()
    event.stopPropagation()
    show(view.value === 'years' ? 'months' : 'days')
    return
  }
  if (!(event.target as Element | null)?.closest?.('.ik-calendar__grid')) return
  if (view.value !== 'days' && (event.key === 'Enter' || event.key === ' ')) {
    event.preventDefault()
    choose(view.value === 'months' ? focused.value.slice(0, 7) : focused.value.slice(0, 4))
    return
  }
  const next = view.value === 'days' ? dayMove(event.key) : spanMove(event.key)
  if (next === undefined) return
  event.preventDefault()
  focused.value = clamp(next)
  focusCell()
}

defineExpose({ focus: focusCell })
</script>

<style>
.ik-calendar {
  /* Today's ring: the brand, a third of the way to the strong text, which
     keeps it at 3:1 or more on a dark surface and on a light one. */
  --ik-calendar-today: color-mix(in srgb, var(--color-brand, #f5a524) 70%, var(--color-text-strong));
  /* What is under the calendar: the popup's surface. Today picked shows it
     as a ring inside the fill. */
  --ik-calendar-surface: var(--color-surface-2);
  /* Under the pointer: the strong text colour at 14% over the popup, so a
     hover lightens on a dark theme and darkens on a light one (1.3:1 or
     more against surface-2 in both; surface-raised is darker than the popup
     on dark and all but vanished). QuickChips' hover is the same mix. */
  --ik-calendar-hover: color-mix(in srgb, var(--color-text-strong) 14%, transparent);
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
.ik-calendar__title,
.ik-calendar__cell {
  appearance: none;
  border: 0;
  border-radius: 7px;
  background: transparent;
  color: inherit;
  font: inherit;
  cursor: pointer;
}

/* As tall as the arrows: the decade's heading, plain text, keeps the row's height. */
.ik-calendar__title {
  height: 30px;
  padding: 0 10px;
  font-weight: 600;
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

/* Both grids in one place while one moves out and the other in. */
.ik-calendar__stage {
  display: grid;
}

.ik-calendar__stage > .ik-calendar__grid {
  grid-area: 1 / 1;
}

/* A zoom draws beyond the grid for a moment: not over the heading. */
.ik-calendar__stage--moving {
  overflow: hidden;
}

.ik-calendar__grid {
  border-collapse: collapse;
}

/* Transform and opacity only, ~180ms: up a level zooms out (everything
   shrinks), down a level zooms in, a page slides 16px in the arrow's
   direction. With prefers-reduced-motion the classes are off (`:css`). */
.ik-calendar-up-enter-active,
.ik-calendar-up-leave-active,
.ik-calendar-down-enter-active,
.ik-calendar-down-leave-active,
.ik-calendar-next-enter-active,
.ik-calendar-next-leave-active,
.ik-calendar-previous-enter-active,
.ik-calendar-previous-leave-active {
  transition: transform 180ms cubic-bezier(.2, 0, 0, 1), opacity 180ms cubic-bezier(.2, 0, 0, 1);
}

/* The grid leaving takes no click: a slide's new grid starts 16px to one
   side and a zoom's smaller, so the old one is alone under the edges, and
   a click there would pick a day of the page just left. */
.ik-calendar-up-leave-active,
.ik-calendar-down-leave-active,
.ik-calendar-next-leave-active,
.ik-calendar-previous-leave-active {
  pointer-events: none;
}

.ik-calendar-up-enter-from,
.ik-calendar-down-leave-to {
  opacity: 0;
  transform: scale(1.12);
}

.ik-calendar-up-leave-to,
.ik-calendar-down-enter-from {
  opacity: 0;
  transform: scale(.88);
}

.ik-calendar-next-enter-from,
.ik-calendar-previous-leave-to {
  opacity: 0;
  transform: translateX(16px);
}

.ik-calendar-next-leave-to,
.ik-calendar-previous-enter-from {
  opacity: 0;
  transform: translateX(-16px);
}

.ik-calendar__weekday {
  padding: 2px 0 4px;
  color: var(--color-text-muted);
  font-size: 11px;
  line-height: 16px;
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

/* Four months or years to a row, three rows, as wide and as tall as the
   days with their weekdays (22px and six rows of 34px): the heading and the
   arrows stay where they are when the view changes. */
.ik-calendar__grid--wide {
  height: 226px;
}

.ik-calendar__pick {
  width: 61px;
  height: 52px;
  color: var(--color-text-strong);
}

/* The months either side (and the years either side of the decade): the
   day colour at 40%, readable but clearly weaker than the month's. */
.ik-calendar__cell--outside {
  color: color-mix(in srgb, var(--color-text-strong) 40%, transparent);
}

.ik-calendar__cell--today {
  box-shadow: inset 0 0 0 2px var(--ik-calendar-today);
  font-weight: 700;
}

/* The picked one: the brand's fill with the application's colour for text
   on it (--color-brand-fg, as the kit's buttons), else a dark one, which
   holds 4.5:1 on a light or a saturated brand where white does not. */
.ik-calendar__cell--selected {
  background: var(--color-brand);
  color: var(--color-brand-fg, #1a1207);
}

.ik-calendar__cell--today.ik-calendar__cell--selected {
  box-shadow: inset 0 0 0 2px var(--color-brand), inset 0 0 0 3.5px var(--ik-calendar-surface);
}

.ik-calendar__cell:disabled,
.ik-calendar__step:disabled {
  opacity: .35;
  cursor: not-allowed;
}

/* Keyboard focus on a day, a month or a year: a ring in the strong text
   colour outside the cell, so it is never taken for today's brand ring
   inside it (docs/v2.md, DateCalendar). The heading and the arrows ring
   in the brand as every kit button does. Hover only fills. */
.ik-calendar__cell:focus-visible {
  outline: 2px solid var(--color-text-strong);
  outline-offset: 1px;
}

.ik-calendar__title:focus-visible,
.ik-calendar__step:focus-visible {
  outline: 2px solid var(--color-brand);
  outline-offset: 1px;
}

@media (hover: hover) and (pointer: fine) {
  .ik-calendar__cell:hover:not(:disabled):not(.ik-calendar__cell--selected),
  .ik-calendar__title:hover,
  .ik-calendar__step:hover:not(:disabled) {
    background: var(--ik-calendar-hover);
  }

  .ik-calendar__cell--selected:hover:not(:disabled) {
    background: var(--color-brand-hover, var(--color-brand));
  }
}
</style>
