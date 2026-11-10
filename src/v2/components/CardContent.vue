<template>
  <div
    class="ik-card__content"
    :class="{
      'ik-card__content--even': padding === 'even',
      'ik-card__content--compact': padding === 'compact',
    }"
  >
    <slot />
  </div>
</template>

<script setup lang="ts">
// A card's content on the inset: text, a key/value list, a framed photo.
// Under a header it starts half a step below the strip (the strip's half
// makes the step); first in the card it starts the full step down; it ends
// the step above the edge. Two in a row share one step between them.
//
// `padding` is for a content that is the whole card, with no header:
// `even` puts the inset on all four sides (20px, 16px on a phone), the frame
// of a form alone in its card; `compact` is 10px above and below and 14px at
// the sides (8px and 10px up to 560px wide), the frame of one row of
// controls, a search or a `FilterToolbar`. They are the root `PageCard`'s
// padding and its `compact`, to the pixel.
withDefaults(defineProps<{
  /** `step` (default): the card's step above and below; `even` and `compact` for a content alone in its card. */
  padding?: 'step' | 'even' | 'compact'
}>(), {
  padding: 'step',
})
</script>

<style>
.ik-card__content {
  min-width: 0;
  padding: calc(var(--ik-card-step) / 2) var(--ik-card-inset) var(--ik-card-step);
}

/* First among what renders: a <dialog> before it is passed over (CardRows
   says which elements are). */
.ik-card__content:not(:not(dialog, template, script, style, [hidden]) ~ *) {
  padding-top: var(--ik-card-step);
}

.ik-card__content + .ik-card__content {
  padding-top: 0;
}

/* After the rules above, of at least their weight, so they win wherever the
   content stands. */
.ik-card__content.ik-card__content--even {
  padding: var(--ik-card-inset);
}

.ik-card__content.ik-card__content--compact {
  padding: 10px 14px;
}

@media (max-width: 560px) {
  .ik-card__content.ik-card__content--compact {
    padding: 8px 10px;
  }
}
</style>
