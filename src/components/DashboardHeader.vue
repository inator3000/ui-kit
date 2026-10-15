<script setup lang="ts" generic="T extends SegmentedPickerValue">
import { computed } from 'vue'
import { useNowTick } from '../composables/useNowTick'
import PageHeader from './PageHeader.vue'
import SegmentedPicker from './SegmentedPicker.vue'
import SelectChip from './SelectChip.vue'
import {
  dashboardDateLabel,
  dashboardGreeting,
} from './dashboardHeader'
import type { SegmentedPickerValue } from './segmentedPicker'
import type { SelectChipOption } from './selectChip'

const props = withDefaults(defineProps<{
  username?: string | null
  locale?: string
  /**
   * The dashboard's range (`v-model:range`), e.g. a reporting period: one of
   * the options' values (they, not the range, decide the type).
   */
  range?: NoInfer<T>
  /**
   * With two or more, the header shows the range: a segmented picker in the
   * actions on wide screens, a chip on the greeting's line on phones.
   */
  rangeOptions?: readonly SelectChipOption<T>[]
  /** Names the range control and titles its phone sheet. */
  rangeLabel?: string
}>(), {
  username: '',
  locale: 'en-US',
  range: undefined,
  rangeOptions: () => [],
  rangeLabel: 'Range',
})

const emit = defineEmits<{
  (event: 'update:range', value: T): void
}>()

const now = useNowTick()
const displayName = computed(() => props.username?.trim() ?? '')
const greeting = computed(() => dashboardGreeting(now.value))
const dateLabel = computed(() => dashboardDateLabel(now.value, props.locale))
const hasRange = computed(() => props.rangeOptions.length >= 2)
const pickerOptions = computed(() => props.rangeOptions.map(({ value, label, disabled }) => ({ value, label, disabled })))

// The segmented picker emits a click on its checked segment too; the range
// changes on neither width when the current option is picked again.
function updateRange(value: T) {
  if (value === props.range) return
  emit('update:range', value)
}
</script>

<template>
  <PageHeader collapse-actions-on-mobile>
    <template #title>
      {{ greeting }}<template v-if="displayName">, <span class="inator-dashboard-header__username" :title="displayName">{{ displayName }}</span></template>
    </template>
    <template #subtitle>
      <span class="inator-dashboard-header__date">{{ dateLabel }}</span>
    </template>
    <template v-if="$slots.meta" #meta>
      <slot name="meta" />
    </template>
    <template v-if="hasRange || $slots.actions" #actions>
      <SegmentedPicker
        v-if="hasRange"
        class="inator-dashboard-header__range"
        :model-value="range as T"
        :options="pickerOptions"
        :aria-label="rangeLabel"
        size="small"
        @update:model-value="updateRange"
      />
      <slot name="actions" />
    </template>
    <template v-if="hasRange || $slots['mobile-actions']" #mobile-actions>
      <div class="inator-dashboard-header__mobile-actions">
        <SelectChip
          v-if="hasRange"
          :model-value="range as T"
          :options="rangeOptions"
          :aria-label="rangeLabel"
          @update:model-value="updateRange"
        />
        <slot name="mobile-actions" />
      </div>
    </template>
  </PageHeader>
</template>

<style scoped>
/* The login stays on one line: a long one ends in "…" (the full one is its
   title) instead of taking more lines of the header than the page has. */
.inator-dashboard-header__username {
  display: inline-block;
  max-width: 100%;
  overflow: hidden;
  color: var(--color-brand, var(--inator-color-text-muted));
  text-overflow: ellipsis;
  white-space: nowrap;
  vertical-align: top;
}

.inator-dashboard-header__date {
  color: var(--color-text-muted, #a0a0a8);
  font-family: 'JetBrains Mono', ui-monospace, Menlo, monospace;
  font-variant-numeric: tabular-nums;
}

/* As wide as its labels (an application may set a minimum), not the actions' width. */
.inator-segmented-picker.inator-dashboard-header__range {
  width: auto;
  min-width: var(--inator-dashboard-range-min-width, 0);
}

.inator-dashboard-header__mobile-actions {
  display: flex;
  align-items: center;
  gap: 8px;
}
</style>
