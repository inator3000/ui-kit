<template>
  <div
    class="inator-metric-grid"
    :style="{
      '--inator-metric-grid-columns': columns,
      '--inator-metric-grid-mobile-columns': mobileColumns,
    }"
  >
    <slot />
  </div>
</template>

<script setup lang="ts">
withDefaults(defineProps<{
  columns?: 1 | 2 | 3 | 4
  mobileColumns?: 1 | 2
}>(), {
  columns: 3,
  mobileColumns: 1,
})
</script>

<style>
.inator-metric-grid {
  display: grid;
  min-width: 0;
  grid-template-columns: repeat(var(--inator-metric-grid-columns), minmax(0, 1fr));
  gap: var(--inator-metric-grid-gap, var(--inator-page-section-gap, 14px));
}

@media (max-width: 767px) {
  .inator-metric-grid {
    grid-template-columns: repeat(var(--inator-metric-grid-mobile-columns), minmax(0, 1fr));
  }
}
</style>
