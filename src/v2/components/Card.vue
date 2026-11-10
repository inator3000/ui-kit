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
// costs nothing and nothing has to be aligned by hand. The card clips what
// it holds to its rounded frame (`overflow: clip`) without being a scroll
// container, so a `position: sticky` child (a day's `DateGroupHeader`, a
// column beside a long one) sticks to the page's scroll while the card is
// in view; nothing to set.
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
     last line to the edge. The parts split it in halves (8 of 16): the
     header's strip and a content each carry half, a list's rows half above
     and below their text, so a row's hover underlay sits half a step from
     the title, from the card's sides and from its bottom. */
  --ik-card-step: 16px;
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
  overflow: clip;
  border: 1px solid var(--ik-card-border);
  border-radius: var(--ik-card-radius);
  background: var(--ik-card-background);
}
</style>
