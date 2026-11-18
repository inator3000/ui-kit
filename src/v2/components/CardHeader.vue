<template>
  <header class="ik-card__header">
    <div class="ik-card__heading" :class="{ 'ik-card__heading--aside': $slots.aside || aside }">
      <span v-if="$slots.icon" class="ik-card__icon" aria-hidden="true"><slot name="icon" /></span>
      <div class="ik-card__titles">
        <div class="ik-card__title-row">
          <h2 class="ik-card__title"><slot name="title">{{ title }}</slot></h2>
          <span v-if="hint || badge" class="ik-card__beside">
            <span v-if="hint" class="ik-card__hint">{{ hint }}</span>
            <span v-if="badge" class="ik-card__badge">{{ badge }}</span>
          </span>
        </div>
        <p v-if="description" class="ik-card__description">{{ description }}</p>
      </div>
      <span v-if="$slots.aside || aside" class="ik-card__aside"><slot name="aside">{{ aside }}</slot></span>
    </div>
    <div v-if="$slots.actions" class="ik-card__actions">
      <slot name="actions" />
    </div>
  </header>
</template>

<script setup lang="ts">
// A card's header: the title on the inset, beside it a hint (a count, a
// total, a range — muted, monospace) or a badge (the same in a chip, for a
// state), under it a description when the title alone does not say what the
// card is for, before it an icon. At the right end of the title's line an
// aside (a summary: "8 drinks", "1 drink today · ★ 5.0"), muted and
// monospace like the hint, before the actions. The actions at the right edge
// with their glyphs on the inset. The step above the title; half of it under
// the strip, so a content's or a row's half makes the step to the first line,
// and a row's hover underlay starts half a step under the title. No line
// under it: on the kit's background a divider is not seen, and a line that
// is not seen reads as dirt.
withDefaults(defineProps<{
  title?: string
  /** Beside the title, muted: a count, a total, a range. */
  hint?: string
  /** Beside the title, as a chip: a state or a total that should stand out a little. */
  badge?: string
  /** One line under the title, muted: what the card is for. */
  description?: string
  /** At the right end of the title's line, muted: a summary of the card. `#aside` wins. */
  aside?: string
}>(), {
  title: '',
  hint: '',
  badge: '',
  description: '',
  aside: '',
})
</script>

<style>
.ik-card__header {
  --ik-card-title-line: 28px;
  display: flex;
  align-items: center;
  gap: 10px 14px;
  min-width: 0;
  padding: var(--ik-card-step) var(--ik-card-inset) calc(var(--ik-card-step) / 2);
}

/* A header with nothing under it (a card that is only its heading, or whose
   contents are not rendered for now — `v-if`; one kept with `v-show` is
   still there) ends with the step it began with, so the title sits as far
   from the bottom edge as from the top. Last among what renders: a modal
   declared inside the card renders its <dialog> after it, and that is passed
   over (CardRows says which elements are). */
.ik-card__header:not(:has(~ :not(dialog, template, script, style, [hidden]))) {
  padding-bottom: var(--ik-card-step);
}

.ik-card__heading {
  display: flex;
  flex: 1 1 auto;
  align-items: center;
  gap: 10px;
  min-width: 0;
}

/* What the slot holds sits in the box's middle: a bare <svg> fills it, an
   app's smaller `Icon` is centred, as in a Button. */
.ik-card__icon {
  display: inline-flex;
  flex: none;
  align-items: center;
  justify-content: center;
  width: 17px;
  height: 17px;
  color: var(--color-text-muted);
}

.ik-card__icon svg {
  width: 100%;
  height: 100%;
}

.ik-card__titles {
  flex: 1 1 auto;
  min-width: 0;
}

/* The floor: what a title keeps of its line beside a hint longer than the
   line itself, two letters and its ellipsis. */
.ik-card__title-row {
  --ik-card-title-gap: 10px;
  --ik-card-title-floor: 30px;
  display: flex;
  align-items: baseline;
  gap: var(--ik-card-title-gap);
  min-width: 0;
}

/* As tall as an icon button (28px), so the actions centre on the title's line. */
.ik-card__title {
  flex: 0 1 auto;
  min-width: 0;
  margin: 0;
  overflow: hidden;
  color: var(--color-text-strong);
  font-size: 15px;
  font-weight: 700;
  letter-spacing: -.3px;
  line-height: var(--ik-card-title-line);
  white-space: nowrap;
  text-overflow: ellipsis;
}

/* The hint and the badge beside the title, as one: the title gives way
   first (a long title, not the count beside it), and they keep their words
   while they fit the line beside the title's floor. Only a hint longer than
   the line less the floor and the badge is cut, so that the title keeps its
   two letters and its ellipsis and nothing sticks out of the row; the badge,
   a state, is never cut, so the hint is cut by as much as the badge takes.
   (A cap of 40% of the row on the hint alone cut a date beside "Today" on a
   phone's line although both fit, and left no room for a badge.) */
.ik-card__beside {
  display: flex;
  flex: none;
  align-items: baseline;
  gap: var(--ik-card-title-gap);
  min-width: 0;
  max-width: calc(100% - var(--ik-card-title-gap) - var(--ik-card-title-floor));
}

.ik-card__hint {
  flex: 0 1 auto;
  min-width: 0;
  overflow: hidden;
  color: var(--color-text-muted);
  font-family: var(--ik-font-mono);
  font-size: 12px;
  white-space: nowrap;
  text-overflow: ellipsis;
}

.ik-card__badge {
  flex: none;
  padding: 1px 7px;
  border-radius: 999px;
  background: var(--color-surface-2);
  color: var(--color-text-muted);
  font-family: var(--ik-font-mono);
  font-size: 11.5px;
  line-height: 16px;
  white-space: nowrap;
}

/* Close under the title's line, which carries 6px of its own below the text. */
.ik-card__description {
  margin: -4px 0 2px;
  color: var(--color-text-muted);
  font-size: 13px;
  line-height: 1.4;
}

/* The aside shares the title's line while both fit and goes onto a line of
   its own under the title (and the description), from the inset, when they
   do not: a wrapping flex line breaks exactly there, so CSS decides it and
   nothing is measured (PageHeader measures because its copy must keep a
   share of a line it never leaves). The titles grow and push the aside to
   the right end; on its own line it starts on the inset. Only the title's
   line decides: the description gives no width of its own to the titles.
   The title gives way with its ellipsis only when it is alone on its line;
   the aside keeps its words and wraps them when one line is not enough. */
.ik-card__heading--aside {
  flex-wrap: wrap;
  row-gap: 0;
}

.ik-card__heading--aside .ik-card__titles {
  align-self: baseline;
}

.ik-card__heading--aside .ik-card__description {
  contain: inline-size;
}

/* Beside an aside the hint is whole while the titles share the line with
   the aside; it is cut only when the title is alone on its line at its
   floor and the hint and the badge still do not fit. While the titles
   share the line they are, at the narrowest, exactly as wide as their
   content (any narrower and the aside has gone under the title), so a cap
   that kept a share of that width for the title cut the hint in a band of
   widths just before the aside wrapped. The title's floor is part of that
   content here: the line the titles ask for holds the floor, the gap and
   the whole hint and badge, so beside the aside the cap above never bites,
   and alone on its line with a hint longer than the line the title keeps
   its floor instead of shrinking to nothing. Only with something beside
   the title: a title alone in its row asks for its own width, as on main,
   so the aside wraps under it no sooner. A title narrower than the floor
   ("Go") takes the floor's width beside a hint or a badge and an aside. */
.ik-card__heading--aside .ik-card__title-row:has(.ik-card__beside) .ik-card__title {
  min-width: var(--ik-card-title-floor);
}

.ik-card__aside {
  flex: 0 1 auto;
  align-self: baseline;
  color: var(--color-text-muted);
  font-family: var(--ik-font-mono);
  font-size: 12px;
  line-height: 18px;
}

/* As tall as the title's line, whatever it holds: a taller control (a 30px
   toggle, a 32px button) is centred on the line and reaches over it into
   the step, so the header is as tall with its actions as without them and
   as every other card's (an edit mode that shows a pencil moves nothing). */
.ik-card__actions {
  display: flex;
  flex: 0 0 auto;
  align-self: flex-start;
  align-items: center;
  gap: 8px;
  height: var(--ik-card-title-line);
  margin-left: auto;
  margin-right: calc(-1 * var(--ik-card-action-overhang));
}
</style>
