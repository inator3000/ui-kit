<template>
  <div class="ik-empty-state" :class="{ 'ik-empty-state--compact': compact }">
    <span v-if="$slots.icon" class="ik-empty-state__icon" aria-hidden="true"><slot name="icon" /></span>
    <p v-if="title" class="ik-empty-state__title">{{ title }}</p>
    <p v-if="description" class="ik-empty-state__description">{{ description }}</p>
    <div v-if="$slots.default" class="ik-empty-state__content"><slot /></div>
    <div v-if="$slots.actions" class="ik-empty-state__actions">
      <slot name="actions" />
    </div>
  </div>
</template>

<script setup lang="ts">
// A page with nothing on it yet (no things, no places, no classes of your
// own), or one that cannot show what was asked for (gone, not an asset
// number): what the page is for, in a title and a line, and the one thing
// to do about it, a primary `Button` in `#actions`. It fills a `Card` (the
// card is its frame: no dashed box of its own, as the root drew inside
// `PageCard`'s padding) and is not the per-row `CardEmpty`, which is one
// line in a card that has a header and will have rows.
//
// Geometry: everything centred on the card's middle; two card steps (32px)
// above and below, the inset at the sides, 150px tall at the least, so a
// page's one card does not look like a strip. The `#icon` (36px, in the
// brand colour) above the title (15px bold, the card title's size), the
// description (13px muted, no wider than 48ch) 6px under it, the actions
// 14px under that. `compact` (88px, 18px around) is the state inside a list
// that is filtered to nothing ("Nothing matches"), where the page is not
// empty, only the list.
withDefaults(defineProps<{
  title?: string
  description?: string
  /** 88px with 18px around, for a list filtered to nothing. */
  compact?: boolean
}>(), {
  title: '',
  description: '',
  compact: false,
})

defineSlots<{
  /** More under the description: a list of what to try, a link. */
  default?(): unknown
  /** A 36px glyph above the title, in the brand colour. */
  icon?(): unknown
  /** The one thing to do: a primary Button; at most one more beside it. */
  actions?(): unknown
}>()
</script>

<style>
.ik-empty-state {
  display: flex;
  flex-direction: column;
  align-items: center;
  justify-content: center;
  gap: 6px;
  box-sizing: border-box;
  width: 100%;
  min-width: 0;
  min-height: 150px;
  padding: calc(2 * var(--ik-card-step, 16px)) var(--ik-card-inset, 20px);
  color: var(--color-text-muted);
  text-align: center;
}

.ik-empty-state--compact {
  gap: 4px;
  min-height: 88px;
  padding: 18px var(--ik-card-inset, 20px);
}

/* What the slot holds sits in the box's middle, as in a Button. */
.ik-empty-state__icon {
  display: inline-flex;
  flex: none;
  align-items: center;
  justify-content: center;
  width: 36px;
  height: 36px;
  margin-bottom: 4px;
  color: var(--color-brand, var(--color-text-muted));
}

.ik-empty-state--compact .ik-empty-state__icon {
  width: 28px;
  height: 28px;
  margin-bottom: 2px;
}

.ik-empty-state__icon svg {
  width: 100%;
  height: 100%;
}

.ik-empty-state__title {
  margin: 0;
  color: var(--color-text-strong);
  font-size: 15px;
  font-weight: 700;
  letter-spacing: -.3px;
  line-height: 1.3;
}

.ik-empty-state--compact .ik-empty-state__title {
  font-size: 14px;
}

.ik-empty-state__description,
.ik-empty-state__content {
  max-width: 48ch;
  margin: 0;
  color: var(--color-text-muted);
  font-size: 13px;
  line-height: 1.45;
}

.ik-empty-state__actions {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  justify-content: center;
  gap: 8px;
  margin-top: 8px;
}
</style>
