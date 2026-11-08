<template>
  <div class="ik-card__rows">
    <slot />
  </div>
</template>

<script setup lang="ts">
// A card's rows (`Row`), edge to edge on the card's inset, with no line
// between them: the step separates them. Everything inside the list is half
// the card's step (8 of 16): a row carries half above and below its text,
// the header's half and the list's own half complete the step at the top
// and the bottom, and a content before or after keeps only its half. So a
// row's hover underlay sits half a step from the title, from the card's
// sides and from its bottom — its corners inside the card's, not against
// them — and the row's text stays on the card's inset, under the title.
</script>

<style>
.ik-card__rows {
  min-width: 0;
}

.ik-card__rows > .ik-row {
  --ik-row-block: calc(var(--ik-card-step) / 2);
  --ik-row-inset: var(--ik-card-inset);
  --ik-row-underlay-inset: calc(var(--ik-card-step) / 2);
}

/* At the card's ends, half a step outside the rows. In a card the ends are
   its first and last parts: a modal declared inside the card renders its
   <dialog> in place, and neither that nor any other element that is not a
   header, a content, rows or an empty line moves them. Elsewhere (a modal's
   body, a list section's frame) what follows is content of its own, so the
   rows' own place among the children decides. Each weighs what the child
   rule does, two classes, so an app's override wins or loses as it did. */
.ik-card__rows:first-child,
:where(.ik-card) > .ik-card__rows:not(:is(.ik-card__header, .ik-card__content, .ik-card__rows, .ik-card__empty) ~ *) {
  padding-top: calc(var(--ik-card-step) / 2);
}

.ik-card__rows:last-child,
:where(.ik-card) > .ik-card__rows:not(:has(~ :is(.ik-card__header, .ik-card__content, .ik-card__rows, .ik-card__empty))) {
  padding-bottom: calc(var(--ik-card-step) / 2);
}

.ik-card__content:has(+ .ik-card__rows) {
  padding-bottom: calc(var(--ik-card-step) / 2);
}

.ik-card__rows + .ik-card__content {
  padding-top: calc(var(--ik-card-step) / 2);
}
</style>
