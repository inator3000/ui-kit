<template>
  <div class="ik-metric-grid" :style="{ '--ik-metric-grid-track': track }">
    <slot />
  </div>
</template>

<script setup lang="ts">
// A row of `MetricCard`s, as many across as fit: a CSS grid whose columns
// are at least `min` wide (150px) and share the rest, one card step (16px,
// the page's own gap) between them, so a grid of metrics stands in a
// `PageShell` as one of its rows and its cards are as far apart as the
// rows are. Four cards on a desktop pane are four columns; on a phone
// (390px, a 12px gutter) two cards fit side by side and a third wraps,
// which is the root's `mobileColumns: 2`; a phone too narrow for two shows
// one. `columns` caps the count (familyinator's six totals in two rows of
// three, a modal's two by two), by giving each column a floor of its share
// of the width; fewer cards than columns stretch to fill the row. A card
// that wants a line to itself on a phone (a long figure) asks for a wider
// `min`. Not ported: `mobileColumns` (the width decides).
import { computed } from 'vue'

const props = withDefaults(defineProps<{
  /** The least a column is, in px; a phone shows two of them when two fit. */
  min?: number
  /** The most columns on a row; without it, as many as fit. */
  columns?: number
}>(), {
  min: 150,
  columns: undefined,
})

defineSlots<{
  /** The `MetricCard`s. */
  default?(): unknown
}>()

// With a cap, a column is at least its share of the row less the gaps (a
// pixel under, so the cap's count always fits in the layout's rounding) and
// never under `min`; one more column than the cap cannot fit.
const track = computed(() => {
  const min = `${Math.max(0, props.min)}px`
  const n = props.columns
  if (n === undefined || !Number.isFinite(n) || n < 1) return min
  const columns = Math.floor(n)
  if (columns === 1) return '100%'
  return `max(${min}, calc((100% - ${columns - 1} * var(--ik-card-step)) / ${columns} - 1px))`
})
</script>

<style>
.ik-metric-grid {
  display: grid;
  grid-template-columns: repeat(auto-fit, minmax(var(--ik-metric-grid-track, 150px), 1fr));
  gap: var(--ik-card-step);
  min-width: 0;
}
</style>
