<template>
  <div ref="root" class="ik-card__rows">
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
// A `DateGroupHeader` between lists counts as a card's end for both. An
// idle `AutoLoadMore` after the rows does not count as content: the rows
// keep their half step at the card's end; a shown one keeps it above itself.
//
// The keys move over the rows that open something (`keys`, on unless set
// `false`): see `useListKeys`.
import { useTemplateRef } from 'vue'
import { useListKeys, type ListKeysPage } from '../composables/useListKeys'

const props = withDefaults(defineProps<{
  /**
   * The keys move over its rows that open something (a `Row` with `to` or
   * `@activate`): ↑/↓, Home, End, one row in the Tab order (`useListKeys`).
   * `false` leaves each row its own Tab stop, as a form's rows of controls.
   */
  keys?: boolean
  /**
   * The list is the page's: its keys work from anywhere on the page
   * (`useListKeys`'s `page`: the first arrow puts the focus on a row in view,
   * the page's `search`, the row worked on last `remember`ed). Off by default.
   */
  pageKeys?: ListKeysPage | boolean
}>(), { keys: true, pageKeys: false })
const root = useTemplateRef<HTMLElement>('root')
useListKeys(() => (props.keys ? root.value : null), {
  items: '.ik-row > .ik-row__main:is(a[href], button)',
  page: () => props.pageKeys,
})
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

/* At the card's ends, half a step outside the rows: first and last among
   the siblings that render. A modal declared inside the card renders its
   <dialog> in place, and that, a <template>, a <script>, a <style>, a
   `hidden` element or an `AutoLoadMore` with nothing to show (its sentinel,
   no height) is passed over; anything else, a part or the app's own markup,
   is not. Each rule weighs two classes, as `:first-child` did (the sentinel
   is inside `:where()`, which weighs nothing), so an app's override wins or
   loses as it did. */
.ik-card__rows:not(:not(dialog, template, script, style, [hidden], :where(.ik-auto-load:not(.ik-auto-load--shown))) ~ *) {
  padding-top: calc(var(--ik-card-step) / 2);
}

.ik-card__rows:not(:has(~ :not(dialog, template, script, style, [hidden], :where(.ik-auto-load:not(.ik-auto-load--shown))))) {
  padding-bottom: calc(var(--ik-card-step) / 2);
}

/* An `AutoLoadMore` that shows something (the loading line, an error, Load
   more) right under the rows: they keep their half step above it, as above
   a content, so the last row's underlay never touches it. */
.ik-card__rows:has(+ .ik-auto-load--shown) {
  padding-bottom: calc(var(--ik-card-step) / 2);
}

.ik-card__content:has(+ .ik-card__rows) {
  padding-bottom: calc(var(--ik-card-step) / 2);
}

.ik-card__rows + .ik-card__content {
  padding-top: calc(var(--ik-card-step) / 2);
}

/* A day's `DateGroupHeader` between lists: each list keeps its half step
   from the band on either side, as from the card's ends. */
.ik-date-group + .ik-card__rows {
  padding-top: calc(var(--ik-card-step) / 2);
}

.ik-card__rows:has(+ .ik-date-group) {
  padding-bottom: calc(var(--ik-card-step) / 2);
}

/* An `InlineNotice` among the rows (a word about the rows under it): on
   the rows' text inset, from the rows' text to their controls' end, not
   from one side of the card to the other. */
.ik-card__rows > .ik-notice {
  margin-inline: var(--ik-card-inset);
}
</style>
