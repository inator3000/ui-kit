<template>
  <component
    :is="tag"
    class="ik-ranked-bar"
    :class="[classes, { 'ik-ranked-bar--link': tag === 'a' }]"
    :style="style"
    :href="tag === 'a' ? href : undefined"
    :aria-labelledby="tag === 'a' ? `${labelId} ${valueId}` : undefined"
    @click="activate"
  >
    <span :id="labelId" class="ik-ranked-bar__label">
      <span v-if="$slots.leading" class="ik-ranked-bar__leading" aria-hidden="true"><slot name="leading" /></span>
      <span class="ik-ranked-bar__name"><slot name="label">{{ label }}</slot></span>
    </span>
    <span
      class="ik-ranked-bar__rail"
      role="meter"
      :aria-labelledby="labelId"
      aria-valuemin="0"
      :aria-valuemax="safeMax"
      :aria-valuenow="shown"
      :aria-valuetext="valueText"
    >
      <span class="ik-ranked-bar__bar" :style="{ width: `${percent}%` }" />
    </span>
    <span :id="valueId" class="ik-ranked-bar__value"><slot name="value">{{ valueText }}</slot></span>
  </component>
</template>

<script setup lang="ts">
// One line of a ranking: a name, a bar as long as its `value` is of `max`
// (the first row's value, so the top one fills the rail), and the figure at
// the end. Classes by how many things, categories by what was spent,
// genres by how many films. The name on the left (13px, one line, cut
// with an ellipsis; `#leading` an 18px glyph or mark before it), the rail
// in the middle (8px tall, rounded, the kit's second surface; the bar in
// `tone`'s colour, brand unless said, or `color`'s, a colour of the row's
// own), the figure on the right (the kit's monospace at 12px bold with
// even digits, right-aligned, never wrapping; `valueLabel` for words
// instead of the grouped number, `#value` for markup). The rail is a
// `meter` named by the label, its value `value` of `max` and its text the
// figure as shown. With `to` the whole row is a link to that route
// (`useLink`, so the one template holds the slots), named by the label and
// the figure, so a screen reader hears "Tripod 30" and not the meter's
// text a second time.
//
// Geometry: three columns, the name 120 to 180px, the rail the rest (80px
// at the least), the figure as wide as its words and 72px at the least (so
// the rails of a ranking line up whatever the figures), 12px between them; on a
// phone (767px and under) the name and the figure share the first line
// and the rail runs the full width 6px under them. Rows that follow each
// other stand 10px apart, so a card's content needs no grid of its own.
import { computed, inject, useId } from 'vue'
import { routerKey, useLink, type RouteLocationRaw } from 'vue-router'
import { formatCount } from '../number'
import '../styles/tokens.css'
import type { MetricTone } from './metric'

const props = withDefaults(defineProps<{
  label?: string
  value: number
  /** What a full rail is: the top row's value. */
  max: number
  /** The figure in words ("$1,240", "12 films"), shown and read, instead of the grouped number. */
  valueLabel?: string
  tone?: MetricTone
  /** A CSS colour of the row's own for the bar, over the tone's. */
  color?: string
  /** The whole row a link to this route. */
  to?: RouteLocationRaw
}>(), {
  label: '',
  valueLabel: '',
  tone: 'brand',
  color: '',
  to: undefined,
})

defineSlots<{
  /** The name, instead of `label`'s words. */
  label?(): unknown
  /** An 18px glyph or mark before the name; decorative. */
  leading?(): unknown
  /** The figure as markup, instead of `valueLabel` or the grouped number. */
  value?(): unknown
}>()
const labelId = useId()
const valueId = useId()

// The link is resolved by the router when there is one; without a router
// (a page outside an application) a row with `to` is a plain row.
const router = inject(routerKey, null)
const link = router ? useLink({ to: computed(() => props.to ?? '/') }) : null
const tag = computed(() => (props.to !== undefined && link ? 'a' : 'div'))
const href = computed(() => (tag.value === 'a' ? link!.href.value : undefined))

const safeValue = computed(() => (Number.isFinite(props.value) ? Math.max(0, props.value) : 0))
const safeMax = computed(() => (Number.isFinite(props.max) && props.max > 0 ? props.max : Math.max(1, safeValue.value)))
const shown = computed(() => Math.min(safeMax.value, safeValue.value))
const percent = computed(() => (shown.value / safeMax.value) * 100)
const valueText = computed(() => props.valueLabel || formatCount(props.value))

const classes = computed(() => `ik-ranked-bar--${props.tone}`)
const style = computed(() => (props.color ? { '--ik-ranked-bar-color': props.color } : undefined))

// A link's navigate leaves modified and middle clicks to the browser and
// skips a click a listener prevented.
function activate(event: MouseEvent) {
  if (tag.value === 'a') void link!.navigate(event)
}
</script>

<style>
.ik-ranked-bar {
  --ik-ranked-bar-tone: var(--color-brand, var(--color-text-muted));
  --ik-ranked-bar-ink: var(--ik-ranked-bar-color, var(--ik-ranked-bar-tone));
  position: relative;
  isolation: isolate;
  display: grid;
  grid-template-columns: minmax(120px, 180px) minmax(80px, 1fr) minmax(72px, auto);
  align-items: center;
  column-gap: 12px;
  min-width: 0;
  color: var(--color-text);
  font-size: 13px;
  line-height: 1.3;
}

.ik-ranked-bar + .ik-ranked-bar {
  margin-top: 10px;
}

.ik-ranked-bar--neutral { --ik-ranked-bar-tone: var(--color-text-muted); }
.ik-ranked-bar--info { --ik-ranked-bar-tone: var(--color-info, var(--ik-tone-info-fallback)); }
.ik-ranked-bar--success { --ik-ranked-bar-tone: var(--color-success, var(--ik-tone-success-fallback)); }
.ik-ranked-bar--warning { --ik-ranked-bar-tone: var(--color-warning, var(--ik-tone-warning-fallback)); }
.ik-ranked-bar--danger { --ik-ranked-bar-tone: var(--color-danger, var(--color-error, var(--ik-tone-danger-fallback))); }

.ik-ranked-bar__label {
  display: flex;
  align-items: center;
  gap: 8px;
  min-width: 0;
}

.ik-ranked-bar__leading {
  display: inline-flex;
  flex: none;
  align-items: center;
  justify-content: center;
  width: 18px;
  height: 18px;
}

.ik-ranked-bar__leading svg {
  width: 100%;
  height: 100%;
}

.ik-ranked-bar__name {
  min-width: 0;
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
}

.ik-ranked-bar__rail {
  display: block;
  height: 8px;
  min-width: 0;
  overflow: hidden;
  border-radius: 999px;
  background: var(--color-surface-2);
}

.ik-ranked-bar__bar {
  display: block;
  height: 100%;
  border-radius: inherit;
  background: var(--ik-ranked-bar-ink);
  opacity: .85;
  transition: width .2s ease;
}

.ik-ranked-bar__value {
  color: var(--color-text);
  font-family: var(--ik-font-mono);
  font-size: 12px;
  font-weight: 700;
  font-variant-numeric: tabular-nums;
  text-align: right;
  white-space: nowrap;
}

/* A link: the row's hover underlay, as a Row's, reaching 8px past its sides and 5px above and below. */
.ik-ranked-bar--link {
  color: inherit;
  text-decoration: none;
  cursor: pointer;
}

.ik-ranked-bar--link::before {
  content: '';
  position: absolute;
  z-index: -1;
  inset: -5px -8px;
  border-radius: 7px;
  background: transparent;
  pointer-events: none;
  transition: background-color .15s ease;
}

@media (hover: hover) and (pointer: fine) {
  .ik-ranked-bar--link:hover::before {
    background: color-mix(in srgb, var(--color-text) 5%, transparent);
  }
}

.ik-ranked-bar--link:focus-visible {
  outline: 2px solid color-mix(in srgb, var(--color-brand, var(--color-text-muted)) 80%, transparent);
  outline-offset: 6px;
  border-radius: 5px;
}

@media (prefers-reduced-motion: reduce) {
  .ik-ranked-bar__bar {
    transition: none;
  }
}

@media (max-width: 767px) {
  .ik-ranked-bar {
    grid-template-columns: minmax(0, 1fr) auto;
    row-gap: 6px;
  }

  .ik-ranked-bar__rail {
    grid-column: 1 / -1;
    grid-row: 2;
  }
}
</style>
