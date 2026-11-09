<template>
  <Card
    class="ik-settings-section"
    :aria-busy="busy || undefined"
    :aria-labelledby="resolvedHeadingId"
  >
    <CardHeader :description="description">
      <template #title><span :id="resolvedHeadingId"><slot name="title">{{ title }}</slot></span></template>
      <template v-if="$slots.icon" #icon><slot name="icon" /></template>
      <template v-if="$slots.actions" #actions><slot name="actions" /></template>
    </CardHeader>
    <CardContent v-if="$slots.default && padded"><slot /></CardContent>
    <CardRows v-else-if="$slots.default"><slot /></CardRows>
    <footer v-if="$slots.footer" class="ik-settings-section__footer">
      <slot name="footer" />
    </footer>
  </Card>
</template>

<script setup lang="ts">
// One block of a Settings page: a `Card` whose `CardHeader` is the section's
// heading (the title, `description` under it, `#icon` before it, `#actions`
// at the right end), its body the rows (`SettingsRow`s in a `CardRows`, so
// each row's text is on the card's inset) or, with `padded`, a
// `CardContent` for an application's own form; `#footer` a row of buttons
// at the right end under the body (Test, Save). The card is a `<section>`
// named by its heading (`aria-labelledby`, the id `headingId` or one of its
// own), `busy` marks it `aria-busy`. The geometry is the card's: the step
// above the title, half of it under the strip, the inset at the sides.
import { computed, useId } from 'vue'
import Card from './Card.vue'
import CardContent from './CardContent.vue'
import CardHeader from './CardHeader.vue'
import CardRows from './CardRows.vue'

const props = withDefaults(defineProps<{
  title: string
  /** One line under the title, muted: what the section is for (the root's `subtitle`). */
  description?: string
  /** An id for the heading, for a deep link or a test; otherwise generated. */
  headingId?: string
  /** The body is an application's own form: a `CardContent`, not rows. */
  padded?: boolean
  /** Saving or loading: `aria-busy` on the section; the controls inside keep their own state. */
  busy?: boolean
}>(), {
  description: '',
  headingId: '',
  padded: false,
  busy: false,
})

defineSlots<{
  /** The rows (`SettingsRow`), or with `padded` the form. */
  default?(): unknown
  /** The heading's words, instead of `title`. */
  title?(): unknown
  /** A 17px glyph before the title. */
  icon?(): unknown
  /** At the right end of the title's line: a chip, a small Button. */
  actions?(): unknown
  /** Buttons under the body, at the right end. */
  footer?(): unknown
}>()

const generatedId = useId()
const resolvedHeadingId = computed(() => props.headingId || `ik-settings-${generatedId.replace(/[^a-zA-Z0-9_-]/g, '')}`)
</script>

<style>
.ik-settings-section__footer {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  justify-content: flex-end;
  gap: 8px;
  min-width: 0;
  padding: calc(var(--ik-card-step) / 2) var(--ik-card-inset) var(--ik-card-step);
}

/* A body before the footer keeps only its half of the step; the footer's
   half completes it (CardRows already gives up its bottom half when
   anything follows it). */
.ik-settings-section .ik-card__content:has(+ .ik-settings-section__footer) {
  padding-bottom: calc(var(--ik-card-step) / 2);
}

@media (max-width: 767px) {
  .ik-settings-section__footer > .ik-button {
    flex: 1 1 auto;
  }
}
</style>
