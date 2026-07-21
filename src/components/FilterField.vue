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
  --inator-filter-control-background: rgba(255,255,255,.05);
  --inator-filter-control-disabled-background: rgba(255,255,255,.015);
  --inator-filter-control-boundary: rgba(255,255,255,.065);
  --inator-filter-control-placeholder: rgba(255,255,255,.5);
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

.inator-filter-field .n-input {
  border-radius: 9px;
  background: var(--inator-filter-control-background);
}

.inator-filter-field .n-base-selection {
  border-radius: 9px;
}

.inator-filter-field .n-base-selection-label,
.inator-filter-field .n-base-selection-tags {
  background-color: var(--inator-filter-control-background);
}

.inator-filter-field .n-input:not(.n-input--disabled),
.inator-filter-field .n-base-selection:not(.n-base-selection--disabled) .n-base-selection-label,
.inator-filter-field .n-base-selection:not(.n-base-selection--disabled) .n-base-selection-tags {
  box-shadow: inset 0 0 0 1px var(--inator-filter-control-boundary);
}

.inator-filter-field .n-input:not(.n-input--disabled) .n-input__placeholder,
.inator-filter-field .n-base-selection:not(.n-base-selection--disabled) .n-base-selection-placeholder,
.inator-filter-field .n-base-selection:not(.n-base-selection--disabled) .n-base-suffix__arrow {
  color: var(--inator-filter-control-placeholder);
}

.inator-filter-field .n-input.n-input--disabled,
.inator-filter-field .n-base-selection.n-base-selection--disabled .n-base-selection-label,
.inator-filter-field .n-base-selection.n-base-selection--disabled .n-base-selection-tags {
  background-color: var(--inator-filter-control-disabled-background);
}
</style>
