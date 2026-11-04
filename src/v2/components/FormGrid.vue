<template>
  <div class="ik-form-grid" :style="{ '--ik-form-grid-columns': String(columns) }">
    <slot />
  </div>
</template>

<script setup lang="ts">
// Fields side by side in equal columns (two by default), 12px apart; one
// column on a narrow phone (480px and under), where two would cut their
// values short. A field that must span the row: `style="grid-column: 1 / -1"`.
withDefaults(defineProps<{
  columns?: number
}>(), {
  columns: 2,
})
</script>

<style>
.ik-form-grid {
  display: grid;
  grid-template-columns: repeat(var(--ik-form-grid-columns, 2), minmax(0, 1fr));
  gap: 12px;
  min-width: 0;
}

@media (max-width: 480px) {
  .ik-form-grid {
    grid-template-columns: minmax(0, 1fr);
  }
}
</style>
