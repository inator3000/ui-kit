<template>
  <span class="ik-keyboard-hint"><slot /></span>
</template>

<script setup lang="ts">
// A hint for the keyboard only ("Esc close", "↵ save · Esc close"): keys
// as `<kbd>` caps, the words between them. It means nothing without a
// keyboard, so a screen that has no pointer that hovers, only a coarse one
// (a phone, a tablet), does not draw it; a mouse, a trackpad, or a stylus
// that hovers keeps it. Its place is a `ModalFooter`'s `#meta`, alone
// there, so the footer draws no meta either when it is not drawn (put any
// other words of the meta in an element of their own, e.g. a `<span>`;
// bare text beside it would be hidden with it):
//
//   <template #meta><KeyboardHint><kbd>Esc</kbd> close</KeyboardHint></template>
//
// The caps are GlobalSearch's (a 2px bottom edge, the monospace, muted),
// sized to a footer's line. Replaces the base class `inator-keyboard-hint`
// (3.1.0; that class goes in the next major).
defineSlots<{
  /** The keys as `<kbd>` elements and the words they do. */
  default?(): unknown
}>()
</script>

<style>
.ik-keyboard-hint {
  display: inline-flex;
  flex-wrap: wrap;
  align-items: center;
  gap: 4px;
  color: var(--color-text-muted);
  font-family: var(--ik-font-mono, ui-monospace, monospace);
  font-size: 10.5px;
  line-height: 18px;
}

.ik-keyboard-hint kbd {
  display: inline-grid;
  place-items: center;
  box-sizing: border-box;
  min-width: 18px;
  height: 18px;
  padding: 0 4px;
  border: 1px solid var(--color-border);
  border-bottom-width: 2px;
  border-radius: 4px;
  color: var(--color-text-muted);
  font: 10.5px/1 var(--ik-font-mono, ui-monospace, monospace);
}

/* No keyboard to speak of: a touch screen without a pointer that hovers. */
@media (hover: none) and (pointer: coarse) {
  .ik-keyboard-hint { display: none; }
}
</style>
