<template>
  <p v-if="!interactive" class="ik-card__empty ik-card__empty--plain">
    <span class="ik-card__empty-text"><slot /></span>
  </p>
  <button v-else type="button" class="ik-card__empty" :disabled="disabled" @click="emit('click', $event)">
    <span class="ik-card__empty-plus" aria-hidden="true">
      <svg viewBox="0 0 16 16" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round">
        <path d="M8 3v10M3 8h10" />
      </svg>
    </span>
    <span class="ik-card__empty-text"><slot /></span>
  </button>
</template>

<script setup lang="ts">
// A card with nothing in it yet says what goes there, in one quiet row that
// adds it: the plus in the brand colour, the words muted, the whole row the
// button. The same row in every card, so an empty Notes, Documents or
// Maintenance card reads the same (there had been five different ones).
// With `interactive` false the row only says so ("Nothing ends in the next
// 60 days."): the same words on the same line, no plus, no button, nothing
// for Tab to stop on.
withDefaults(defineProps<{
  disabled?: boolean
  /** A row that adds (the default), or with `false` one that only says what is not there. */
  interactive?: boolean
}>(), { disabled: false, interactive: true })
const emit = defineEmits<{ click: [event: MouseEvent] }>()
</script>

<style>
.ik-card__empty {
  appearance: none;
  display: flex;
  align-items: center;
  gap: 8px;
  width: 100%;
  min-height: 32px;
  margin: 0;
  padding: calc(var(--ik-card-step) / 2) var(--ik-card-inset);
  border: 0;
  background: transparent;
  color: var(--color-text-muted);
  font: inherit;
  font-size: 13.5px;
  line-height: 1.4;
  text-align: left;
  cursor: pointer;
}

/* The card's first and last parts, as with rows: a <dialog> beside them is
   no part. */
.ik-card__empty:first-child,
:where(.ik-card) > .ik-card__empty:not(:is(.ik-card__header, .ik-card__content, .ik-card__rows, .ik-card__empty) ~ .ik-card__empty) {
  padding-top: var(--ik-card-step);
}

.ik-card__empty:last-child,
:where(.ik-card) > .ik-card__empty:not(:has(~ :is(.ik-card__header, .ik-card__content, .ik-card__rows, .ik-card__empty))) {
  padding-bottom: var(--ik-card-step);
}

/* The add row brightens under the pointer; the plain row, which does nothing, does not. */
.ik-card__empty:hover:not(:disabled, .ik-card__empty--plain) {
  color: var(--color-text);
}

.ik-card__empty:focus-visible {
  outline: 2px solid color-mix(in srgb, var(--color-brand, var(--color-text-muted)) 45%, transparent);
  outline-offset: -2px;
}

.ik-card__empty:disabled {
  cursor: default;
  opacity: .6;
}

.ik-card__empty--plain {
  cursor: default;
}

.ik-card__empty-plus {
  display: inline-flex;
  flex: none;
  width: 15px;
  height: 15px;
  color: var(--color-brand);
}

.ik-card__empty-plus svg {
  width: 100%;
  height: 100%;
}
</style>
