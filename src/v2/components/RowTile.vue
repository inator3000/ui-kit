<template>
  <span class="ik-row__tile" :class="{ 'ik-row__tile--dashed': dashed }" aria-hidden="true">
    <slot />
  </span>
</template>

<script setup lang="ts">
// A row's leading tile: a 36px square for an icon, so every list's rows line
// up whether they lead with a document icon, a status mark or an avatar of
// the same size. `dashed` is the tile of a row that adds something.
withDefaults(defineProps<{ dashed?: boolean }>(), { dashed: false })
</script>

<style>
.ik-row__tile {
  --ik-row-tile: 36px;
  display: grid;
  flex: none;
  place-items: center;
  width: var(--ik-row-tile);
  height: var(--ik-row-tile);
  border: 1px solid var(--color-border);
  border-radius: 9px;
  background: var(--color-surface-2);
  color: var(--color-text-muted);
}

.ik-row__tile svg {
  width: 17px;
  height: 17px;
}

.ik-row__tile--dashed {
  border-style: dashed;
  border-color: var(--color-border-strong);
  background: transparent;
}

/* An avatar in the tile is drawn as itself (a person round, a workspace a
   rounded square), not inside the tile's frame; the tile keeps its size. */
.ik-row__tile:has(> .ik-avatar) {
  border-color: transparent;
  background: none;
}

@media (hover: hover) and (pointer: fine) {
  .ik-row--interactive:hover .ik-row__tile--dashed {
    border-color: var(--color-brand);
    color: var(--color-brand);
  }
}
</style>
