<template>
  <div
    ref="root"
    class="ik-segments"
    :class="{
      'ik-segments--settled': settled,
      'ik-segments--small': size === 'small',
      'ik-segments--crowded': perRow >= 4,
      'ik-segments--fit-content': fit === 'content',
      'ik-segments--disabled': disabled,
      'ik-segments--icon-only': iconsAlone,
    }"
    :style="{ '--ik-segment-count': String(Math.max(options.length, 1)), '--ik-segment-columns': String(perRow) }"
    role="radiogroup"
    :aria-label="ariaLabel"
    :aria-disabled="disabled || undefined"
  >
    <span v-if="thumb" class="ik-segments__thumb" aria-hidden="true" :style="thumb" />
    <button
      v-for="(option, index) in options"
      :key="String(option.value)"
      type="button"
      class="ik-segments__option"
      :class="{ 'ik-segments__option--active': option.value === modelValue, 'ik-segments__option--icon': !!option.icon }"
      :style="option.tone ? { '--ik-segment-tone': option.tone } : undefined"
      :disabled="disabled || option.disabled"
      role="radio"
      :aria-checked="option.value === modelValue"
      :aria-label="option.count !== undefined || badgeOf(option) ? named(option) : iconsAlone && option.icon ? option.label : undefined"
      :title="iconsAlone && option.icon ? named(option) : undefined"
      :tabindex="tabIndex(option, index)"
      :data-segment-index="index"
      @click="select(option)"
      @keydown="onKeydown($event, index)"
    >
      <span v-if="option.icon || (option.tone && option.indicator !== false)" class="ik-segments__indicator" aria-hidden="true">
        <component :is="option.icon" v-if="option.icon" />
        <span v-else class="ik-segments__dot" />
      </span>
      <span v-if="option.count === undefined" class="ik-segments__label">{{ option.label }}</span>
      <span v-else class="ik-segments__counted">
        <span class="ik-segments__shown"><span class="ik-segments__label">{{ option.label }}</span><span class="ik-segments__count" aria-hidden="true">{{ option.count }}</span></span>
        <span class="ik-segments__shown ik-segments__kept" aria-hidden="true"><span>{{ option.label }}</span><span>{{ kept }}</span></span>
      </span>
      <span v-if="badgeOf(option)" class="ik-count-badge ik-segments__badge" :class="{ 'ik-count-badge--corner': iconsAlone && !!option.icon }" aria-hidden="true">{{ badgeOf(option) }}</span>
    </button>
  </div>
</template>

<script setup lang="ts" generic="T extends string | number | null">
// One choice among a few, all shown: a row of segments (or rows of
// `columns`, `phoneColumns` on a phone), the chosen one raised on a thumb
// that slides to it (measured from the chosen segment across and down, so
// it follows `fit: content` widths and another row too; no slide on first show, nor when a
// picker mounted hidden, in a closed Modal or a tab, gets its size). A
// radiogroup for the keyboard (arrows move the choice). `fit`: `equal`
// gives every segment the same width, `content` each its label's width;
// `tone` colours a segment's indicator dot (a status). A segment's `count`
// follows its label 4px after it, in the label's face, muted; the segment
// keeps the width of the label with `countDigits` zeros (3) after it, the
// label and its count centred in it, so a count that changes moves nothing.
// The radio is named "Active, 61". `iconOnly` shows a segment that has an
// icon as that icon alone, on a 36px square (the label kept for screen
// readers, and the segment named and titled by it); `'phone'` does so only
// at a phone's width, a desktop keeps the words. A segment's `badge` (what
// wants attention there) is the Filters button's count badge, in the
// theme's colour, after the label, or on the icon's corner, inside its
// square, when the icon stands alone; the radio
// is named with what it means ("Upcoming, 3 overdue", `badgeLabel`).
import { computed, nextTick, onBeforeUnmount, onMounted, ref, useTemplateRef, watch } from 'vue'
import { IK_MOBILE_BREAKPOINT } from '../constants'
import '../styles/count-badge.css'
import { useMediaQuery } from '../composables/useMediaQuery'
import type { SegmentOption } from './segmentedPicker'

const props = withDefaults(defineProps<{
  modelValue: T
  options: readonly SegmentOption<T>[]
  disabled?: boolean
  ariaLabel?: string
  size?: 'small' | 'medium'
  fit?: 'equal' | 'content'
  /** The digits a segment's `count` has room for: one that changes within them moves nothing. */
  countDigits?: number
  /**
   * Segments with an `icon` shown as the icon alone, each a 36px square
   * named and titled by its label: always (`true`) or at a phone's width
   * (`'phone'`, up to 767px).
   */
  iconOnly?: boolean | 'phone'
  /**
   * Segments to a row, the rest wrapping onto more rows in order: six
   * choices three to a row are two rows. All on one row by default.
   */
  columns?: number
  /**
   * Segments to a row at a phone's width (up to 767px), `columns` (or one
   * row) above it: a choice that fits a desktop's row but not a phone's.
   */
  phoneColumns?: number
}>(), {
  disabled: false,
  ariaLabel: 'Choose an option',
  size: 'medium',
  fit: 'equal',
  countDigits: 3,
  iconOnly: false,
})
const emit = defineEmits<{ 'update:modelValue': [value: T] }>()

const root = useTemplateRef<HTMLDivElement>('root')
const phone = useMediaQuery(`(max-width: ${IK_MOBILE_BREAKPOINT}px)`)
// Whether the icons stand alone now: the one condition for the layout and
// for the segments' names and titles.
const iconsAlone = computed(() => props.iconOnly === true || (props.iconOnly === 'phone' && phone.value))
// Segments to a row now: `phoneColumns` on a phone, else `columns`, else all
// of them; a whole number from one to all.
const perRow = computed(() => {
  const count = Math.max(props.options.length, 1)
  const wanted = (phone.value ? props.phoneColumns : undefined) ?? props.columns ?? count
  return Number.isFinite(wanted) ? Math.min(Math.max(Math.floor(wanted), 1), count) : count
})
/** A segment's badge text now: trimmed; nothing at `0`, `''` or none. */
function badgeOf(option: SegmentOption<T>) {
  const text = option.badge === undefined || option.badge === 0 ? '' : String(option.badge).trim()
  return text === '0' ? '' : text
}
/**
 * A segment's name: its label, then its count and what its badge means
 * (`badgeLabel`, else its figure), each after a comma ("Active, 61";
 * "Upcoming, 3 overdue").
 */
const named = (option: SegmentOption<T>) => {
  const badge = badgeOf(option) ? option.badgeLabel?.trim() || badgeOf(option) : undefined
  return [option.label, option.count, badge].filter(part => part !== undefined).join(', ')
}
const thumb = ref<{ left: string; top: string; width: string; height: string } | null>(null)
// On while the thumb moves with a transition: only after it was placed
// from a layout with a size. A picker measured at 0 (hidden) places the
// thumb again without a slide once it is shown, and goes back to that
// state when hidden again.
const settled = ref(false)

/** The thumb under the chosen segment: its box, from the layout (across and down: on its row). Whether that layout had a size. */
function placeThumb() {
  const element = root.value
  const active = element?.querySelector<HTMLElement>('.ik-segments__option--active')
  if (!element || !active) {
    thumb.value = null
    return false
  }
  thumb.value = {
    left: `${active.offsetLeft}px`,
    top: `${active.offsetTop}px`,
    width: `${active.offsetWidth}px`,
    height: `${active.offsetHeight}px`,
  }
  return active.offsetWidth > 0
}
/** Places the thumb; the first place with a size lands without a slide, from then on the thumb moves. */
function placeAndSettle() {
  const sized = placeThumb()
  if (!sized) settled.value = false
  else if (!settled.value) requestAnimationFrame(() => { if (root.value) settled.value = true })
}
let observer: ResizeObserver | null = null
onMounted(() => {
  placeAndSettle()
  if (typeof ResizeObserver !== 'undefined' && root.value) {
    observer = new ResizeObserver(() => placeAndSettle())
    observer.observe(root.value)
  }
})
onBeforeUnmount(() => observer?.disconnect())
watch(() => [props.modelValue, props.options, props.fit, props.size, iconsAlone.value, perRow.value], () => { void nextTick(placeThumb) }, { deep: true })

// What a counted segment keeps room for: as many zeros (the kit's Inter has
// no tabular figures; a zero is as wide as any) as `countDigits`.
const kept = computed(() => '0'.repeat(Math.max(1, props.countDigits)))

function select(option: SegmentOption<T>) {
  if (props.disabled || option.disabled) return
  emit('update:modelValue', option.value)
}

function tabIndex(option: SegmentOption<T>, index: number) {
  if (props.disabled || option.disabled) return -1
  if (option.value === props.modelValue) return 0
  const hasSelection = props.options.some(item => item.value === props.modelValue && !item.disabled)
  if (hasSelection) return -1
  return props.options.findIndex(item => !item.disabled) === index ? 0 : -1
}

function onKeydown(event: KeyboardEvent, index: number) {
  let direction = ['ArrowRight', 'ArrowDown'].includes(event.key) ? 1 : ['ArrowLeft', 'ArrowUp'].includes(event.key) ? -1 : 0
  let from = index
  if (event.key === 'Home') { from = -1; direction = 1 }
  else if (event.key === 'End') { from = props.options.length; direction = -1 }
  else if (!direction) return
  event.preventDefault()
  for (let offset = 1; offset <= props.options.length; offset += 1) {
    const candidate = (from + direction * offset + props.options.length) % props.options.length
    const option = props.options[candidate]
    if (option && !option.disabled) {
      emit('update:modelValue', option.value)
      void nextTick(() => {
        const root = (event.currentTarget as HTMLElement | null)?.parentElement
        root?.querySelector<HTMLElement>(`[data-segment-index="${candidate}"]`)?.focus()
      })
      return
    }
  }
}
</script>

<style>
.ik-segments {
  position: relative;
  /* The thumb's and the segments' z-indices stay inside: a sticky footer or
     any later overlay still covers the whole picker, labels included. */
  isolation: isolate;
  display: grid;
  grid-template-columns: repeat(var(--ik-segment-columns, var(--ik-segment-count)), minmax(0, 1fr));
  gap: 4px;
  box-sizing: border-box;
  width: 100%;
  padding: 4px;
  border-radius: 10px;
  background: rgba(255, 255, 255, .05);
  box-shadow: inset 0 0 0 1px rgba(255, 255, 255, .065);
}

.ik-segments--fit-content {
  grid-template-columns: repeat(var(--ik-segment-columns, var(--ik-segment-count)), auto);
  width: auto;
}

.ik-segments__option {
  appearance: none;
  position: relative;
  z-index: 1;
  display: flex;
  align-items: center;
  justify-content: center;
  gap: 6px;
  box-sizing: border-box;
  min-width: 0;
  min-height: 28px;
  padding: 4px 8px;
  border: 1px solid transparent;
  border-radius: 7px;
  background: transparent;
  color: var(--color-text-muted);
  font-family: inherit;
  font-size: 13px;
  font-weight: 600;
  letter-spacing: 0;
  line-height: 1.2;
  text-align: center;
  white-space: nowrap;
  cursor: pointer;
  transition: background-color .14s ease, border-color .14s ease, color .14s ease;
}

.ik-segments--small {
  padding: 3px;
  border-radius: 9px;
}

.ik-segments--small .ik-segments__option {
  min-height: 24px;
  padding: 2px 7px;
  border-radius: 6px;
  font-size: 12.5px;
}

@media (hover: hover) and (pointer: fine) {
  .ik-segments__option:not(:disabled):not(.ik-segments__option--active):hover {
    background: rgba(255, 255, 255, .025);
    color: var(--color-text);
  }
}

.ik-segments__option:not(:disabled):not(.ik-segments__option--active):active {
  background: rgba(255, 255, 255, .05);
  color: var(--color-text);
}

.ik-segments__option--active {
  color: var(--ik-segment-tone, var(--color-text-strong));
}

/* The thumb: the raised look, under the chosen segment (the segments paint
   over it), its box the segment's (placeThumb), sliding to it, to another
   row too. */
.ik-segments__thumb {
  position: absolute;
  z-index: 0;
  box-sizing: border-box;
  border: 1px solid var(--color-border);
  border-radius: 7px;
  background: rgba(255, 255, 255, .04);
  pointer-events: none;
}

.ik-segments--settled .ik-segments__thumb {
  transition:
    left .18s cubic-bezier(.32, .72, 0, 1),
    top .18s cubic-bezier(.32, .72, 0, 1),
    width .18s cubic-bezier(.32, .72, 0, 1),
    height .18s cubic-bezier(.32, .72, 0, 1);
}

.ik-segments--small .ik-segments__thumb {
  border-radius: 6px;
}

@media (prefers-reduced-motion: reduce) {
  .ik-segments--settled .ik-segments__thumb {
    transition: none;
  }
}

.ik-segments__option:focus-visible {
  outline: 2px solid color-mix(in srgb, var(--ik-segment-tone, var(--color-brand, var(--color-text-muted))) 62%, transparent);
  outline-offset: -2px;
}

.ik-segments__option:disabled {
  cursor: not-allowed;
  opacity: .58;
}

.ik-segments--disabled {
  background: rgba(255, 255, 255, .015);
  box-shadow: none;
}

.ik-segments__indicator {
  display: inline-flex;
  flex: none;
  align-items: center;
  justify-content: center;
  width: 12px;
  height: 12px;
  color: var(--ik-segment-tone, currentColor);
}

.ik-segments__indicator svg {
  width: 100%;
  height: 100%;
}

.ik-segments__dot {
  width: 5px;
  height: 5px;
  border-radius: 999px;
  background: var(--ik-segment-tone, currentColor);
}

.ik-segments__label {
  min-width: 0;
  overflow: hidden;
  text-overflow: ellipsis;
}

/* A label with its count: the shown pair centred over a hidden one with
   the kept zeros, which gives the segment its width. */
.ik-segments__counted {
  display: inline-grid;
  min-width: 0;
  max-width: 100%;
}

.ik-segments__shown {
  display: flex;
  grid-area: 1 / 1;
  justify-self: center;
  align-items: baseline;
  gap: 4px;
  min-width: 0;
  max-width: 100%;
}

.ik-segments__kept {
  visibility: hidden;
}

/* The count: the label's face, a little smaller, muted. */
.ik-segments__count,
.ik-segments__kept > :last-child {
  flex: none;
  color: var(--color-text-dim);
  font-size: .88em;
  font-variant-numeric: tabular-nums;
  font-weight: 500;
  white-space: nowrap;
}

.ik-segments__option--active .ik-segments__count {
  color: var(--color-text-muted);
}

/* The badge: the Filters button's count (styles/count-badge.css), a pill
   in the theme's colour with its figure in `--color-brand-fg`, after the
   label; the label gives way first. */
.ik-segments__badge {
  flex: none;
  max-width: 34px;
  overflow: hidden;
  white-space: nowrap;
}

/* Icons alone (always, or on a phone: `iconsAlone`): each such segment a
   36px square, the picker as tall as a control beside it (no inset; the
   thumb is the chosen segment), the label and any count kept for screen
   readers only, and in the segment's title. */
.ik-segments--icon-only {
  grid-template-columns: repeat(var(--ik-segment-columns, var(--ik-segment-count)), auto);
  gap: 0;
  width: auto;
  padding: 0;
}

.ik-segments--icon-only .ik-segments__option {
  min-height: 36px;
  border-radius: 9px;
}

.ik-segments--icon-only .ik-segments__option--icon {
  width: 36px;
  padding: 0;
}

.ik-segments--icon-only .ik-segments__option--icon .ik-segments__indicator {
  width: 16px;
  height: 16px;
}

/* An icon alone carries its badge on its top right corner, as the tab bar's
   icons do, inside the square: nothing past the picker's box for a card or
   a toolbar to clip (-1px: over the segment's transparent border, to its
   outer corner). Like the tab bar's, it has a 2px ring in the colour behind
   the picker (the card's it sits on, else the canvas), so the icon's edge
   reads under it; where an ancestor clips, it clips only that ring. */
.ik-segments--icon-only .ik-segments__option--icon .ik-segments__badge {
  position: absolute;
  top: -1px;
  right: -1px;
  box-shadow: 0 0 0 2px var(--ik-card-background, var(--color-surface-0, #131316));
}

.ik-segments--icon-only .ik-segments__option--icon .ik-segments__label,
.ik-segments--icon-only .ik-segments__option--icon .ik-segments__counted {
  position: absolute;
  width: 1px;
  height: 1px;
  overflow: hidden;
  clip-path: inset(50%);
  white-space: nowrap;
}

.ik-segments--icon-only .ik-segments__thumb {
  border-radius: 9px;
}

/* Four or more segments to a row on a narrow phone: a little denser. A
   picker on more rows counts the segments of a row, not all of them. */
@media (max-width: 520px) {
  .ik-segments--crowded .ik-segments__option {
    gap: 4px;
    padding-inline: 3px;
    font-size: 12px;
  }
}
</style>
