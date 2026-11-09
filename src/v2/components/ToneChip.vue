<template>
  <span
    class="ik-chip"
    :class="[`ik-chip--${tone}`, { 'ik-chip--compact': compact }]"
    :style="color ? { '--ik-chip-color': color } : undefined"
  >
    <span v-if="$slots.leading || dot" class="ik-chip__leading" aria-hidden="true">
      <slot name="leading"><span class="ik-chip__dot" /></slot>
    </span>
    <span class="ik-chip__label"><slot /></span>
  </span>
</template>

<script setup lang="ts">
// A word in a pill: a state ("wanted", "due in 3 days"), a kind ("Built-in",
// "Place"), a tag. Set in the kit's monospace at 11px, bold, in the tone's
// colour on a tint of it (a 1px frame at 28%, a fill at 11%), so a row of
// them reads as labels and not as prose. `color` paints one in a colour of
// its own (a class's); `dot` puts a 6px dot before the word, the state's
// light; `#leading` a 12px glyph instead.
//
// Geometry: 24px tall, 9px in from each end, a pill; `compact` is 20px at
// 10px type and 7px in, the size for a row's trailing end or beside a name.
// Never wraps: a long word is cut with an ellipsis, the chip no wider than
// what holds it. A label, not a control: it is a `<span>`, nothing for Tab
// to stop on; a chip that does something is a small `Button`.
import '../styles/tokens.css'

withDefaults(defineProps<{
  tone?: 'neutral' | 'brand' | 'info' | 'success' | 'warning' | 'danger'
  /** A 6px dot before the word, in the chip's colour. */
  dot?: boolean
  /** 20px tall at 10px type, for a row's trailing end. */
  compact?: boolean
  /** A CSS colour of the chip's own, over the tone's. */
  color?: string
}>(), {
  tone: 'neutral',
  dot: false,
  compact: false,
  color: '',
})

defineSlots<{
  /** The word. */
  default(): unknown
  /** A 12px glyph before the word, instead of the dot. */
  leading?(): unknown
}>()
</script>

<style>
.ik-chip {
  --ik-chip-tone: var(--color-text-muted, #a0a0a8);
  --ik-chip-ink: var(--ik-chip-color, var(--ik-chip-tone));
  display: inline-flex;
  align-items: center;
  gap: 6px;
  box-sizing: border-box;
  max-width: 100%;
  height: 24px;
  padding: 0 9px;
  border: 1px solid color-mix(in srgb, var(--ik-chip-ink) 28%, transparent);
  border-radius: 999px;
  background: color-mix(in srgb, var(--ik-chip-ink) 11%, transparent);
  color: var(--ik-chip-ink);
  font-family: var(--ik-font-mono, 'JetBrains Mono', ui-monospace, Menlo, monospace);
  font-size: 11px;
  font-weight: 700;
  line-height: 1;
  white-space: nowrap;
  vertical-align: middle;
}

.ik-chip--brand { --ik-chip-tone: var(--color-brand, var(--color-text-muted)); }
.ik-chip--info { --ik-chip-tone: var(--color-info, var(--ik-tone-info-fallback)); }
.ik-chip--success { --ik-chip-tone: var(--color-success, var(--ik-tone-success-fallback)); }
.ik-chip--warning { --ik-chip-tone: var(--color-warning, var(--ik-tone-warning-fallback)); }
.ik-chip--danger { --ik-chip-tone: var(--color-danger, var(--color-error, var(--ik-tone-danger-fallback))); }

.ik-chip--compact {
  gap: 5px;
  height: 20px;
  padding: 0 7px;
  font-size: 10px;
}

.ik-chip__leading {
  display: inline-flex;
  flex: none;
  align-items: center;
  justify-content: center;
}

/* A bare `<svg>` in the slot is 12px; an `Icon` there keeps its own size. */
.ik-chip__leading > svg {
  width: 12px;
  height: 12px;
}

.ik-chip__dot {
  width: 6px;
  height: 6px;
  border-radius: 999px;
  background: currentColor;
  box-shadow: 0 0 0 2px color-mix(in srgb, currentColor 16%, transparent);
}

.ik-chip__label {
  min-width: 0;
  overflow: hidden;
  text-overflow: ellipsis;
}
</style>
