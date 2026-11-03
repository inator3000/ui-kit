<template>
  <div class="ik-card__rows">
    <slot />
  </div>
</template>

<script setup lang="ts">
// A card's rows (`Row`), edge to edge on the card's inset, with no line
// between them: the step separates them. A row carries 10px of its own above
// and below; the header's 4px and the card's 4px complete the step at the
// top and the bottom, and a content before or after gives up its 10px so the
// step between them stays one.
</script>

<style>
.ik-card__rows {
  min-width: 0;
}

.ik-card__rows > .ik-row {
  --ik-row-inset: var(--ik-card-inset);
}

.ik-card__rows:first-child {
  padding-top: 4px;
}

.ik-card__rows:last-child {
  padding-bottom: 4px;
}

.ik-card__content:has(+ .ik-card__rows) {
  padding-bottom: 4px;
}

.ik-card__rows + .ik-card__content {
  padding-top: 4px;
}
</style>
