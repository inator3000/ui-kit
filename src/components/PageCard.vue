<template>
  <component
    :is="as"
    class="inator-page-card"
    :class="{
      'inator-page-card--compact': compact,
      'inator-page-card--flush': flush,
      'inator-page-card--interactive': interactive,
      'inator-page-card--overflow-visible': overflow === 'visible',
    }"
  >
    <slot />
  </component>
</template>

<script setup lang="ts">
withDefaults(defineProps<{
  as?: string
  /** Tighter padding for a card that holds one control row, such as a search card (FilterToolbar). */
  compact?: boolean
  flush?: boolean
  interactive?: boolean
  overflow?: 'hidden' | 'visible'
}>(), {
  as: 'section',
  compact: false,
  flush: false,
  interactive: false,
  overflow: 'hidden',
})
</script>

<style>
.inator-page-card {
  min-width: 0;
  padding: var(--inator-page-card-padding, 20px);
  overflow: hidden;
  border: 1px solid var(--inator-page-card-border);
  border-radius: var(--inator-page-card-radius);
  background: var(--inator-page-card-background);
}

.inator-page-card--compact {
  padding: 10px 14px;
}

@media (max-width: 560px) {
  .inator-page-card--compact {
    padding: 8px 10px;
  }
}

.inator-page-card--flush {
  padding: 0;
}

.inator-page-card--overflow-visible {
  overflow: visible;
}

.inator-page-card__body {
  min-width: 0;
  margin-top: var(--inator-page-card-content-gap, 14px);
}

.inator-page-card--interactive {
  transition: border-color .15s ease, background .15s ease, transform .15s ease;
}
</style>
