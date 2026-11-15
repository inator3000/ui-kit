<template>
  <div
    ref="root"
    class="ik-notice"
    :class="`ik-notice--${tone}`"
    :role="resolvedRole"
    aria-atomic="true"
    :tabindex="reveal ? -1 : undefined"
  >
    <div class="ik-notice__main">
      <span v-if="$slots.icon" class="ik-notice__icon" aria-hidden="true"><slot name="icon" /></span>
      <div class="ik-notice__body">
        <p v-if="title" class="ik-notice__title">{{ title }}</p>
        <div class="ik-notice__text"><slot>{{ message }}</slot></div>
      </div>
    </div>
    <div v-if="$slots.actions" class="ik-notice__actions">
      <slot name="actions" />
    </div>
  </div>
</template>

<script setup lang="ts">
// A notice in the page's flow, where the words belong: a failed save under
// its form, a warning above the rows it is about, a fact the user should
// read before going on. Not a toast (that is for a word after an action)
// and not a dialog (nothing to answer). A tinted strip in the tone's colour:
// a 1px frame at 32% of it, a fill at 7%, the words in the text colour, so
// the strip is seen but the words are read.
//
// Geometry: the text is 13px on an 18px line, 8px above and below it and
// 12px in from the frame, so a one-line notice is 36px tall with its frame,
// a control's height: one in a form stack lines up with the inputs. The
// `#icon` (16px, in the tone's colour) sits on the first line, whatever
// else is on the strip: it and the words are one flex item, the icon on
// the words' top, so a taller action beside them moves both together.
// `title`, a bold line, above the words. `#actions` (a small Button, a
// link) stands at the right end of the strip on a wide notice and drops
// under the words,
// still at the right, when there is no room beside them (the words, with
// the glyph and its gap if there is one, claim 180px before they give way,
// so a small button fits beside a short line in a 340px side column and
// drops under it on a phone).
//
// The browser announces it: `status` (polite) for an info or a success,
// `alert` (assertive) for a warning or an error, as a toast of the same
// tone; `role` overrides it (an error that is the page's state, already
// read as it loads, is better as a `status`).
//
// `reveal`: the notice is what the user must see now (a save that failed
// under a long form, in a dialog's body): as it appears, and again when its
// words change, it is scrolled into view (the nearest edge, smoothly unless
// motion is reduced) and takes the focus (it is focusable for that alone,
// `tabindex="-1"`), so the alert is read and the keyboard is where the
// problem is, not on the Save button the error landed far below.
import { computed, nextTick, onMounted, useTemplateRef, watch } from 'vue'
import { revealElement } from '../reveal'
import '../styles/tokens.css'

const props = withDefaults(defineProps<{
  tone?: 'info' | 'success' | 'warning' | 'error'
  /** A bold first line above the words. */
  title?: string
  /** The words, when there is no default slot. */
  message?: string
  /** `status` or `alert`; by default `status` for info and success, `alert` for warning and error. */
  role?: 'status' | 'alert'
  /** Scroll it into view and focus it as it appears and when its words change (a failed save). */
  reveal?: boolean
}>(), {
  tone: 'info',
  title: '',
  message: '',
  role: undefined,
  reveal: false,
})
const root = useTemplateRef<HTMLElement>('root')
function show() {
  if (props.reveal && root.value) revealElement(root.value)
}
onMounted(() => { void nextTick(show) })
watch(() => [props.message, props.title], () => { void nextTick(show) })

defineSlots<{
  /** The words. */
  default?(): unknown
  /** A 16px glyph on the first line, in the tone's colour. */
  icon?(): unknown
  /** A small Button or a link at the strip's right end. */
  actions?(): unknown
}>()

const resolvedRole = computed(() => (
  props.role ?? (props.tone === 'warning' || props.tone === 'error' ? 'alert' : 'status')
))
</script>

<style>
.ik-notice {
  --ik-notice-tone: var(--color-info, var(--ik-tone-info-fallback));
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  gap: 8px 12px;
  box-sizing: border-box;
  min-width: 0;
  padding: 8px 12px;
  border: 1px solid color-mix(in srgb, var(--ik-notice-tone) 32%, transparent);
  border-radius: 9px;
  background: color-mix(in srgb, var(--ik-notice-tone) 7%, transparent);
  color: var(--color-text);
  font-size: 13px;
  line-height: 18px;
}

.ik-notice--success { --ik-notice-tone: var(--color-success, var(--ik-tone-success-fallback)); }
.ik-notice--warning { --ik-notice-tone: var(--color-warning, var(--ik-tone-warning-fallback)); }
.ik-notice--error { --ik-notice-tone: var(--color-danger, var(--color-error, var(--ik-tone-danger-fallback))); }

/* The glyph and the words together, so the glyph stays on the words' first
   line when a taller action beside them centres the pair lower on the strip.
   The pair claims 180px (the glyph and its gap included) before the actions
   drop under them. */
.ik-notice__main {
  display: flex;
  flex: 1 1 180px;
  gap: 12px;
  min-width: 0;
}

/* On the first line, whatever the words do below it: 16px centred on an 18px line. */
/* What the slot holds sits in the box's middle, as in a Button. */
.ik-notice__icon {
  display: inline-flex;
  flex: none;
  align-items: center;
  justify-content: center;
  align-self: flex-start;
  width: 16px;
  height: 16px;
  margin-top: 1px;
  color: var(--ik-notice-tone);
}

.ik-notice__icon svg {
  width: 100%;
  height: 100%;
}

.ik-notice__body {
  flex: 1 1 auto;
  min-width: 0;
  overflow-wrap: anywhere;
}

.ik-notice__title {
  margin: 0;
  color: var(--color-text-strong);
  font-weight: 700;
}

.ik-notice__text > :first-child { margin-top: 0; }
.ik-notice__text > :last-child { margin-bottom: 0; }

.ik-notice__actions {
  display: flex;
  flex: none;
  align-items: center;
  gap: 8px;
  margin-left: auto;
}
</style>
