<template>
  <button
    type="button"
    class="ik-action"
    :aria-label="label"
    :title="label"
    :disabled="disabled"
    @click="emit('click', $event)"
  >
    <span class="ik-action__icon" aria-hidden="true"><slot /></span>
  </button>
</template>

<script setup lang="ts">
// A card's or a row's action as one icon: a 28px button with no chrome at
// rest around a 17px glyph (the default slot). `label` is its name for a
// screen reader and its tooltip with a mouse (the browser's own, which a
// tap does not leave standing). Beside a title in a `CardHeader` the glyph,
// not the button, sits on the card's inset.
defineProps<{
  label: string
  disabled?: boolean
}>()
const emit = defineEmits<{ click: [event: MouseEvent] }>()
</script>

<style>
.ik-action {
  --ik-action-size: 28px;
  --ik-action-glyph: 17px;
  appearance: none;
  display: inline-flex;
  flex: none;
  align-items: center;
  justify-content: center;
  width: var(--ik-action-size);
  height: var(--ik-action-size);
  padding: 0;
  border: 0;
  border-radius: 7px;
  background: transparent;
  color: var(--color-text-strong);
  cursor: pointer;
  transition: background-color .15s, opacity .15s;
}

.ik-action:disabled {
  cursor: not-allowed;
  opacity: .48;
}

@media (hover: hover) and (pointer: fine) {
  .ik-action:hover:not(:disabled) {
    background: rgba(255, 255, 255, .055);
  }
}

.ik-action:active:not(:disabled) {
  background: rgba(255, 255, 255, .09);
}

.ik-action:focus-visible {
  outline: 2px solid color-mix(in srgb, var(--color-brand, var(--color-text-muted)) 40%, transparent);
  outline-offset: 2px;
}

.ik-action__icon {
  display: inline-flex;
  width: var(--ik-action-glyph);
  height: var(--ik-action-glyph);
}

.ik-action__icon svg {
  width: 100%;
  height: 100%;
}
</style>
