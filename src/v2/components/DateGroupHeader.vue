<template>
  <header class="ik-date-group" :class="{ 'ik-date-group--sticky': sticky }">
    <span class="ik-date-group__heading">
      <span class="ik-date-group__title"><slot name="title">{{ title }}</slot></span>
      <span v-if="slots.meta || count !== undefined" class="ik-date-group__meta"><slot name="meta">{{ count }}</slot></span>
    </span>
    <span v-if="slots.actions" class="ik-date-group__actions"><slot name="actions" /></span>
  </header>
</template>

<script setup lang="ts">
// A day's heading inside a card, between the day's `CardRows` (a history,
// a log grouped by date): a band from the card's left edge to its right,
// the title (`title` or `#title`, 13px bold, cut with an ellipsis) and the
// count beside it on its baseline (`count` or `#meta`, the monospace 11px,
// muted), `#actions` at the right end, wrapping under the title when the
// line cannot hold both. The text is on the card's inset; the band is 10px
// above and below its text, tinted a little lighter than the card, with a
// line above and below it (none against the card's own edge). `CardRows`
// knows it: the rows keep half a step from a band on either side, so with
// a row's own half step a day's first and last rows are a step from its
// header and the next one, as a list's rows are from a `CardHeader`.
// `sticky` holds the band at the top of the page's scroll
// (`--ik-date-group-sticky-top`, 0) while its day passes under it, until
// the next day's band comes over it (the bands share the card, so one does
// not push the other): the v2 `Card` clips without being a scroll
// container, so it sticks.
import { useSlots } from 'vue'

withDefaults(defineProps<{
  /** The day's words ("Today", "Mon, 9 Nov"); `#title` for markup. */
  title?: string
  /** How many are in the day, beside the title; `#meta` for other words. */
  count?: number
  sticky?: boolean
}>(), {
  title: '',
  count: undefined,
  sticky: false,
})

defineSlots<{
  title?(): unknown
  meta?(): unknown
  actions?(): unknown
}>()

const slots = useSlots()
</script>

<style>
.ik-date-group {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  justify-content: space-between;
  gap: 8px 16px;
  min-width: 0;
  padding: 10px var(--ik-card-inset);
  border-block: 1px solid var(--color-divider);
  background: color-mix(in srgb, white 1.2%, var(--ik-card-background));
}

/* Against the card's own edge, the card's border is the line. The same
   siblings are passed over as at the ends of `CardRows`. */
.ik-date-group:not(:not(dialog, template, script, style, [hidden]) ~ *) {
  border-top-color: transparent;
}

.ik-date-group:not(:has(~ :not(dialog, template, script, style, [hidden]))) {
  border-bottom-color: transparent;
}

.ik-date-group--sticky {
  position: sticky;
  z-index: 1;
  top: var(--ik-date-group-sticky-top, 0px);
}

.ik-date-group__heading {
  display: flex;
  flex: 1 1 auto;
  align-items: baseline;
  gap: 10px;
  min-width: 0;
}

.ik-date-group__title {
  min-width: 0;
  overflow: hidden;
  color: var(--color-text-strong);
  font-size: 13px;
  font-weight: 700;
  line-height: 18px;
  text-overflow: ellipsis;
  white-space: nowrap;
}

.ik-date-group__meta {
  flex: none;
  color: var(--color-text-muted);
  font-family: var(--ik-font-mono);
  font-size: 11px;
  line-height: 18px;
  white-space: nowrap;
}

.ik-date-group__actions {
  display: flex;
  flex: none;
  align-items: center;
  gap: 10px;
  margin-left: auto;
}
</style>
