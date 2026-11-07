<template>
  <header class="ik-page-header" :class="{ 'ik-page-header--eyebrow': eyebrow }">
    <p v-if="eyebrow" class="ik-page-header__eyebrow">{{ eyebrow }}</p>
    <div class="ik-page-header__copy">
      <h1 class="ik-page-header__title"><slot name="title">{{ title }}</slot></h1>
      <p v-if="description || $slots.description" class="ik-page-header__description">
        <slot name="description">{{ description }}</slot>
      </p>
      <div v-if="$slots.meta" class="ik-page-header__meta">
        <slot name="meta" />
      </div>
    </div>
    <div v-if="$slots.actions" class="ik-page-header__actions">
      <slot name="actions" />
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
// `#actions` is rendered once, at the right end, in a 28px box centred on
// the title's line (a 32px `Button` overhangs it 2px above and below, a
// `CardAction` fits); the copy keeps at least 55% of the width, and actions
// that need more drop under the copy, still at the right end, 12px below
// it: on a phone a ⋮ and a toggle stay on the title's line, a "Save changes"
// and a ⋮ beside a long name drop under it. The root's `#mobile-actions`
// (a second set, rendered as well and hidden by width) is not ported: one
// set, one DOM; a control for the phone only is `v-if="isPhone"`
// (`useMediaQuery`). The page's primary action is a `PageAction` in
// `#actions`: a button here on a desktop, a floating one on a phone; when
// it is the only action, the box holds nothing on a phone (the anchor it
// leaves behind is hidden) and folds away, so the title keeps the whole
// width.
withDefaults(defineProps<{
  title?: string
  /** Above the title in small capitals: the kind of thing the page is. */
  eyebrow?: string
  /** One or two lines under the title, muted: what the page is for, a count. */
  description?: string
}>(), {
  title: '',
  eyebrow: '',
  description: '',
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

/* A line of its own above the copy and the actions; 6px above the title,
   so the row gap is taken back. */
.ik-page-header__eyebrow {
  flex: 1 0 100%;
  margin: 0 0 -6px;
  padding-left: 14px;
  color: var(--color-brand, var(--color-text-muted));
  font-family: var(--ik-font-mono, 'JetBrains Mono', ui-monospace, Menlo, monospace);
  font-size: 12px;
  font-weight: 700;
  line-height: 12px;
  letter-spacing: .14em;
  text-transform: uppercase;
}

/* At least 55% of the width: actions wider than the rest drop under it. */
.ik-page-header__copy {
  flex: 1 1 0;
  box-sizing: border-box;
  min-width: 55%;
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

/* The title's line tall, so what is in it centres on the title; a taller
   control overhangs the box equally above and below. */
.ik-page-header__actions {
  display: flex;
  flex: 0 0 auto;
  align-items: center;
  justify-content: flex-end;
  gap: 8px;
  height: var(--ik-page-header-line);
  margin-left: auto;
}

/* A PageAction alone, floating on a phone, leaves only its hidden anchor in
   the box: no box then, or the copy would give up the 16px column gap to
   nothing. */
.ik-page-header__actions:has(> .ik-page-action__anchor:only-child) {
  display: none;
}
</style>
