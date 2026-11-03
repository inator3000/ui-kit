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
/* The card family's tokens live with the surface, so they are present
   wherever a Card is; colours come from the kit's shared `--color-*`. */
:root {
  /* One vertical step inside a card: edge to title, title to the first line,
     last line to the edge. */
  --ik-card-step: 14px;
  /* The horizontal inset of a card's text and controls. */
  --ik-card-inset: 20px;
  --ik-card-radius: 14px;
  --ik-card-border: var(--color-border);
  --ik-card-background: var(--color-surface-1);
  /* An icon button's chrome beyond its glyph: a header action's glyph sits
     on the inset, its button reaches into it by this much. The kit's 28px
     icon button around a 17px glyph: 5.5, rounded up. */
  --ik-card-action-overhang: 6px;
  --ik-font-mono: 'JetBrains Mono', ui-monospace, Menlo, monospace;
}

@media (max-width: 767px) {
  :root {
    --ik-card-inset: 16px;
  }
}

.ik-card {
  min-width: 0;
  overflow: hidden;
  border: 1px solid var(--ik-card-border);
  border-radius: var(--ik-card-radius);
  background: var(--ik-card-background);
}
</style>
