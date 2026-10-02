<template>
  <footer class="inator-modal-footer" :class="{ 'inator-modal-footer--split': $slots.meta }">
    <div v-if="$slots.meta" class="inator-modal-footer__meta"><slot name="meta" /></div>
    <div class="inator-modal-footer__actions"><slot /></div>
  </footer>
</template>

<style>
.inator-modal-footer {
  display: flex;
  align-items: center;
  justify-content: flex-end;
  gap: 12px;
  margin-top: 22px;
  padding-top: 16px;
  border-top: 1px solid var(--color-divider);
}

.inator-modal-footer--split { justify-content: space-between; }
.inator-modal-footer__meta { color: var(--color-text-muted); font-family: 'JetBrains Mono', ui-monospace, monospace; font-size: 10.5px; }
.inator-modal-footer__actions { display: flex; align-items: center; justify-content: flex-end; gap: 8px; }
.inator-modal-footer__actions > .ak-soft-button,
.inator-modal-footer__actions > .ak-action-button { height: 36px; min-height: 36px; }

/* "esc to close" means nothing without a keyboard. */
@media (hover: none) and (pointer: coarse) {
  .inator-keyboard-hint { display: none; }
  .inator-modal-footer__meta:has(> .inator-keyboard-hint:only-child) { display: none; }
}

@media (max-width: 520px) {
  .inator-modal-footer { align-items: stretch; flex-direction: column; }
  .inator-modal-footer__actions > * { flex: 1 1 auto; }
}
</style>
