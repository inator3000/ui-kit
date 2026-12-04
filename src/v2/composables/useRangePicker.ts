import { computed, ref, type Ref } from 'vue'

import type { SelectChipOption } from '../components/selectChip'
import type { StoredChoiceValue } from '../runtime/storedChoice'
import { useStoredChoice } from './useStoredChoice'

/** One range of a `RangePicker`: `label` on the chip and the segments, `menuLabel` in the chip's menu. */
export type RangeOption<T extends StoredChoiceValue = StoredChoiceValue> = SelectChipOption<T>

/**
 * A range and its choices, made by `useRangePicker` and shown by `RangePicker`
 * or `DashboardHeader`'s `range`. The page reads `value` for its requests;
 * only `select` changes it.
 */
export interface RangePickerState<T extends StoredChoiceValue = StoredChoiceValue> {
  readonly value: Readonly<Ref<T>>
  readonly options: readonly RangeOption<T>[]
  /** Makes `value` the range (and stores it); the current range, a disabled one or a value that is not an option change nothing. */
  select(value: T): void
}

/**
 * What `RangePicker` and `DashboardHeader` take: a `RangePickerState` as
 * `useRangePicker` made it, or as a store's reactive state (Pinia's included)
 * hands it out, its `value` unwrapped to the range itself.
 */
export type RangePickerSource<T extends StoredChoiceValue = StoredChoiceValue> =
  | RangePickerState<T>
  | {
    readonly value: T
    readonly options: readonly RangeOption<T>[]
    select(value: T): void
  }

const UNITS = { h: 'hour', d: 'day', w: 'week' } as const

/**
 * The option a range token stands for: `'today'` is Today, `'<n>h'`, `'<n>d'`
 * and `'<n>w'` read `<n>h` on the chip and "Last <n> hours" (days, weeks) in
 * the menu, any other string or number is its own label. An object is taken
 * as it is.
 */
export function rangeOption<T extends StoredChoiceValue>(range: T | RangeOption<T>): RangeOption<T> {
  if (typeof range === 'object') return range
  if (range === 'today') return { value: range, label: 'Today', menuLabel: 'Today' }
  const token = typeof range === 'string' ? /^(\d+)([hdw])$/.exec(range) : null
  if (!token) return { value: range, label: String(range) }
  const count = Number(token[1])
  const unit = UNITS[token[2] as keyof typeof UNITS]
  return { value: range, label: token[0], menuLabel: count === 1 ? `Last ${unit}` : `Last ${count} ${unit}s` }
}

/**
 * A page's range with its choices, remembered between visits under
 * `storageKey` (`null`: not remembered). `value` starts with the stored range
 * at once, so the page's first request already uses it; `fallback` when
 * nothing valid is stored.
 *
 *   const period = useRangePicker('steaminator.dashboard.period', ['today', '7d', '30d'], '30d')
 *   // <DashboardHeader :range="period" range-label="Reporting period" />
 *   // the request: getStats({ period: period.value.value })
 */
export function useRangePicker<T extends StoredChoiceValue>(
  storageKey: string | null,
  ranges: readonly (T | RangeOption<T>)[],
  fallback: NoInfer<T>,
): RangePickerState<T> {
  const options = Object.freeze(ranges.map(range => rangeOption<T>(range)))
  const values = options.map(option => option.value)
  const current: Ref<T> = storageKey === null
    ? ref(fallback) as Ref<T>
    : useStoredChoice(storageKey, values, fallback)
  return {
    value: computed(() => current.value),
    options,
    select(value) {
      const option = options.find(candidate => candidate.value === value)
      if (!option || option.disabled || value === current.value) return
      current.value = value
    },
  }
}
