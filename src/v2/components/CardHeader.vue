<template>
  <header class="ik-card__header">
    <div class="ik-card__heading">
      <h2 class="ik-card__title"><slot name="title">{{ title }}</slot></h2>
      <span v-if="hint" class="ik-card__hint">{{ hint }}</span>
    </div>
    <div v-if="$slots.actions" class="ik-card__actions">
      <slot name="actions" />
    </div>
  </header>
</template>

<script setup lang="ts">
// A card's header: the title on the inset, a hint beside it (a count, a
// total, a range — muted, monospace), the actions at the right edge with
// their glyphs on the inset. The step above the title; 4px under the strip,
// so a content's 10px or a row's 10px make the step to the first line. No
// line under it: on the kit's background a divider is not seen, and a line
// that is not seen reads as dirt.
withDefaults(defineProps<{
  title?: string
  hint?: string
}>(), {
  title: '',
  hint: '',
})
</script>

<style>
.ik-card__header {
  display: flex;
  align-items: center;
  gap: 10px 14px;
  min-width: 0;
  padding: var(--ik-card-step) var(--ik-card-inset) 4px;
}

.ik-card__heading {
  display: flex;
  flex: 1 1 auto;
  align-items: baseline;
  gap: 10px;
  min-width: 0;
}

/* As tall as an icon button (28px), so the actions centre on the title's line. */
.ik-card__title {
  flex: 0 1 auto;
  min-width: 0;
  margin: 0;
  overflow: hidden;
  color: var(--color-text-strong);
  font-size: 15px;
  font-weight: 700;
  letter-spacing: -.3px;
  line-height: 28px;
  white-space: nowrap;
  text-overflow: ellipsis;
}

.ik-card__hint {
  min-width: 0;
  overflow: hidden;
  color: var(--color-text-muted);
  font-family: var(--ik-font-mono);
  font-size: 12px;
  white-space: nowrap;
  text-overflow: ellipsis;
}

.ik-card__actions {
  display: flex;
  flex: 0 0 auto;
  align-items: center;
  gap: 8px;
  margin-left: auto;
  margin-right: calc(-1 * var(--ik-card-action-overhang));
}
</style>
