<template>
  <component :is="as" class="ik-eyebrow" :class="`ik-eyebrow--${tone}`">
    <slot />
  </component>
</template>

<script setup lang="ts">
// A small label over a heading or a figure ("LAST 30 DAYS", "BALANCE"): the
// kit's monospace at 10px, bold, spaced capitals. The root's `Eyebrow`, the
// same props and look, on an `ik-` class with no naive-ui around it.
withDefaults(defineProps<{
  /** The element drawn: a `div`, or a `span` inside a line of text. */
  as?: string
  /** `dim` (the default), `muted`, or `brand` for the brand's colour. */
  tone?: 'brand' | 'muted' | 'dim'
}>(), {
  as: 'div',
  tone: 'dim',
})

defineSlots<{
  /** The words. */
  default?(): unknown
}>()
</script>

<style>
.ik-eyebrow {
  color: var(--ik-eyebrow-color);
  font-family: var(--ik-font-mono, 'JetBrains Mono', ui-monospace, Menlo, monospace);
  font-size: 10px;
  font-weight: 700;
  letter-spacing: .14em;
  line-height: 1.35;
  text-transform: uppercase;
}

.ik-eyebrow--brand { --ik-eyebrow-color: var(--color-brand, var(--color-text-muted, #a0a0a8)); }
.ik-eyebrow--muted { --ik-eyebrow-color: var(--color-text-muted, #a0a0a8); }
.ik-eyebrow--dim { --ik-eyebrow-color: var(--color-text-dim, #90909a); }
</style>
