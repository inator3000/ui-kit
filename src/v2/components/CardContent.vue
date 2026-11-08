<template>
  <div class="ik-card__content">
    <slot />
  </div>
</template>

<script setup lang="ts">
// A card's content on the inset: text, a key/value list, a framed photo.
// Under a header it starts half a step below the strip (the strip's half
// makes the step); first in the card it starts the full step down; it ends
// the step above the edge. Two in a row share one step between them.
</script>

<style>
.ik-card__content {
  min-width: 0;
  padding: calc(var(--ik-card-step) / 2) var(--ik-card-inset) var(--ik-card-step);
}

/* In a card the first of its parts: a <dialog> before them is no part. */
.ik-card__content:first-child,
:where(.ik-card) > .ik-card__content:not(:is(.ik-card__header, .ik-card__content, .ik-card__rows, .ik-card__empty) ~ .ik-card__content) {
  padding-top: var(--ik-card-step);
}

.ik-card__content + .ik-card__content {
  padding-top: 0;
}
</style>
