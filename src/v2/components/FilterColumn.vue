<template>
  <div class="ik-filter-column">
    <slot />
  </div>
</template>

<script setup lang="ts">
// A column of `FilterField`s in a `FilterToolbar`'s panel, for a panel too
// long for one: put the fields in two `FilterColumn`s and on a desktop the
// popover is 640px wide (no more than the window less 16px) with the two
// side by side, top-aligned, each its fields 12px apart; the keyboard goes
// down the first column, then down the second (the order they are written
// in). In a window too short for it the panel scrolls inside, as a
// one-column one does. On a phone the sheet stays one column: the second
// column's fields follow the first's, 12px apart as any two. Exactly two
// columns, every field inside one of them: a field outside takes a grid
// cell of its own, and a third column goes under the first. A lone column
// (the other behind a `v-if`) is a one-column panel, 320px as any.
// Attributes (`class`, `id`) land on the column's element.
defineSlots<{
  /** The column's `FilterField`s. */
  default(): unknown
}>()
</script>

<style>
.ik-filter-column {
  display: grid;
  align-content: start;
  gap: 12px;
  min-width: 0;
}
</style>
