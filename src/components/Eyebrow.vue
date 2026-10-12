<template>
  <component
    :is="as"
    class="inator-eyebrow"
    :class="`inator-eyebrow--${tone}`"
  >
    <slot />
  </component>
</template>

<script setup lang="ts">
withDefaults(defineProps<{
  as?: string
  tone?: 'brand' | 'muted' | 'dim'
}>(), {
  as: 'div',
  tone: 'dim',
})
</script>

<style>
.inator-eyebrow {
  color: var(--inator-eyebrow-color);
  font-family: 'JetBrains Mono', ui-monospace, Menlo, monospace;
  font-size: 10px;
  font-weight: 700;
  letter-spacing: .14em;
  line-height: 1.35;
  text-transform: uppercase;
}

.inator-eyebrow--brand { --inator-eyebrow-color: var(--color-brand, var(--inator-color-text-muted)); }
.inator-eyebrow--muted { --inator-eyebrow-color: var(--color-text-muted, #a0a0a8); }
.inator-eyebrow--dim { --inator-eyebrow-color: var(--color-text-dim, #90909a); }
</style>
