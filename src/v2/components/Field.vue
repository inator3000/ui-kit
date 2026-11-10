<template>
  <fieldset v-if="group" class="ik-field ik-field--group" :class="{ 'ik-field--invalid': error }" :aria-invalid="error ? 'true' : undefined">
    <legend class="ik-field__label">
      {{ label }}
      <span v-if="optional" class="ik-field__meta">optional</span>
      <span v-if="hint" class="ik-field__meta">— {{ hint }}</span>
    </legend>
    <slot />
    <span v-if="error" class="ik-field__error" role="alert">{{ error }}</span>
  </fieldset>
  <label v-else class="ik-field" :class="{ 'ik-field--invalid': error }">
    <span :id="captionId" class="ik-field__label">
      {{ label }}
      <span v-if="optional" class="ik-field__meta">optional</span>
      <span v-if="hint" class="ik-field__meta">— {{ hint }}</span>
    </span>
    <slot />
    <span v-if="error" :id="errorId" class="ik-field__error" role="alert">{{ error }}</span>
  </label>
</template>

<script setup lang="ts">
// A form field: its caption over the control, 6px apart, and its error
// under it. A `<label>`, so a click on the caption focuses the control it
// holds; `group` makes it a `<fieldset>` for several controls (a picker and
// its search, radio buttons), its caption the legend. The caption says
// "optional" or a hint after the name, quieter. With an `error` the field is
// `.ik-field--invalid`, which colours a v2 control's boundary. Attributes
// (`data-focus`) land on the field's element. A `TextInput` inside is
// named by the caption alone, not by everything else the label holds, and
// described by the error while there is one (`FIELD`).
import { computed, provide, useId } from 'vue'
import { FIELD } from './field'

const props = defineProps<{
  label: string
  /** Several controls under one caption: a fieldset. */
  group?: boolean
  optional?: boolean
  /** After the name: what the field expects. */
  hint?: string
  /** Under the control, in the error colour. */
  error?: string
}>()

const captionId = useId()
const errorId = `${captionId}-error`
provide(FIELD, props.group ? null : { captionId, errorId: computed(() => (props.error ? errorId : undefined)) })
</script>

<style>
.ik-field {
  --ik-field-gap: 6px;
  display: flex;
  flex-direction: column;
  gap: var(--ik-field-gap);
  min-width: 0;
}

/* A group's controls (a picker, a search, its results) sit 10px apart,
   closer than two fields in a FormStack. */
.ik-field--group {
  --ik-field-group-gap: 10px;
  gap: var(--ik-field-group-gap);
  margin: 0;
  padding: 0;
  border: 0;
  min-inline-size: 0;
}

/* A legend is not a flex item, so the gap never reaches it: its padding
   gives the caption the same gap as a plain field's. */
.ik-field--group > .ik-field__label {
  padding-bottom: var(--ik-field-gap);
}

.ik-field--group > .ik-field__error {
  margin-top: calc(var(--ik-field-gap) - var(--ik-field-group-gap));
}

.ik-field__label {
  display: block;
  width: 100%;
  margin: 0;
  padding: 0;
  color: var(--color-text);
  font-size: 12px;
  font-weight: 650;
  letter-spacing: -.1px;
  line-height: 1.4;
}

.ik-field__meta {
  margin-left: 6px;
  color: var(--color-text-muted);
  font-size: 11px;
  font-weight: 400;
}

.ik-field__error {
  color: var(--color-danger, var(--color-error, #ff6b81));
  font-size: 11px;
  line-height: 1.4;
}
</style>
