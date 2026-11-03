<template>
  <div class="ik-card__content">
    <slot />
  </div>
</template>

<script setup lang="ts">
// A card's content on the inset: text, a key/value list, a framed photo.
// Under a header it starts 10px below the strip (the strip's 4px make the
// step); first in the card it starts the full step down; it ends the step
// above the edge. Two in a row share one step between them.
</script>

<style>
.ik-card__content {
  min-width: 0;
  padding: 10px var(--ik-card-inset) var(--ik-card-step);
}

.ik-card__content:first-child {
  padding-top: var(--ik-card-step);
}

.ik-card__content + .ik-card__content {
  padding-top: 0;
}
</style>
