<script setup lang="ts">
import { computed } from 'vue'
import FormField from '../FormField.vue'
import FormStack from '../FormStack.vue'
import SegmentedPicker from '../SegmentedPicker.vue'
import SettingsSection from './SettingsSection.vue'
import type { SegmentedPickerOption } from '../segmentedPicker'
import { useNowTick } from '../../composables/useNowTick'
import { formatDate, formatDateTime } from '../../composables/dateTimeFormat'
import {
  useDateTimeFormat,
  type DateFormat,
  type TimeFormat,
} from '../../composables/useDateTimeFormat'

withDefaults(defineProps<{
  title?: string
  subtitle?: string
}>(), {
  title: 'Date & time',
  subtitle: 'How dates and times are written. Saved in this browser for this app only: set it once in each app.',
})

const { time, date } = useDateTimeFormat()
const now = useNowTick()

const timeOptions: readonly SegmentedPickerOption<TimeFormat>[] = [
  { value: 'auto', label: 'Auto' },
  { value: '24h', label: '24h' },
  { value: '12h', label: '12h' },
]
// Each date format is named by today written in it.
const dateOptions = computed<readonly SegmentedPickerOption<DateFormat>[]>(() => [
  { value: 'auto', label: 'Auto' },
  ...(['named', 'dotted', 'iso'] as const).map(value => ({
    value,
    label: formatDate(now.value, { preference: { date: value } }),
  })),
])
const example = computed(() => formatDateTime(now.value))
</script>

<template>
  <SettingsSection :title="title" :subtitle="subtitle" padded>
    <FormStack>
      <FormField label="Time" hint="Auto follows the browser's language" group>
        <SegmentedPicker v-model="time" :options="timeOptions" aria-label="Time format" fit="content" />
      </FormField>
      <FormField label="Date" group>
        <SegmentedPicker v-model="date" :options="dateOptions" aria-label="Date format" fit="content" />
      </FormField>
      <p class="ak-datetime-format-example" aria-live="polite">
        <span class="ak-datetime-format-example__label">Now</span>
        <span class="ak-datetime-format-example__value">{{ example }}</span>
      </p>
    </FormStack>
  </SettingsSection>
</template>

<style scoped>
.ak-datetime-format-example {
  display: flex;
  flex-wrap: wrap;
  align-items: baseline;
  gap: 4px 10px;
  margin: 0;
  color: var(--color-text-muted, #a0a0a8);
  font-size: var(--inator-font-body, 13px);
  line-height: 1.5;
}

.ak-datetime-format-example__label {
  font-weight: 600;
}

.ak-datetime-format-example__value {
  color: var(--color-text-strong, #e2e3e5);
  font-variant-numeric: tabular-nums;
}
</style>
