<template>
  <fieldset v-if="group" class="ik-filter-field ik-filter-field--group">
    <legend class="ik-filter-field__label">{{ label }}</legend>
    <slot />
  </fieldset>
  <label v-else class="ik-filter-field">
    <span class="ik-filter-field__label">{{ label }}</span>
    <slot />
  </label>
</template>

<script setup lang="ts">
// A filter's caption over its control, in a filter panel or a toolbar: the
// kit's monospace at 10px, bold, spaced capitals, muted (a `MetricCard`'s
// label; the form `Field`'s caption is sentence case at 12px), 6px above
// the control. A `<label>`, so a click on the caption focuses the one
// control it holds (a `Select`, a `ComboBox`, a `DateInput`) and names it;
// `group` makes it a `<fieldset>` with the caption as its legend, for
// controls a label must not wrap (a `SegmentedPicker`'s buttons, two
// dates). Attributes (`class`, `data-*`) land on the field's element.
defineProps<{
  label: string
  /** Several controls, or buttons, under one caption: a fieldset. */
  group?: boolean
}>()

defineSlots<{
  /** The control. */
  default(): unknown
}>()
</script>

<style>
.ik-filter-field {
  display: flex;
  flex-direction: column;
  gap: 6px;
  min-width: 0;
}

.ik-filter-field--group {
  margin: 0;
  padding: 0;
  border: 0;
  min-inline-size: 0;
}

/* A legend is not a flex item, so the gap never reaches it: its padding
   gives the caption the same 6px as a plain field's. */
.ik-filter-field--group > .ik-filter-field__label {
  padding-bottom: 6px;
}

.ik-filter-field__label {
  display: block;
  width: 100%;
  margin: 0;
  padding: 0;
  color: var(--color-text-muted);
  font-family: var(--ik-font-mono, 'JetBrains Mono', ui-monospace, Menlo, monospace);
  font-size: 10px;
  font-weight: 700;
  letter-spacing: .07em;
  line-height: 1.2;
  text-transform: uppercase;
}

.ik-filter-field > :not(.ik-filter-field__label) {
  min-width: 0;
}
</style>
