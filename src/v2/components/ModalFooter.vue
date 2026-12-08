<template>
  <div class="ik-modal-footer" :class="{ 'ik-modal-footer--split': Boolean(slots.meta) }">
    <div v-if="slots.meta" class="ik-modal-footer__meta"><slot name="meta" /></div>
    <div class="ik-modal-footer__actions"><slot /></div>
  </div>
</template>

<script setup lang="ts">
// A modal's actions, right-aligned: Cancel, then what the dialog is for
// (`Button variant="primary"`). Each is 36px tall here; on a phone sheet
// 44px, sharing a row while they fit and stacking, the primary on top
// nearest the thumb, when they do not. A `meta` slot (a count, a status
// such as "creating…") sits at the left edge; pass it only while it has
// something to say (`<template v-if="busy" #meta>`): without it nothing is
// drawn there and the actions keep their place. A `Button` there (another
// way out, such as "Import from a file") is one of the actions: their type
// and height at the left edge, a row of its own over them on a phone. A
// `KeyboardHint` alone in it is not drawn on a touch screen, and then
// neither is the meta: the actions keep their place, as with no meta.
import { useSlots } from 'vue'

const slots = useSlots()
</script>

<style>
.ik-modal-footer {
  display: flex;
  align-items: center;
  justify-content: flex-end;
  gap: 12px;
  min-width: 0;
}

.ik-modal-footer--split {
  justify-content: space-between;
}

.ik-modal-footer__meta {
  min-width: 0;
  color: var(--color-text-muted);
  font-family: var(--ik-font-mono, ui-monospace, monospace);
  font-size: 10.5px;
}

.ik-modal-footer__actions {
  display: flex;
  align-items: center;
  justify-content: flex-end;
  gap: 8px;
  min-width: 0;
}

/* A button in the meta slot is an action, not a count: the dialog's type. */
.ik-modal-footer__meta:has(> .ik-button) {
  color: inherit;
  font-family: inherit;
  font-size: inherit;
}

.ik-modal-footer__actions > .ik-button,
.ik-modal-footer__meta > .ik-button {
  --ik-button-height: 36px;
  --ik-button-padding: 13px;
  --ik-button-radius: 8px;
}

/* On a sheet the actions share a row while their labels fit (Cancel left,
   the primary right, as on the card) and stack when they do not, the last
   in the DOM (the primary) on top, nearest the thumb: wrap-reverse. */
.ik-modal--sheet .ik-modal-footer {
  flex-direction: column;
  align-items: stretch;
  gap: 8px;
}

.ik-modal--sheet .ik-modal-footer__meta {
  text-align: center;
}

.ik-modal--sheet .ik-modal-footer__actions {
  flex-wrap: wrap-reverse;
}

.ik-modal--sheet .ik-modal-footer__actions > * {
  flex: 1 1 max-content;
  min-width: 0;
}

.ik-modal--sheet .ik-modal-footer__actions > .ik-button,
.ik-modal--sheet .ik-modal-footer__meta > .ik-button {
  --ik-button-height: 44px;
}

/* Stacked over the actions, a meta button spans the row as they do. */
.ik-modal--sheet .ik-modal-footer__meta > .ik-button {
  width: 100%;
}

/* A touch screen draws no KeyboardHint; a meta holding only one is not
   there either (no empty row on a sheet, the actions stay at the right). */
@media (hover: none) and (pointer: coarse) {
  .ik-modal-footer__meta:has(> .ik-keyboard-hint:only-child) {
    display: none;
  }

  .ik-modal-footer--split:has(> .ik-modal-footer__meta > .ik-keyboard-hint:only-child) {
    justify-content: flex-end;
  }
}

@media (max-width: 520px) {
  .ik-modal:not(.ik-modal--sheet) .ik-modal-footer {
    flex-direction: column;
    align-items: stretch;
  }

  .ik-modal:not(.ik-modal--sheet) .ik-modal-footer__actions > * {
    flex: 1 1 auto;
  }

  .ik-modal:not(.ik-modal--sheet) .ik-modal-footer__meta > .ik-button {
    width: 100%;
  }
}
</style>
