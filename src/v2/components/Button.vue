<template>
  <RouterLink v-if="to !== undefined" v-slot="{ href, navigate }" :to="to" custom>
    <a
      class="ik-button"
      :class="classes"
      :href="inert ? undefined : href"
      :role="inert ? 'link' : undefined"
      :aria-disabled="inert || undefined"
      :aria-label="ariaLabel || undefined"
      :aria-busy="loading || undefined"
      @click="follow($event, navigate)"
    >
      <span v-if="loading" class="ik-button__spinner" aria-hidden="true" />
      <span v-else-if="slots.icon" class="ik-button__icon" aria-hidden="true"><slot name="icon" /></span>
      <span v-if="!iconOnly" class="ik-button__label"><slot /></span>
    </a>
  </RouterLink>
  <a
    v-else-if="href !== undefined"
    class="ik-button"
    :class="classes"
    :href="inert ? undefined : href"
    :role="inert ? 'link' : undefined"
    :target="newTab ? '_blank' : undefined"
    :rel="rel"
    :aria-disabled="inert || undefined"
    :aria-label="ariaLabel || undefined"
    :aria-busy="loading || undefined"
    @click="followHref"
  >
    <span v-if="loading" class="ik-button__spinner" aria-hidden="true" />
    <span v-else-if="slots.icon" class="ik-button__icon" aria-hidden="true"><slot name="icon" /></span>
    <span v-if="!iconOnly" class="ik-button__label"><slot /></span>
  </a>
  <button
    v-else
    class="ik-button"
    :class="classes"
    :type="type"
    :disabled="inert"
    :aria-label="ariaLabel || undefined"
    :aria-busy="loading || undefined"
    @click="emit('click', $event)"
  >
    <span v-if="loading" class="ik-button__spinner" aria-hidden="true" />
    <span v-else-if="slots.icon" class="ik-button__icon" aria-hidden="true"><slot name="icon" /></span>
    <span v-if="!iconOnly" class="ik-button__label"><slot /></span>
  </button>
</template>

<script setup lang="ts">
// A button, or a link that looks like one: `to` a route, `href` an
// address (`newTab`, `nofollow`).
//
// Which look to give it; a button in a row keeps a frame unless it is
// secondary there:
// - `primary` (the brand colour): one per surface, the main action of a
//   dialog or a form (Save, Add thing, Sign in).
// - `soft` (a faint frame): the main action of a row or a card that changes
//   or adds something (Change, Change password, Link, Add, Generate token).
//   At most one in a row.
// - `quiet` (a thin frame and no fill at rest; an action shown as its icon
//   alone has neither): whatever is secondary beside a row's soft (or
//   primary) button, and an action shown as its icon alone.
// - `ghost` (no frame and no fill at rest, a quiet button's fill under the
//   pointer and while pressed or open): a text-like trigger that stands in
//   a heading or a bar, not beside a row's action: a saved search's
//   "Custom search ▾" over a list, a selection bar's "Select all 214", the
//   settings nav's Workspace switcher. The rule: quiet (framed) for an
//   action in a row or a card, ghost (frameless) for an inline trigger in
//   a heading or a toolbar. A ghost is exactly a quiet button's size, so
//   one swapped for the other moves nothing.
// - A destructive action in a row (Remove, Unlink, Sign out, Revoke, Delete)
//   is always `quiet` with `tone="danger"`. One that cannot be undone asks
//   first (a `ConfirmDialog`, or a dialog of its own); one with an easy way
//   back (a picture another upload restores) does not.
// A dialog's own confirming button for such an action is its `primary` in
// the danger tone. A settings list's bulk actions (`SettingsListTools`'
// `#bulk`, while rows are picked) are not a row's: they keep their own looks
// (Revoke N, Remove N and Delete N primary in the danger tone, Disable N
// soft), each asking first.
//
// `tone="danger"` colours a soft, quiet or ghost button red on hover and
// while pressed, and a primary one red at rest. The rendered element carries
// its look as `ik-button--{primary|soft|quiet|ghost}` and
// `ik-button--{neutral|danger}`.
// `loading` shows a spinner in the
// icon's place and makes the button inert; its width keeps the label's.
// Without a `variant` a button is `soft`, and one shown as its icon alone
// in a `PageHeader`'s actions `quiet`. A quiet or ghost button is filled a
// little under the pointer and more while pressed, or while the menu it opens is
// open (`aria-haspopup` with `aria-expanded="true"`). Every look shows a
// press: while held, a firmer fill and frame than under the pointer, and the
// button sinks to 97% (not with reduced motion: then the fill alone).
// `shape="round"` puts it on a full radius: a ⋮ or a glyph on a round disc
// whose hover, press and focus ring are round too.
import { computed, inject, useSlots } from 'vue'
import { PAGE_HEADER_ACTIONS } from './pageHeader'
import { RouterLink, type RouteLocationRaw } from 'vue-router'
import '../styles/tokens.css'

const props = withDefaults(defineProps<{
  variant?: 'primary' | 'soft' | 'quiet' | 'ghost'
  tone?: 'neutral' | 'danger'
  /**
   * 28px, 32px or 36px tall; a modal's footer sets `large`, a phone sheet's 44px.
   * `toolbar` is 30px on an 8px radius, beside a small SearchInput or SegmentedPicker.
   */
  size?: 'small' | 'toolbar' | 'medium' | 'large'
  disabled?: boolean
  loading?: boolean
  type?: 'button' | 'submit' | 'reset'
  /** The name of a button that shows only its icon; on a button with text it must start with that text. */
  ariaLabel?: string
  iconOnly?: boolean
  /** A link to this route with the button's look; inert while `disabled` or `loading`. */
  to?: RouteLocationRaw
  /**
   * A plain link to this address (another site, a file) with the button's
   * look, when there is no `to`; inert while `disabled` or `loading`. The kit
   * does not judge the address: an application lets through only what it
   * means to open (an `http(s)` URL it checked).
   */
  href?: string
  /** With `href`: opens in a new tab, always with `rel="noopener noreferrer"`. */
  newTab?: boolean
  /** With `href`: `rel` adds `nofollow` (a link the site does not vouch for). */
  nofollow?: boolean
  /** `round`: a full radius (an icon-only button on a disc); the fill, press and focus ring follow it. */
  shape?: 'default' | 'round'
}>(), {
  variant: undefined,
  tone: 'neutral',
  size: 'medium',
  disabled: false,
  loading: false,
  type: 'button',
  ariaLabel: '',
  iconOnly: false,
  to: undefined,
  href: undefined,
  newTab: false,
  nofollow: false,
  shape: 'default',
})
const emit = defineEmits<{ click: [event: MouseEvent] }>()
const slots = useSlots()

const inHeaderActions = inject(PAGE_HEADER_ACTIONS, false)
const variant = computed(() => props.variant ?? (inHeaderActions && props.iconOnly ? 'quiet' : 'soft'))
const inert = computed(() => props.disabled || props.loading)
const classes = computed(() => [
  `ik-button--${variant.value}`,
  `ik-button--${props.tone}`,
  `ik-button--${props.size}`,
  { 'ik-button--icon-only': props.iconOnly, 'ik-button--loading': props.loading, 'ik-button--round': props.shape === 'round' },
])

// A new tab never gets `window.opener` nor this page's address.
const rel = computed(() => {
  const words = [...(props.newTab ? ['noopener', 'noreferrer'] : []), ...(props.nofollow ? ['nofollow'] : [])]
  return words.length ? words.join(' ') : undefined
})

function followHref(event: MouseEvent) {
  if (inert.value) {
    event.preventDefault()
    return
  }
  emit('click', event)
}

// RouterLink's navigate leaves modified and middle clicks to the browser
// and skips a click a listener prevented.
function follow(event: MouseEvent, navigate: (event: MouseEvent) => unknown) {
  if (inert.value) {
    event.preventDefault()
    return
  }
  emit('click', event)
  void navigate(event)
}
</script>

<style>
.ik-button {
  --ik-button-height: 32px;
  --ik-button-padding: 11px;
  --ik-button-font: 14px;
  --ik-button-radius: 7px;
  --ik-button-danger: var(--color-danger, var(--color-error, var(--ik-tone-danger-fallback)));
  --ik-button-focus: var(--color-brand, var(--color-text-muted));
  appearance: none;
  display: inline-flex;
  align-items: center;
  justify-content: center;
  gap: 7px;
  box-sizing: border-box;
  min-width: 0;
  height: var(--ik-button-height);
  padding: 0 var(--ik-button-padding);
  border: 1px solid transparent;
  border-radius: var(--ik-button-radius);
  background: transparent;
  color: var(--color-text-strong);
  font-family: inherit;
  font-size: var(--ik-button-font);
  font-weight: 700;
  letter-spacing: 0;
  line-height: 1.15;
  text-decoration: none;
  white-space: nowrap;
  cursor: pointer;
  user-select: none;
  transition: border-color .15s, background-color .15s, color .15s, opacity .15s, transform .08s ease-out;
}

/* Pressed, any look: it sinks a little (the fills are each look's own, below). */
.ik-button:active:not(:disabled, [aria-disabled="true"]) {
  transform: scale(.97);
}

@media (prefers-reduced-motion: reduce) {
  .ik-button:active:not(:disabled, [aria-disabled="true"]) {
    transform: none;
  }
}

.ik-button--small {
  --ik-button-height: 28px;
  --ik-button-padding: 8px;
  --ik-button-font: 13px;
  gap: 5px;
}

/* A toolbar's row: as tall as a small SearchInput and SegmentedPicker, on their radius. */
.ik-button--toolbar {
  --ik-button-height: 30px;
  --ik-button-padding: 9px;
  --ik-button-font: 13px;
  --ik-button-radius: 8px;
  gap: 5px;
}

.ik-button--large {
  --ik-button-height: 36px;
  --ik-button-padding: 13px;
  --ik-button-radius: 8px;
}

/* After the sizes, which set their own radius: round is round at any size. */
.ik-button--round {
  --ik-button-radius: 999px;
}

.ik-button--icon-only {
  width: var(--ik-button-height);
  padding: 0;
}

.ik-button:focus-visible {
  outline: 2px solid color-mix(in srgb, var(--ik-button-focus) 80%, transparent);
  outline-offset: 2px;
}

.ik-button:is(:disabled, [aria-disabled="true"]) {
  cursor: not-allowed;
  opacity: .48;
}

/* soft: a faint frame on a faint fill. */
.ik-button--soft {
  border-color: rgba(255, 255, 255, .1);
  background: rgba(255, 255, 255, .045);
}

/* quiet: a thin frame and no fill, so a Remove beside a row's main action
   reads as a button before the pointer reaches it rather than as bold text
   on the card. The frame is the kit's --color-border-strong, the line made
   to show on the surface it sits on: about 1.6:1 on a card (surface-1), a
   modal or a popup, against the card's own border at about 1.2:1. Not
   3:1: the label (4.5:1 or more) is what names the control, so WCAG 1.4.11
   asks nothing of the frame, and a 3:1 grey line would outweigh the soft
   frame (about 1.35:1) and the primary tint beside it, the opposite of
   quiet. It stays under the pointer and while pressed, so the button keeps
   its size; the hover and press tints go over it. An action shown as its
   icon alone (a ⋮, a Move in a PageHeader) keeps no frame: the glyph reads
   as a control already, and a frame on every row's ⋮ would be noise. */
.ik-button--quiet:not(.ik-button--icon-only) {
  border-color: var(--color-border-strong, rgba(255, 255, 255, .16));
}

/* ghost: a quiet button without its frame (the quiet look before 2.17.0),
   for a trigger that is part of a heading or a bar: no frame and no fill
   at rest, the label reading as the line's own text. Its border stays,
   transparent, so it is a quiet button's size; the hover, press and open
   fills below are quiet's. */
.ik-button--ghost {
  border-color: transparent;
  background: transparent;
}

/* primary: the brand colour, tinted at rest and filled under the pointer.
   The tint is the brand at 12% over whatever the button sits on (a card, a
   modal, the canvas), not over the card's colour wherever it is. */
.ik-button--primary {
  border-color: color-mix(in srgb, var(--color-brand, var(--color-text-muted)) 52%, transparent);
  background: color-mix(in srgb, var(--color-brand, var(--color-text-muted)) 12%, transparent);
  color: var(--color-brand, var(--color-text-muted));
}

/* The label at 4.5:1 or more on that tint, over every surface: a darker brand
   (todoinator's clay, deviceinator's red) is lightened as far as it takes, any
   other stays the brand itself. */
@supports (color: oklch(from red l c h)) {
  .ik-button--primary {
    color: oklch(from var(--color-brand, var(--color-text-muted)) max(l, .705) c h);
  }
}

/* Disabled, red or not: grey, so "Revoke 0" does not look like it would revoke. */
.ik-button--primary:is(:disabled, [aria-disabled="true"]),
.ik-button--primary.ik-button--danger:is(:disabled, [aria-disabled="true"]) {
  border-color: color-mix(in srgb, var(--color-text-disabled, #66666d) 32%, transparent);
  background: color-mix(in srgb, var(--color-text-disabled, #66666d) 10%, transparent);
  color: var(--color-text-disabled, #66666d);
  opacity: 1;
}

/* danger: a primary button is red at rest (a Delete is what the dialog is for). */
.ik-button--primary.ik-button--danger {
  --ik-button-focus: var(--ik-button-danger);
  border-color: color-mix(in srgb, var(--ik-button-danger) 42%, transparent);
  background: color-mix(in srgb, var(--ik-button-danger) 10%, transparent);
  color: var(--ik-button-danger);
}

.ik-button--soft.ik-button--danger,
.ik-button--quiet.ik-button--danger,
.ik-button--ghost.ik-button--danger {
  --ik-button-focus: var(--ik-button-danger);
}

@media (hover: hover) and (pointer: fine) {
  .ik-button--soft:hover:not(:disabled, [aria-disabled="true"]) {
    border-color: rgba(255, 255, 255, .18);
    background: rgba(255, 255, 255, .075);
  }

  .ik-button--quiet:hover:not(:disabled, [aria-disabled="true"]),
  .ik-button--ghost:hover:not(:disabled, [aria-disabled="true"]) {
    background: rgba(255, 255, 255, .055);
  }

  .ik-button--primary:hover:not(:disabled, [aria-disabled="true"]) {
    border-color: var(--color-brand, var(--color-text-muted));
    background: var(--color-brand, var(--color-text-muted));
    color: var(--color-brand-fg, #1a1207);
  }

  .ik-button--primary.ik-button--danger:hover:not(:disabled, [aria-disabled="true"]) {
    border-color: color-mix(in srgb, var(--ik-button-danger) 62%, transparent);
    background: color-mix(in srgb, var(--ik-button-danger) 17%, transparent);
    color: var(--ik-button-danger);
  }

  .ik-button--soft.ik-button--danger:hover:not(:disabled, [aria-disabled="true"]) {
    border-color: color-mix(in srgb, var(--ik-button-danger) 56%, transparent);
    background: color-mix(in srgb, var(--ik-button-danger) 13%, transparent);
    color: var(--ik-button-danger);
  }

  .ik-button--quiet.ik-button--danger:hover:not(:disabled, [aria-disabled="true"]),
  .ik-button--ghost.ik-button--danger:hover:not(:disabled, [aria-disabled="true"]) {
    background: color-mix(in srgb, var(--ik-button-danger) 13%, transparent);
    color: var(--ik-button-danger);
  }

  /* Its frame takes the red as well, so no grey line rings the red tint. */
  .ik-button--quiet.ik-button--danger:not(.ik-button--icon-only):hover:not(:disabled, [aria-disabled="true"]) {
    border-color: color-mix(in srgb, var(--ik-button-danger) 42%, transparent);
  }
}

/* primary, pressed: the brand a shade darker than its hover (after the
   hover rules, which would otherwise win while the pointer is on it). */
.ik-button--primary:active:not(:disabled, [aria-disabled="true"]) {
  border-color: color-mix(in oklab, var(--color-brand, var(--color-text-muted)), black 10%);
  background: color-mix(in oklab, var(--color-brand, var(--color-text-muted)), black 10%);
  color: var(--color-brand-fg, #1a1207);
}

/* A red primary pressed: firmer than its hover. */
.ik-button--primary.ik-button--danger:active:not(:disabled, [aria-disabled="true"]) {
  border-color: color-mix(in srgb, var(--ik-button-danger) 70%, transparent);
  background: color-mix(in srgb, var(--ik-button-danger) 22%, transparent);
  color: var(--ik-button-danger);
}

/* quiet or ghost, pressed, or with its menu open: a firmer fill than under
   the pointer (after the hover, which it outweighs while both hold). */
.ik-button--quiet:active:not(:disabled, [aria-disabled="true"]),
.ik-button--quiet[aria-haspopup][aria-expanded="true"]:not(:disabled, [aria-disabled="true"]),
.ik-button--ghost:active:not(:disabled, [aria-disabled="true"]),
.ik-button--ghost[aria-haspopup][aria-expanded="true"]:not(:disabled, [aria-disabled="true"]) {
  background: rgba(255, 255, 255, .1);
}

/* soft, pressed or with its menu open: a firmer frame and fill than its hover. */
.ik-button--soft:active:not(:disabled, [aria-disabled="true"]),
.ik-button--soft[aria-haspopup][aria-expanded="true"]:not(:disabled, [aria-disabled="true"]) {
  border-color: rgba(255, 255, 255, .26);
  background: rgba(255, 255, 255, .12);
}

/* A red soft, quiet or ghost one pressed: the red a step past its hover. */
.ik-button--soft.ik-button--danger:active:not(:disabled, [aria-disabled="true"]) {
  border-color: color-mix(in srgb, var(--ik-button-danger) 72%, transparent);
  background: color-mix(in srgb, var(--ik-button-danger) 22%, transparent);
  color: var(--ik-button-danger);
}

.ik-button--quiet.ik-button--danger:active:not(:disabled, [aria-disabled="true"]),
.ik-button--ghost.ik-button--danger:active:not(:disabled, [aria-disabled="true"]) {
  background: color-mix(in srgb, var(--ik-button-danger) 22%, transparent);
  color: var(--ik-button-danger);
}

.ik-button--quiet.ik-button--danger:not(.ik-button--icon-only):active:not(:disabled, [aria-disabled="true"]) {
  border-color: color-mix(in srgb, var(--ik-button-danger) 56%, transparent);
}

/* A 16px box; what the slot holds sits in its middle. A bare <svg> fills
   it; an app's `Icon` is 1em of the button's type (14px) and would sit in
   its top left corner, a pixel up and left of the button's middle. */
.ik-button__icon {
  display: inline-flex;
  flex: none;
  align-items: center;
  justify-content: center;
  width: 16px;
  height: 16px;
}

.ik-button__icon svg {
  width: 100%;
  height: 100%;
}

.ik-button__label {
  min-width: 0;
  overflow: hidden;
  text-overflow: ellipsis;
}

.ik-button__spinner {
  flex: none;
  width: 13px;
  height: 13px;
  border: 2px solid currentColor;
  border-right-color: transparent;
  border-radius: 999px;
  animation: ik-button-spin .8s linear infinite;
}

@keyframes ik-button-spin {
  to { transform: rotate(360deg); }
}
</style>
