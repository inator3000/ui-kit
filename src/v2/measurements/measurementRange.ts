import { computed, ref, watch, type Ref } from 'vue'
import type {
  MeasurementDateRange,
  MeasurementDateRangePreset,
  MeasurementEvent,
} from './measurementTypes'
import {
  measurementDateKeyTimestamp,
  measurementEventDateKey,
  measurementPresetDateRange,
} from './measurementModel'

export const measurementRangePresetOptions: ReadonlyArray<{
  value: Exclude<MeasurementDateRangePreset, 'custom'>
  label: string
}> = [
  { value: '7d', label: '7d' },
  { value: '30d', label: '30d' },
  { value: '90d', label: '90d' },
  { value: '1y', label: '1y' },
  { value: 'all', label: 'All' },
]

export interface UseMeasurementRangeOptions {
  initialDateFrom: () => string | null | undefined
  initialDateTo: () => string | null | undefined
  timeZone: Readonly<Ref<string>>
  groupEvents: Readonly<Ref<MeasurementEvent[]>>
  onApply: (range: MeasurementDateRange, notify: boolean) => void
}

/** Own date-picker state and normalize every range before the explorer applies it. */
export function useMeasurementRange(options: UseMeasurementRangeOptions) {
  const dateFrom = ref<string | null>(null)
  const dateTo = ref<string | null>(null)
  const rangePreset = ref<MeasurementDateRangePreset>('all')
  const customPickerStart = ref<string | null>(null)
  const customPickerEnd = ref<string | null>(null)

  function validDateKey(value: string | null | undefined): value is string {
    return typeof value === 'string'
      && measurementDateKeyTimestamp(value, false, options.timeZone.value) !== null
  }

  const customRangeInvalid = computed(() => validDateKey(customPickerStart.value)
    && validDateKey(customPickerEnd.value)
    && customPickerStart.value > customPickerEnd.value)

  function normalizeInitialRange(
    from: string | null | undefined,
    to: string | null | undefined,
  ): MeasurementDateRange {
    const nextFrom = validDateKey(from) ? from : null
    const nextTo = validDateKey(to) ? to : null
    if (nextFrom !== null && nextTo !== null && nextFrom > nextTo) {
      return { dateFrom: null, dateTo: null, preset: 'all' }
    }
    return {
      dateFrom: nextFrom,
      dateTo: nextTo,
      preset: nextFrom === null && nextTo === null ? 'all' : 'custom',
    }
  }

  function applyRange(range: MeasurementDateRange, notify = true) {
    dateFrom.value = range.dateFrom
    dateTo.value = range.dateTo
    rangePreset.value = range.preset
    customPickerStart.value = range.dateFrom
    customPickerEnd.value = range.dateTo
    options.onApply(range, notify)
  }

  watch(
    [options.initialDateFrom, options.initialDateTo, options.timeZone],
    ([from, to]) => {
      const normalized = normalizeInitialRange(from, to)
      if (dateFrom.value === normalized.dateFrom && dateTo.value === normalized.dateTo) return
      applyRange(normalized, false)
    },
    { immediate: true },
  )

  function chooseRangePreset(preset: Exclude<MeasurementDateRangePreset, 'custom'>) {
    applyRange({
      ...measurementPresetDateRange(preset, new Date(), options.timeZone.value),
      preset,
    })
  }

  function showCustomRange() {
    rangePreset.value = 'custom'
    if (customPickerStart.value === null && options.groupEvents.value.length) {
      customPickerStart.value = measurementEventDateKey(
        options.groupEvents.value[0],
        options.timeZone.value,
      )
    }
    if (customPickerEnd.value === null && options.groupEvents.value.length) {
      customPickerEnd.value = measurementEventDateKey(
        options.groupEvents.value[options.groupEvents.value.length - 1],
        options.timeZone.value,
      )
    }
  }

  function commitCustomRange() {
    const nextFrom = validDateKey(customPickerStart.value) ? customPickerStart.value : null
    const nextTo = validDateKey(customPickerEnd.value) ? customPickerEnd.value : null
    if (customRangeInvalid.value) return
    applyRange({
      dateFrom: nextFrom,
      dateTo: nextTo,
      preset: nextFrom === null && nextTo === null ? 'all' : 'custom',
    })
  }

  // By value (a v2 DateInput's model) or by a native date input's event.
  function setCustomStart(value: string | null) {
    customPickerStart.value = value || null
    commitCustomRange()
  }

  function setCustomEnd(value: string | null) {
    customPickerEnd.value = value || null
    commitCustomRange()
  }

  function updateCustomStart(event: Event) {
    setCustomStart((event.target as HTMLInputElement).value)
  }

  function updateCustomEnd(event: Event) {
    setCustomEnd((event.target as HTMLInputElement).value)
  }

  return {
    setCustomStart,
    setCustomEnd,
    applyRange,
    chooseRangePreset,
    customPickerEnd,
    customPickerStart,
    customRangeInvalid,
    dateFrom,
    dateTo,
    rangePreset,
    rangePresetOptions: measurementRangePresetOptions,
    showCustomRange,
    updateCustomEnd,
    updateCustomStart,
  }
}
