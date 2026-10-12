<script setup lang="ts">
/**
 * InatorLogo — shared logo for all *inator3000 projects.
 *
 * Renders the project prefix + "inator" + a "3000" superscript in
 * JetBrains Mono Bold. The font is registered globally by
 * `@inator/ui-kit/style.css` — no per-project font service or external
 * font host is needed.
 *
 * Props:
 *   name:  string — project prefix (e.g. "Steam", "Money", "Movie")
 *   color: string — CSS color for the name part
 *   size:  number — font-size in px (default 18)
 *   sup:   string — superscript text (default "3000")
 *   supColor: string — superscript color (default "#f2c97d")
 */
const props = withDefaults(defineProps<{
  name: string
  color?: string
  size?: number
  sup?: string
  supColor?: string
}>(), {
  color: 'var(--color-brand, var(--inator-color-text-muted))',
  size: 18,
  sup: '3000',
  supColor: '#f2c97d',
})

const supSize = Math.max(9, Math.round(props.size * 0.55))
</script>

<template>
  <span
    class="inator-logo"
    :style="{
      fontFamily: `'JetBrains Mono', 'Courier New', Courier, ui-monospace, monospace`,
      fontWeight: 700,
      fontSize: size + 'px',
      letterSpacing: '-0.5px',
      lineHeight: 1.1,
      display: 'inline-flex',
      alignItems: 'flex-start',
      gap: 0,
    }"
  >
    <span :style="{ color }">{{ name }}</span><span style="color: #e2e3e5">inator</span><sup
      :style="{
        fontSize: supSize + 'px',
        color: supColor,
        marginLeft: '2px',
        marginTop: '1px',
      }"
    >{{ sup }}</sup>
  </span>
</template>
