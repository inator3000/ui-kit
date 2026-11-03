<template>
  <component :is="as" class="ik-card">
    <slot />
  </component>
</template>

<script setup lang="ts">
// A card: the surface, and nothing else. What it holds says where it sits —
// a `CardHeader` (title, hint, actions), a `CardContent` (text, key/value
// lists, a framed photo), in any order and number. Each part carries its own
// share of the card's one vertical step (`--ik-card-step`), so an empty slot
// costs nothing and nothing has to be aligned by hand.
withDefaults(defineProps<{
  /** The element rendered; a card of its own content is a section. */
  as?: string
}>(), {
  as: 'section',
})
</script>

<style>
.ik-card {
  min-width: 0;
  overflow: hidden;
  border: 1px solid var(--ik-card-border);
  border-radius: var(--ik-card-radius);
  background: var(--ik-card-background);
}
</style>
