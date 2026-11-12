<template>
  <span class="ik-logo" :style="{ '--ik-logo-size': `${size}px`, '--ik-logo-color': color, '--ik-logo-sup-color': supColor }">
    <span class="ik-logo__name">{{ name }}</span><span class="ik-logo__inator">inator</span><sup class="ik-logo__sup">{{ sup }}</sup>
  </span>
</template>

<script setup lang="ts">
// The Inator wordmark: the application's prefix in the brand colour,
// "inator" in the strong text, "3000" as a superscript in gold, all in the
// kit's monospace bold. `size` is the font size (18px); the superscript is
// 55% of it in whole pixels (9px at the least, 10px at 18) on the
// wordmark's 1.1 line, 2px after the word and 1px down from its top. The
// root's `InatorLogo` drew the same with inline styles.
withDefaults(defineProps<{
  /** The application's prefix: "Thing", "Steam". */
  name: string
  /** The prefix's colour; the brand colour. */
  color?: string
  size?: number
  sup?: string
  supColor?: string
}>(), {
  color: 'var(--color-brand, var(--color-text-muted))',
  size: 18,
  sup: '3000',
  supColor: '#f2c97d',
})
</script>

<style>
.ik-logo {
  display: inline-flex;
  align-items: flex-start;
  max-width: 100%;
  font-family: var(--ik-font-mono, 'JetBrains Mono', ui-monospace, monospace);
  font-size: var(--ik-logo-size, 18px);
  font-weight: 700;
  letter-spacing: -.5px;
  line-height: 1.1;
}

.ik-logo__name { color: var(--ik-logo-color); }
.ik-logo__inator { color: var(--color-text-strong); }

.ik-logo__sup {
  margin: 1px 0 0 2px;
  color: var(--ik-logo-sup-color);
  /* Unrounded where round() is unknown. */
  font-size: max(9px, calc(var(--ik-logo-size, 18px) * .55));
  font-size: round(nearest, max(9px, calc(var(--ik-logo-size, 18px) * .55)), 1px);
  vertical-align: baseline;
}
</style>
