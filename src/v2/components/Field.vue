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
  <label v-else class="ik-field" :class="{ 'ik-field--invalid': error, 'ik-field--floating': floating }">
    <span :id="floating ? undefined : captionId" class="ik-field__label">
      <span
        v-if="counter && !floating"
        :id="counter.id"
        class="ik-field__counter ik-limit-counter"
        :class="{ 'ik-limit-counter--limit': counter.atLimit, 'ik-limit-counter--notice': counter.notice, 'ik-limit-counter--pulse': counter.pulse === 'motion', 'ik-limit-counter--flash': counter.pulse === 'still' }"
        :data-state="counter.atLimit ? 'limit' : 'near'"
        aria-hidden="true"
      >{{ counter.text }}<span class="ik-limit-counter__spoken">{{ counter.spoken }}</span></span>
      <template v-if="floating">
        <span :id="captionId" class="ik-field__spoken">{{ spokenCaption }}</span>
        <span aria-hidden="true">{{ label }}<span v-if="optional" class="ik-field__meta">optional</span><span v-if="hint" class="ik-field__meta">— {{ hint }}</span></span>
      </template>
      <template v-else>
        {{ label }}
        <span v-if="optional" class="ik-field__meta">optional</span>
        <span v-if="hint" class="ik-field__meta">— {{ hint }}</span>
      </template>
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
//
// `floating` is the second shape, for a `TextInput` (the auth forms): the
// caption inside a 46px box as its placeholder, 14px in and 15px down at
// 14px, moving up to the box's top edge (7px down, 11px monospace
// capitals, the brand colour while focused) while the input has the focus
// or a value, its own `placeholder` shown only then; the text 19px down,
// 13px in; the error 5px under the box at 13px after a dot. The caption
// still names the input, in its own letters: the capitals are drawn by
// CSS, which Chromium would read into the name ("PASSWORD"), so the
// drawn caption is hidden from it and a copy out of sight, alone, names
// the input (a test's `getByLabel('Password', { exact: true })` finds it).
// The error describes it. Not with `group`, nor around another control or
// a `prefix`.
import { computed, provide, ref, useId } from 'vue'
import { FIELD, type FieldCounter } from './field'

const props = defineProps<{
  label: string
  /** Several controls under one caption: a fieldset. */
  group?: boolean
  optional?: boolean
  /** After the name: what the field expects. */
  hint?: string
  /** Under the control, in the error colour. */
  error?: string
  /** The caption inside the box, floating up on focus or with a value. */
  floating?: boolean
}>()

const spokenCaption = computed(() => [props.label, props.optional && 'optional', props.hint && `— ${props.hint}`].filter(Boolean).join(' '))
const captionId = useId()
const errorId = `${captionId}-error`
// A TextInput's length counter, on the caption's line (floated to its end:
// the line is the caption's, so the field is the same height with it or
// without; aria-hidden in the caption, so it is not part of the input's
// name, which the input's description gives instead).
const counter = ref<FieldCounter | null>(null)
provide(FIELD, props.group ? null : {
  captionId,
  errorId: computed(() => (props.error ? errorId : undefined)),
  floating: computed(() => props.floating),
  counter,
})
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

/* "optional" or a hint after the name, on a line of 1: with the caption's
   1.4 its smaller line stood out of the caption's by a fraction where
   Chromium rounds font metrics to device pixels (125%, 187.5%), so the field
   grew by it and what came after moved when the word came or went. */
.ik-field__meta {
  margin-left: 6px;
  color: var(--color-text-muted);
  font-size: 11px;
  font-weight: 400;
  line-height: 1;
}

.ik-field__counter {
  float: right;
  margin-left: 12px;
  font-size: 11px;
  font-weight: 400;
  letter-spacing: 0;
}

.ik-field__error {
  color: var(--color-danger, var(--color-error, #ff6b81));
  font-size: 11px;
  line-height: 1.4;
}

/* The floating shape: the caption and the control share the first row of a
   grid, the caption over the control's text; the error is the second row.
   The control's own height and padding: control.css. */
.ik-field--floating {
  display: grid;
  grid-template-columns: minmax(0, 1fr);
  gap: 0;
}

.ik-field--floating > .ik-field__label,
.ik-field--floating > .ik-control {
  grid-area: 1 / 1;
}

.ik-field--floating > .ik-field__label {
  z-index: 1;
  align-self: start;
  box-sizing: border-box;
  width: auto;
  max-width: calc(100% - 28px);
  margin: 15px 0 0 14px;
  overflow: hidden;
  color: var(--color-text-muted);
  font-size: 14px;
  font-weight: 400;
  letter-spacing: normal;
  line-height: 18px;
  text-overflow: ellipsis;
  white-space: nowrap;
  pointer-events: none;
  transition: margin-top .15s, font-size .15s, letter-spacing .15s, color .15s;
}

/* The caption's words as written, for the input's name; out of sight. */
.ik-field__spoken {
  position: absolute;
  width: 1px;
  height: 1px;
  margin: -1px;
  overflow: hidden;
  clip-path: inset(50%);
  text-transform: none;
  white-space: nowrap;
}

/* Clear of the eye or the × at the box's right end. */
.ik-field--floating:has(.ik-control__button) > .ik-field__label {
  max-width: calc(100% - 50px);
}

.ik-field--floating:focus-within > .ik-field__label,
.ik-field--floating:has(.ik-control__input:is(:not(:placeholder-shown), :autofill, :-webkit-autofill)) > .ik-field__label {
  margin-top: 7px;
  font-family: var(--ik-font-mono, 'JetBrains Mono', ui-monospace, monospace);
  font-size: 11px;
  font-weight: 600;
  line-height: 12px;
  letter-spacing: 1.2px;
  text-transform: uppercase;
}

.ik-field--floating:focus-within > .ik-field__label {
  color: var(--color-brand, var(--color-text-muted));
}

/* Still under reduced motion: the caption jumps to its place, only its
   colour fades. */
@media (prefers-reduced-motion: reduce) {
  .ik-field--floating > .ik-field__label {
    transition: color .15s;
  }
}

.ik-field--floating.ik-field--invalid > .ik-field__label {
  color: var(--color-danger, var(--color-error, #ff6b81));
}

.ik-field--floating > .ik-field__error {
  display: flex;
  grid-row: 2;
  align-items: center;
  gap: 5px;
  margin-top: 5px;
  font-size: 13px;
}

.ik-field--floating > .ik-field__error::before {
  content: '';
  flex: none;
  width: 5px;
  height: 5px;
  border-radius: 50%;
  background: currentColor;
}
</style>
