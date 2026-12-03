<template>
  <header
    ref="header"
    class="ik-page-header"
    :class="{ 'ik-page-header--eyebrow': eyebrow, 'ik-page-header--corner': corner }"
    :style="headerStyle"
  >
    <div ref="copy" class="ik-page-header__copy">
      <p v-if="eyebrow" class="ik-page-header__eyebrow">{{ eyebrow }}</p>
      <h1 ref="titleBox" class="ik-page-header__title" :class="{ 'ik-page-header__title--break': corner && longWord }"><slot name="title">{{ title }}</slot></h1>
      <p v-if="description || $slots.description || reserveDescription" class="ik-page-header__description">
        <slot name="description">
          <template v-if="description">{{ description }}</template>
          <span v-else aria-hidden="true">&nbsp;</span>
        </slot>
      </p>
      <div v-if="$slots.meta" class="ik-page-header__meta">
        <slot name="meta" />
      </div>
    </div>
    <div v-if="$slots.actions" ref="actionsBox" class="ik-page-header__actions">
      <PageHeaderActions :actions="$slots.actions" :menu="ActionMenu" />
    </div>
  </header>
</template>

<script setup lang="ts">
// A page's header: the page's name as its one `<h1>`, and beside it what
// the page can do. The copy at the left, 14px in from a 3px brand bar: an
// `eyebrow` (the kind of thing the page is: "Class"; 12px monospace
// capitals, 6px above the title), the title (25px bold on a 28px line, which
// breaks anywhere, so a login or an e-mail used as a title wraps rather than
// runs off a phone), the `description` (14px muted, 7px under it, no wider
// than 680px), and `#meta` (chips, a path; a wrapping row 8px under that).
// The bar is 30px tall on the title's line, 48px when it covers the eyebrow
// as well.
//
// `#actions` is rendered once, at the top right, in a 28px box on the
// header's first line (a 32px `Button` overhangs it 2px above and below, a
// `CardAction` fits): the title's line, or with an eyebrow the eyebrow's
// line and the 16px under it, so the actions stand at the same height on
// every page whether it has an eyebrow or not; the copy keeps the smaller of 55% of the width and
// its own natural width (what its longest line takes unwrapped: the
// title, the description up to its 680px, the meta row), and actions that
// need more drop under the copy, still at the right end, 12px below it: on
// a phone a ⋮ and a toggle stay on the line of a short title ("Things"), a
// "Save changes" and a ⋮ beside a long name drop under it, and so does a
// ⋮ beside a name that fills the line. CSS cannot compare a flex item's
// natural width with the room it has, so a `ResizeObserver` measures the
// copy as the header resizes, as the title, description or meta row
// changes height (what they do when their words change inside a child
// component, or the kit's font arrives and they wrap), on each render
// (a new title) and once the fonts are loaded, and hands it to the sheet
// as `--ik-page-header-copy`; without an observer (a server, an old
// browser) the floor is the 55%. The root's `#mobile-actions`
// (a second set, rendered as well and hidden by width) is not ported: one
// set, one DOM; a control for the phone only is `v-if="isPhone"`
// (`useMediaQuery`). The page's primary action is a `PageAction` in
// `#actions`: a button here on a desktop, a floating one on a phone; when
// it is the only action, the box holds nothing on a phone (the anchor it
// leaves behind is hidden) and folds away, so the title keeps the whole
// width.
//
// A page whose description comes and goes (a count not loaded yet, a spend
// on one tab only) sets `reserveDescription`: the line is there with no
// words as well, as tall as one line of them, so the header keeps its
// height and what stands under it does not move. The blank is a no-break
// space hidden from a screen reader, which reads nothing there. Off by
// default: a page without a description has no line under its title.
//
// An icon-only `Button` in `#actions` (a Move, an Edit) and an
// `ActionMenu`'s ⋮ are `quiet` there by default: no frame or fill at rest,
// the same 32px box on the primary action's line, a faint fill under the
// pointer, a firmer one pressed and while the menu is open, the focus ring
// as on any button. A `variant` given on the button keeps it; a labelled
// menu ("Export") is soft as anywhere. A kit `ActionMenu` among the
// actions is moved after the rest, so the ⋮ is in the corner after the
// primary action wherever it is declared (and comes last to Tab as well).
// Only one at the slot's top level: a menu in a component of the
// application's own, a `v-for`, a `<template v-if>` of several actions or
// a slot an application forwards keeps its place, so declare it last
// there. A `Modal` (or another kit dialog) declared among the actions is
// not part of the row: its buttons look as in any dialog.
import { computed, onBeforeUnmount, onMounted, onUpdated, ref, useTemplateRef } from 'vue'
import ActionMenu from './ActionMenu.vue'
import { PageHeaderActions } from './pageHeader'

const props = withDefaults(defineProps<{
  title?: string
  /** Above the title in small capitals: the kind of thing the page is. */
  eyebrow?: string
  /** One or two lines under the title, muted: what the page is for, a count. */
  description?: string
  /**
   * Keep the description's line, one line tall, while `description` is
   * empty, so the header does not change height when it comes and goes.
   */
  reserveDescription?: boolean
  /**
   * Where `#actions` stand. `auto` (the default): beside the copy while it
   * keeps its floor, under it, right-aligned, when they need more. `corner`:
   * always at the top right, on the first line, at every width; the copy
   * runs around them (the eyebrow and the title's first line beside them,
   * cut or wrapped there, the rest under them across the whole width).
   */
  actionsPlacement?: 'auto' | 'corner'
}>(), {
  title: '',
  eyebrow: '',
  description: '',
  reserveDescription: false,
  actionsPlacement: 'auto',
})

defineSlots<{
  /** The title's words, for a part of them in a colour or on one line (a login). */
  title?(): unknown
  /** The description's words, for a part of them styled. */
  description?(): unknown
  /** Chips, a path, a state: a wrapping row under the description. */
  meta?(): unknown
  /** What the page can do: `Button`s, a `PageAction`, a menu; rendered once. */
  actions?(): unknown
}>()

const header = useTemplateRef<HTMLElement>('header')
const copy = useTemplateRef<HTMLElement>('copy')
const actionsBox = useTemplateRef<HTMLElement>('actionsBox')
const titleBox = useTemplateRef<HTMLElement>('titleBox')
/** The copy's natural width in px, measured; null until it is (the floor is then 55%). */
const copyWidth = ref<number | null>(null)
/** The actions' width in px, measured for `corner`; null until it is. */
const actionsWidth = ref<number | null>(null)
/** In the corner: the title has a word longer than the whole line (an e-mail), so it breaks anywhere. */
const longWord = ref(false)
// In the corner once the actions' width is known: the copy keeps that much
// clear beside its first line. Until then (a server, no observer) the
// actions are placed as `auto` places them, never over the title.
const corner = computed(() => props.actionsPlacement === 'corner' && actionsWidth.value !== null)
const headerStyle = computed(() => {
  const style: Record<string, string> = {}
  if (copyWidth.value !== null) style['--ik-page-header-copy'] = `${copyWidth.value}px`
  // The actions and the 16px column gap before them; nothing for an empty box (a lone PageAction on a phone).
  if (corner.value) style['--ik-page-header-corner'] = actionsWidth.value ? `${actionsWidth.value + 16}px` : '0px'
  return style
})

// The actions box is as wide as its content where it stands (beside the
// copy, under it or in the corner), so one read serves every placement.
// Beside the corner a title that breaks anywhere splits a word that would
// fit whole under it ("Chameleon" at its "n"), so there the title breaks
// only between words, unless one word is wider than the whole line: read
// with breaks between words only, the title is then wider than its box.
// From the observer both land on the next frame, as the copy's width does:
// the title rewraps around them and the header changes height, a change of
// the observer's own making.
let pendingActions: number | undefined
function measureActions(deferred = false) {
  if (props.actionsPlacement !== 'corner') return
  const element = actionsBox.value
  const width = element ? Math.ceil(element.getBoundingClientRect().width) : 0
  const title = titleBox.value
  let long = false
  if (title) {
    const previous = title.style.overflowWrap
    title.style.overflowWrap = 'normal'
    long = title.scrollWidth > title.clientWidth + 1
    title.style.overflowWrap = previous
  }
  if (pendingActions !== undefined) {
    cancelAnimationFrame(pendingActions)
    pendingActions = undefined
  }
  if (width === actionsWidth.value && long === longWord.value) return
  const land = () => {
    actionsWidth.value = width
    longWord.value = long
  }
  if (!deferred) {
    land()
    return
  }
  pendingActions = requestAnimationFrame(() => {
    pendingActions = undefined
    land()
  })
}

// The copy's max-content width: measured with the copy taken out of the
// row's arithmetic for the length of one layout read (its own size, no
// floor), then put back. Two layouts on a resize or a new title; nothing
// on a scroll. The style swap leaves the header as it was, but a new width
// does not: the actions drop or rise, and the header changes height. Done
// inside the observer's callback that is a change of its own making in the
// same frame, which the browser reports ("ResizeObserver loop completed
// with undelivered notifications"), so from the observer the width lands
// on the next frame (`deferred`); from mount, a render or the fonts it
// lands at once.
let pending: number | undefined
function measure(deferred = false) {
  const element = copy.value
  if (!element) return
  const style = element.style
  const previous = style.cssText
  style.cssText = `${previous};flex:0 0 auto;min-width:0;width:max-content;max-width:none`
  const width = Math.ceil(element.getBoundingClientRect().width)
  style.cssText = previous
  if (pending !== undefined) {
    cancelAnimationFrame(pending)
    pending = undefined
  }
  if (width === copyWidth.value) return
  if (!deferred) {
    copyWidth.value = width
    return
  }
  pending = requestAnimationFrame(() => {
    pending = undefined
    copyWidth.value = width
  })
}

let observer: ResizeObserver | null = null
// The copy's parts as well as the header: the copy is a flex item of a
// fixed share, so words that change inside a child component, or glyphs
// that widen as the kit's font arrives (`font-display: swap`), move
// nothing until a part wraps and grows taller; that growth is seen here.
// Observing an element twice is a no-op; one removed is dropped.
function observe() {
  if (!observer || !header.value) return
  observer.observe(header.value)
  for (const part of copy.value?.children ?? []) observer.observe(part)
  // A control that changes its words ("Connect" to "Disconnect") changes the corner's width.
  if (actionsBox.value && props.actionsPlacement === 'corner') observer.observe(actionsBox.value)
}
const fonts = typeof document !== 'undefined' ? document.fonts : undefined
onMounted(() => {
  if (typeof ResizeObserver === 'undefined' || !header.value) return
  observer = new ResizeObserver(() => {
    measureActions(true)
    measure(true)
  })
  observe()
  measureActions()
  measure()
  // The first measure may be in the fallback face: once more in the kit's own.
  fonts?.ready.then(() => { if (observer) measure() })
  fonts?.addEventListener?.('loadingdone', onFonts)
})
function onFonts() {
  measure()
}
// A new title or description changes the natural width without resizing the header.
onUpdated(() => {
  if (!observer) return
  observe()
  measureActions()
  measure()
})
onBeforeUnmount(() => {
  observer?.disconnect()
  observer = null
  if (pending !== undefined) cancelAnimationFrame(pending)
  pending = undefined
  if (pendingActions !== undefined) cancelAnimationFrame(pendingActions)
  pendingActions = undefined
  fonts?.removeEventListener?.('loadingdone', onFonts)
})
</script>

<style>
.ik-page-header {
  /* The title's line: 25px type, and the box the actions centre on. */
  --ik-page-header-line: 28px;
  position: relative;
  display: flex;
  flex-wrap: wrap;
  align-items: flex-start;
  gap: 12px 16px;
  min-width: 0;
}

/* The brand bar, on the title's line (1px over it at each end). */
.ik-page-header::before {
  content: '';
  position: absolute;
  top: -1px;
  left: 0;
  width: 3px;
  height: 30px;
  border-radius: 999px;
  background: var(--color-brand, var(--color-text-muted));
}

/* Over the eyebrow (12px) and its 6px gap as well. */
.ik-page-header--eyebrow::before {
  height: 48px;
}

/* The copy's first line, 6px above the title; beside the actions. */
.ik-page-header__eyebrow {
  margin: 0 0 6px;
  color: var(--color-brand, var(--color-text-muted));
  font-family: var(--ik-font-mono, 'JetBrains Mono', ui-monospace, Menlo, monospace);
  font-size: 12px;
  font-weight: 700;
  line-height: 12px;
  letter-spacing: .14em;
  text-transform: uppercase;
}

/* The floor: 55% of the width, or the copy's natural width when that is
   less (measured by the component; without it, the 55%). Actions wider
   than what is left drop under it. */
.ik-page-header__copy {
  flex: 1 1 0;
  box-sizing: border-box;
  min-width: min(55%, var(--ik-page-header-copy, 100%));
  padding-left: 14px;
}

.ik-page-header__title {
  min-width: 0;
  margin: 0;
  color: var(--color-text-strong);
  font-size: 25px;
  font-weight: 700;
  line-height: var(--ik-page-header-line);
  letter-spacing: 0;
  /* A login or an e-mail has no break point: wrap it anywhere rather than
     cut it off on a phone. */
  overflow-wrap: anywhere;
}

.ik-page-header__description {
  max-width: 680px;
  margin: 7px 0 0;
  color: var(--color-text-muted);
  font-size: 14px;
  line-height: 1.55;
}

.ik-page-header__meta {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  gap: 7px;
  margin-top: 8px;
}

/* The title's line tall, at the header's top: centred on the title, or on
   an eyebrow's page at the same height (over the eyebrow and the top of the
   title). A taller control overhangs the box equally above and below. */
.ik-page-header__actions {
  display: flex;
  flex: 0 0 auto;
  align-items: center;
  justify-content: flex-end;
  gap: 8px;
  height: var(--ik-page-header-line);
  margin-left: auto;
}

/* `actionsPlacement="corner"`: the actions out of the flow at the top
   right, on the first line as `auto` puts them; the copy takes the whole
   width and keeps the corner clear beside its first line with a float as
   wide as the actions and the 16px gap (measured), as tall as the line. The
   eyebrow and the title's first line run beside it, the rest under it. */
.ik-page-header--corner {
  display: block;
}

.ik-page-header--corner > .ik-page-header__actions {
  position: absolute;
  top: 0;
  right: 0;
  margin-left: 0;
}

.ik-page-header--corner > .ik-page-header__copy {
  min-width: 0;
}

.ik-page-header--corner > .ik-page-header__copy::before {
  content: '';
  float: right;
  width: var(--ik-page-header-corner, 0px);
  height: var(--ik-page-header-line);
}

/* Beside the actions the eyebrow is cut, one line, rather than wrapped. */
.ik-page-header--corner .ik-page-header__eyebrow {
  overflow: hidden;
  white-space: nowrap;
  text-overflow: ellipsis;
}

/* A word that does not fit beside the actions goes on under them whole
   ("Chameleon" not split at its "n"); a title with a word longer than the
   whole line (an e-mail) still breaks anywhere (measured). */
.ik-page-header--corner .ik-page-header__title:not(.ik-page-header__title--break) {
  overflow-wrap: normal;
}

/* A PageAction alone, floating on a phone, leaves only its hidden anchor in
   the box: no box then, or the copy would give up the 16px column gap to
   nothing. */
.ik-page-header__actions:has(> .ik-page-action__anchor:only-child) {
  display: none;
}
</style>
