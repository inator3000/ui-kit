<script setup lang="ts" generic="T extends StoredChoiceValue">
import { computed } from 'vue'
import { useNowTick } from '../composables/useNowTick'
import type { RangePickerSource } from '../composables/useRangePicker'
import type { StoredChoiceValue } from '../runtime/storedChoice'
import PageHeader from './PageHeader.vue'
import RangePicker from './RangePicker.vue'
import {
  dashboardDateLabel,
  dashboardGreeting,
} from './dashboardHeader'

const props = withDefaults(defineProps<{
  username?: string | null
  locale?: string
  /**
   * The dashboard's range (a reporting period, a timeline), from
   * `useRangePicker`. With two or more options the header shows it: segments
   * in the actions on wide screens, a chip on the greeting's line on phones.
   */
  range?: RangePickerSource<T>
  /** Names the range control and titles its phone sheet. */
  rangeLabel?: string
}>(), {
  username: '',
  locale: 'en-US',
  range: undefined,
  rangeLabel: 'Range',
})

const now = useNowTick()
const displayName = computed(() => props.username?.trim() ?? '')
const greeting = computed(() => dashboardGreeting(now.value))
const dateLabel = computed(() => dashboardDateLabel(now.value, props.locale))
const hasRange = computed(() => (props.range?.options.length ?? 0) >= 2)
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
      <RangePicker
        v-if="hasRange && range"
        class="inator-dashboard-header__range"
        :range="range"
        :aria-label="rangeLabel"
        mode="segmented"
        size="small"
      />
      <slot name="actions" />
    </template>
    <template v-if="hasRange || $slots['mobile-actions']" #mobile-actions>
      <div class="inator-dashboard-header__mobile-actions">
        <RangePicker
          v-if="hasRange && range"
          :range="range"
          :aria-label="rangeLabel"
          mode="chip"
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
