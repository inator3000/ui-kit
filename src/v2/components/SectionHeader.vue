<template>
  <header class="ik-section-header" :class="`ik-section-header--${size}`">
    <div class="ik-section-header__main">
      <h2 class="ik-section-header__title">
        <slot name="title">{{ title }}</slot>
      </h2>
      <span v-if="hint" class="ik-section-header__hint">{{ hint }}</span>
    </div>
    <div v-if="$slots.actions" class="ik-section-header__actions">
      <slot name="actions" />
    </div>
  </header>
</template>

<script setup lang="ts">
// A heading between cards, on the page and not in one: the title of a group
// of cards that follow it (thinginator's "Parts & slots" over its class
// cards). A card's own heading is a `CardHeader`. The title (15, 16 or 22px,
// bold, on a 1.5 line whatever the page's leading) and beside it on its
// baseline a hint (12px monospace, muted, cut with an ellipsis); the actions
// at the right end, centred on the title's line, 8px apart, and never
// taller than it: an action (a 28px CardAction beside a 15px title on a
// 22.5px line) reaches over the line's top and bottom equally rather than
// making the heading taller, so the heading is as tall with its actions as
// without them (an edit mode that shows a "+" moves nothing under it).
// Nothing around it: no inset, no padding, no line, so it starts where the
// cards under it start. On a line up to 420px wide the hint goes under the
// title, 3px below, and the actions stay level with the title's line. The
// root's `SectionHeader` without `flush`, to the pixel without actions or
// with actions no taller than the line; a taller action does not grow it,
// unlike the root's. Not ported: `flush` false (the band inside a card,
// which is a `CardHeader`), the `#right` slot (`#actions`).
withDefaults(defineProps<{
  title?: string
  /** Beside the title, muted: a count, a total. */
  hint?: string
  /** The title's size: 15px, 16px, 22px. */
  size?: 'sm' | 'md' | 'lg'
}>(), {
  title: '',
  hint: '',
  size: 'md',
})
</script>

<style>
.ik-section-header {
  display: flex;
  min-width: 0;
  align-items: center;
  justify-content: space-between;
  gap: 10px 14px;
}

.ik-section-header__main {
  display: flex;
  min-width: 0;
  flex: 1 1 auto;
  align-items: baseline;
  gap: 10px;
}

/* The title's line: its size on the kit's leading (1.5, the root's), set
   here and not inherited so that the actions can be exactly as tall. */
.ik-section-header {
  --ik-section-header-size: 16px;
  --ik-section-header-line: calc(var(--ik-section-header-size) * 1.5);
}

.ik-section-header--sm { --ik-section-header-size: 15px; }
.ik-section-header--lg { --ik-section-header-size: 22px; }

.ik-section-header__title {
  flex: 0 0 auto;
  margin: 0;
  color: var(--color-text-strong);
  font-size: var(--ik-section-header-size);
  font-weight: 700;
  letter-spacing: -.3px;
  line-height: var(--ik-section-header-line);
  white-space: nowrap;
}

.ik-section-header__hint {
  min-width: 0;
  overflow: hidden;
  color: var(--color-text-muted);
  font-family: var(--ik-font-mono, 'JetBrains Mono', ui-monospace, Menlo, monospace);
  font-size: 12px;
  text-overflow: ellipsis;
  white-space: nowrap;
}

/* As tall as the title's line, whatever it holds: a taller action is
   centred on the line and reaches over it, so it never makes the line, nor
   the heading, taller. */
.ik-section-header__actions {
  display: flex;
  flex: 0 0 auto;
  align-items: center;
  gap: 8px;
  height: var(--ik-section-header-line);
  margin-left: auto;
}

@media (max-width: 420px) {
  .ik-section-header:where(:has(> .ik-section-header__main > .ik-section-header__hint)) {
    align-items: flex-start;
  }
  .ik-section-header__main { flex-wrap: wrap; row-gap: 3px; }
  .ik-section-header__hint { flex-basis: 100%; }
}
</style>
