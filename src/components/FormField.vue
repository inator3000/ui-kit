<template>
  <fieldset
    v-if="group"
    class="inator-form-field inator-form-field--group"
    :class="{ 'inator-form-field--surface': surface }"
  >
    <legend class="inator-form-field__label">
      {{ label }}
      <span v-if="optional" class="inator-form-field__meta">optional</span>
      <span v-if="hint" class="inator-form-field__meta">— {{ hint }}</span>
    </legend>
    <slot />
    <span v-if="error" class="inator-form-field__error">{{ error }}</span>
  </fieldset>

  <label
    v-else
    class="inator-form-field"
    :class="{ 'inator-form-field--surface': surface }"
  >
    <span class="inator-form-field__label">
      {{ label }}
      <span v-if="optional" class="inator-form-field__meta">optional</span>
      <span v-if="hint" class="inator-form-field__meta">— {{ hint }}</span>
    </span>
    <slot />
    <span v-if="error" class="inator-form-field__error">{{ error }}</span>
  </label>
</template>

<script setup lang="ts">
defineProps<{
  label: string
  group?: boolean
  optional?: boolean
  hint?: string
  error?: string
  surface?: boolean
}>()
</script>

<style scoped>
.inator-form-field {
  /* Caption to control, and control to error, in every field. */
  --inator-form-field-label-gap: 6px;
  display: flex;
  min-width: 0;
  flex-direction: column;
  gap: var(--inator-form-field-label-gap);
}

/* A group often holds several controls (a picker, a search, its results,
   Done): they sit 10px apart, closer than two fields in a FormStack. */
.inator-form-field--group {
  --inator-form-field-group-gap: 10px;
  margin: 0;
  padding: 0;
  border: 0;
  gap: var(--inator-form-field-group-gap);
}

/* A <legend> is not a flex item, so the fieldset's gap never reaches it:
   its padding gives the caption the same gap as a plain field's label. */
.inator-form-field--group > .inator-form-field__label {
  padding-bottom: var(--inator-form-field-label-gap);
}

.inator-form-field--group > .inator-form-field__error {
  margin-top: calc(var(--inator-form-field-label-gap) - var(--inator-form-field-group-gap));
}

.inator-form-field__label {
  display: block;
  width: 100%;
  margin: 0;
  padding: 0;
  color: var(--color-text);
  font-size: var(--inator-font-caption);
  font-weight: 650;
  letter-spacing: -.1px;
}

/* On a line of 1, as v2's Field: a smaller hint on the caption's own line
   stood out of it by a fraction at a fractional pixel ratio and grew the
   field. */
.inator-form-field__meta {
  margin-left: 6px;
  color: var(--color-text-muted);
  font-size: var(--inator-font-label);
  font-weight: 400;
  line-height: 1;
}

.inator-form-field__error {
  color: var(--color-error, #ff6b81);
  font-size: var(--inator-font-label);
}

.inator-form-field--surface {
  --inator-form-control-background: rgba(255,255,255,.05);
  --inator-form-control-disabled-background: rgba(255,255,255,.015);
  --inator-form-control-boundary: rgba(255,255,255,.065);
  --inator-form-control-placeholder: rgba(255,255,255,.5);
}

.inator-form-field--surface :deep(.n-input) {
  border-radius: 9px;
  background: var(--inator-form-control-background);
}

.inator-form-field--surface :deep(.n-base-selection) {
  border-radius: 9px;
}

.inator-form-field--surface :deep(.n-base-selection-label),
.inator-form-field--surface :deep(.n-base-selection-tags) {
  background-color: var(--inator-form-control-background);
}

.inator-form-field--surface :deep(.n-input:not(.n-input--disabled)),
.inator-form-field--surface :deep(.n-base-selection:not(.n-base-selection--disabled) .n-base-selection-label),
.inator-form-field--surface :deep(.n-base-selection:not(.n-base-selection--disabled) .n-base-selection-tags) {
  box-shadow: inset 0 0 0 1px var(--inator-form-control-boundary);
}

.inator-form-field--surface :deep(.n-input:not(.n-input--disabled) .n-input__placeholder),
.inator-form-field--surface :deep(.n-base-selection:not(.n-base-selection--disabled) .n-base-selection-placeholder),
.inator-form-field--surface :deep(.n-base-selection:not(.n-base-selection--disabled) .n-base-suffix__arrow) {
  color: var(--inator-form-control-placeholder);
}

.inator-form-field--surface :deep(.n-input.n-input--disabled),
.inator-form-field--surface :deep(.n-base-selection.n-base-selection--disabled .n-base-selection-label),
.inator-form-field--surface :deep(.n-base-selection.n-base-selection--disabled .n-base-selection-tags) {
  background-color: var(--inator-form-control-disabled-background);
}
</style>
