<template>
  <span class="ik-row__check" :class="{ 'ik-row__check--on': on }" aria-hidden="true">
    <svg v-if="on" viewBox="0 0 20 20"><circle cx="10" cy="10" r="9" fill="currentColor" /><path d="M6 10.5l2.5 2.5L14 7.5" fill="none" stroke="var(--color-brand-fg, #1a1207)" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" /></svg>
    <svg v-else viewBox="0 0 20 20"><circle cx="10" cy="10" r="8.5" fill="none" stroke="currentColor" stroke-width="1.4" /></svg>
  </span>
</template>

<script setup lang="ts">
// The mark at the end of a row to pick from: a dim ring, a filled brand
// circle with a check when the row is the one picked.
defineProps<{ on: boolean }>()
</script>

<style>
.ik-row__check {
  display: inline-flex;
  flex: none;
  width: 20px;
  height: 20px;
  color: var(--color-text-dim);
}

.ik-row__check--on {
  color: var(--color-brand, var(--color-text-strong));
}

.ik-row__check svg {
  width: 100%;
  height: 100%;
}
</style>
