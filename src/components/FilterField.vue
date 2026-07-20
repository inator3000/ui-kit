<template>
  <div class="inator-filter-field" role="group" :aria-label="label">
    <div class="inator-filter-field__label">{{ label }}</div>
    <div
      class="inator-filter-field__control"
      :class="`inator-filter-field__control--columns-${columns}`"
    >
      <slot />
    </div>
  </div>
</template>

<script setup lang="ts">
withDefaults(defineProps<{
  label: string
  columns?: 1 | 2
}>(), {
  columns: 1,
})
</script>

<style>
.inator-filter-field {
  min-width: 0;
}

.inator-filter-field__label {
  display: block;
  margin-bottom: 6px;
  color: var(--color-text-muted);
  font-family: 'JetBrains Mono', monospace;
  font-size: var(--inator-font-label);
  font-weight: 650;
  letter-spacing: .07em;
  line-height: 1;
  text-transform: uppercase;
}

.inator-filter-field__control {
  display: grid;
  min-width: 0;
  gap: 8px;
}

.inator-filter-field__control--columns-2 {
  grid-template-columns: repeat(2, minmax(0, 1fr));
}

.inator-filter-field__control > * {
  min-width: 0;
}
</style>
