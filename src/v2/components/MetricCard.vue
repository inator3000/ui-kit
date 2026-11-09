<template>
  <Card
    :as="tag"
    :type="tag === 'button' ? 'button' : undefined"
    :href="tag === 'a' ? href : undefined"
    class="ik-metric"
    :class="classes"
    :style="style"
    @click="activate"
  >
    <span v-if="label || $slots.label" class="ik-metric__label"><slot name="label">{{ label }}</slot></span>
    <span v-if="$slots.value || value !== undefined" class="ik-metric__value"><slot name="value">{{ displayValue }}</slot></span>
    <span v-if="$slots.default" class="ik-metric__content"><slot /></span>
    <span v-if="$slots.meta" class="ik-metric__meta"><slot name="meta" /></span>
  </Card>
</template>

<script setup lang="ts">
// One figure with its name: "Things 42", "Overdue 3", "Income · October
// +1,240". A `Card` (the same surface, frame and 14px corners as every
// other card) holding the label (the kit's monospace at 10px, bold, spaced
// capitals, muted, cut with an ellipsis), the figure under it (the
// monospace at 24px bold with even digits, so a column of them lines up;
// `valueSize` medium 28px, large 36px), more under that (a sparkline, in
// the default slot) and a line of meta ("+3 this week", 12px muted). A
// `value` that is a number is grouped for the locale ("12,345"), null is an
// em dash; `#value` writes the figure itself (a unit after it, a signed
// amount). The figure takes `tone`'s colour (the kit's six: neutral is the
// strong text; the others the kit's tone tokens, `styles/tokens.css`) or
// `color`'s, a colour of the card's own (a class's, an envelope's); the
// label and the meta stay muted whatever the tone.
//
// Geometry: the card's step above and below (16px), its inset at the sides
// (20px; 16px on a phone), the parts 8px apart; `compact` (a grid of small
// counts in a modal or over a list) is 12px above and below, 4px less at
// the sides and the parts 6px apart. The figure is on a 1.1 line.
//
// With `to` the whole card is a link to that route (a new tab on a modified
// or middle click; `useLink`, so the one template holds the slots and a
// slot's new content lands on each render), with `interactive` a button
// that emits `click`: the frame and the surface lift a little under the
// pointer, the brand ring on focus. Otherwise a `<div>`: nothing for Tab to
// stop on. Not ported from the root: `as` (a link is `to`, a button
// `interactive`), `surface` (the card is the Card), `#trend` (no
// application had one: the meta line says it).
import { computed, inject } from 'vue'
import { routerKey, useLink, type RouteLocationRaw } from 'vue-router'
import Card from './Card.vue'
import { formatCount } from '../number'
import '../styles/tokens.css'
import type { MetricTone, MetricValueSize } from './metric'

const props = withDefaults(defineProps<{
  label?: string
  /** A number is grouped for the locale, null is an em dash; `#value` wins. */
  value?: number | string | null
  tone?: MetricTone
  /** A CSS colour of the card's own for the figure, over the tone's. */
  color?: string
  /** 24px, 28px or 36px for the figure. */
  valueSize?: MetricValueSize
  /** 12px above and below, the parts 6px apart: a grid of small counts. */
  compact?: boolean
  /** The whole card a button that emits `click`. */
  interactive?: boolean
  /** The whole card a link to this route. */
  to?: RouteLocationRaw
}>(), {
  label: '',
  value: undefined,
  tone: 'neutral',
  color: '',
  valueSize: 'small',
  compact: false,
  interactive: false,
  to: undefined,
})
const emit = defineEmits<{ click: [event: MouseEvent] }>()

defineSlots<{
  /** The label, instead of `label`'s words. */
  label?(): unknown
  /** The figure, written by the caller: a unit after it, a signed amount. */
  value?(): unknown
  /** More under the figure: a sparkline, a second line. */
  default?(): unknown
  /** One muted line at the bottom: "+3 this week", "to get later". */
  meta?(): unknown
}>()

// The link is resolved by the router when there is one; without a router
// (a page outside an application) a card with `to` is a plain card.
const router = inject(routerKey, null)
const link = router ? useLink({ to: computed(() => props.to ?? '/') }) : null
const tag = computed(() => (props.to !== undefined && link ? 'a' : props.interactive ? 'button' : 'div'))
const href = computed(() => (tag.value === 'a' ? link!.href.value : undefined))

const classes = computed(() => [
  `ik-metric--${props.tone}`,
  `ik-metric--value-${props.valueSize}`,
  { 'ik-metric--compact': props.compact, 'ik-metric--interactive': tag.value !== 'div' },
])
const style = computed(() => (props.color ? { '--ik-metric-color': props.color } : undefined))
const displayValue = computed(() => (typeof props.value === 'string' ? props.value : formatCount(props.value)))

// A link's navigate leaves modified and middle clicks to the browser and
// skips a click a listener prevented; a plain card emits nothing.
function activate(event: MouseEvent) {
  if (tag.value === 'div') return
  emit('click', event)
  if (tag.value === 'a') void link!.navigate(event)
}
</script>

<style>
.ik-metric {
  --ik-metric-tone: var(--color-text-strong);
  --ik-metric-ink: var(--ik-metric-color, var(--ik-metric-tone));
  --ik-metric-block: var(--ik-card-step);
  --ik-metric-inset: var(--ik-card-inset);
  --ik-metric-gap: 8px;
  --ik-metric-size: 24px;
  display: flex;
  flex-direction: column;
  align-items: stretch;
  gap: var(--ik-metric-gap);
  box-sizing: border-box;
  width: 100%;
  min-width: 0;
  margin: 0;
  padding: var(--ik-metric-block) var(--ik-metric-inset);
  color: var(--color-text);
  font: inherit;
  text-align: left;
}

.ik-metric--brand { --ik-metric-tone: var(--color-brand, var(--color-text-strong)); }
.ik-metric--info { --ik-metric-tone: var(--color-info, var(--ik-tone-info-fallback)); }
.ik-metric--success { --ik-metric-tone: var(--color-success, var(--ik-tone-success-fallback)); }
.ik-metric--warning { --ik-metric-tone: var(--color-warning, var(--ik-tone-warning-fallback)); }
.ik-metric--danger { --ik-metric-tone: var(--color-danger, var(--color-error, var(--ik-tone-danger-fallback))); }

.ik-metric--value-medium { --ik-metric-size: 28px; }
.ik-metric--value-large { --ik-metric-size: 36px; }

.ik-metric--compact {
  --ik-metric-block: 12px;
  --ik-metric-inset: calc(var(--ik-card-inset) - 4px);
  --ik-metric-gap: 6px;
}

/* A link or a button: the card itself, with the Card's frame, lifting a little under the pointer. */
.ik-metric--interactive {
  appearance: none;
  cursor: pointer;
  text-decoration: none;
  transition: border-color .15s ease, background-color .15s ease;
}

@media (hover: hover) and (pointer: fine) {
  .ik-metric--interactive:hover {
    border-color: color-mix(in srgb, var(--ik-metric-ink) 40%, var(--ik-card-border));
    background: color-mix(in srgb, var(--ik-metric-ink) 6%, var(--ik-card-background));
  }
}

.ik-metric--interactive:focus-visible {
  outline: 2px solid color-mix(in srgb, var(--color-brand, var(--color-text-muted)) 55%, transparent);
  outline-offset: 2px;
}

.ik-metric__label {
  display: block;
  min-width: 0;
  overflow: hidden;
  color: var(--color-text-muted);
  font-family: var(--ik-font-mono);
  font-size: 10px;
  font-weight: 700;
  letter-spacing: .14em;
  line-height: 1.3;
  text-overflow: ellipsis;
  text-transform: uppercase;
  white-space: nowrap;
}

.ik-metric__value {
  display: block;
  min-width: 0;
  color: var(--ik-metric-ink);
  font-family: var(--ik-font-mono);
  font-size: var(--ik-metric-size);
  font-weight: 700;
  font-variant-numeric: tabular-nums;
  letter-spacing: -.02em;
  line-height: 1.1;
  overflow-wrap: anywhere;
}

.ik-metric__content {
  display: block;
  min-width: 0;
  color: var(--ik-metric-ink);
}

.ik-metric__meta {
  display: block;
  min-width: 0;
  color: var(--color-text-muted);
  font-size: 12px;
  line-height: 1.35;
}
</style>
