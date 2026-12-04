<script setup lang="ts" generic="T extends StoredChoiceValue">
// A page's range ("Today 7d 30d"), from `useRangePicker`: a v2
// `SegmentedPicker` above the phone breakpoint, a v2 `SelectChip` (its list a
// sheet) at or below it; `mode` keeps one form at every width. A press on the
// current range changes nothing. The root's `RangePicker`, the same props;
// beside a v2 `DashboardHeader` it goes in `#actions`.
import { computed, unref } from 'vue'
import { useMediaQuery } from '../composables/useMediaQuery'
import type { RangePickerSource } from '../composables/useRangePicker'
import { IK_MOBILE_BREAKPOINT } from '../constants'
import type { StoredChoiceValue } from '../runtime/storedChoice'
import SegmentedPicker from './SegmentedPicker.vue'
import SelectChip from './SelectChip.vue'

const props = withDefaults(defineProps<{
  /** The range and its choices, from `useRangePicker`; the picker keeps no state of its own. */
  range: RangePickerSource<T>
  /** Names the picker and titles the chip's phone sheet. */
  ariaLabel?: string
  /**
   * `auto`: segments above the kit's mobile breakpoint, a chip that opens a
   * sheet at or below it. `segmented` and `chip` keep one form at every width.
   */
  mode?: 'auto' | 'segmented' | 'chip'
  /** The segments' size. */
  size?: 'small' | 'medium'
}>(), {
  ariaLabel: 'Range',
  mode: 'auto',
  size: 'medium',
})

const isMobile = useMediaQuery(`(max-width: ${IK_MOBILE_BREAKPOINT}px)`)
const chip = computed(() => props.mode === 'chip' || (props.mode === 'auto' && isMobile.value))

// A store's reactive state unwraps the refs it holds, `value` included, so
// the range may arrive as a plain value.
const current = computed(() => unref(props.range.value) as T)
const segments = computed(() => props.range.options.map(({ value, label, disabled }) => ({ value, label, disabled })))

// The segments report a click on the checked one too. A state an application
// builds itself (a store's action that refetches) hears only real changes.
function select(value: T) {
  if (value === current.value) return
  props.range.select(value)
}
</script>

<template>
  <SelectChip
    v-if="chip"
    :model-value="current"
    :options="range.options"
    :aria-label="ariaLabel"
    @update:model-value="select"
  />
  <SegmentedPicker
    v-else
    :model-value="current"
    :options="segments"
    :aria-label="ariaLabel"
    :size="size"
    @update:model-value="select"
  />
</template>
