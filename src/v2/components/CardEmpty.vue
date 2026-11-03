<template>
  <button type="button" class="ik-card__empty" :disabled="disabled" @click="emit('click', $event)">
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
defineProps<{ disabled?: boolean }>()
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
  padding: 10px var(--ik-card-inset);
  border: 0;
  background: transparent;
  color: var(--color-text-muted);
  font: inherit;
  font-size: 13.5px;
  line-height: 1.4;
  text-align: left;
  cursor: pointer;
}

.ik-card__empty:first-child {
  padding-top: var(--ik-card-step);
}

.ik-card__empty:last-child {
  padding-bottom: var(--ik-card-step);
}

.ik-card__empty:hover:not(:disabled) {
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
