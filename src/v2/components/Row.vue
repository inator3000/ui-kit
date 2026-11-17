<template>
  <div
    class="ik-row"
    :class="{
      'ik-row--interactive': interactive,
      'ik-row--disabled': disabled,
      'ik-row--has-leading': Boolean(slots.leading),
      'ik-row--has-trailing': Boolean(slots.trailing) || selectable,
      'ik-row--has-actions': Boolean(slots.actions) && !disabled,
      'ik-row--selectable': selectable,
      'ik-row--selected': selected === true,
    }"
    :style="{ '--ik-row-indent': `${Math.max(0, indent) * 22}px` }"
  >
    <RouterLink v-if="interactive && to !== undefined" v-slot="{ href, navigate }" :to="to" custom>
      <a
        class="ik-row__main"
        :href="disabled ? undefined : href"
        :role="disabled ? 'link' : undefined"
        :aria-disabled="disabled || undefined"
        :aria-label="ariaLabel || undefined"
        :aria-current="selectable ? (selected === true ? 'true' : undefined) : undefined"
        @click="follow($event, navigate)"
      >
        <span v-if="slots.leading" class="ik-row__leading"><slot name="leading" /></span>
        <span class="ik-row__content"><slot /></span>
        <span v-if="slots.trailing || selectable" class="ik-row__trailing"><slot name="trailing" /><RowCheck v-if="selectable" :on="selected === true" /></span>
      </a>
    </RouterLink>
    <button
      v-else-if="interactive"
      type="button"
      class="ik-row__main"
      :disabled="disabled"
      :aria-label="ariaLabel || undefined"
      :aria-pressed="selectable ? selected === true : undefined"
      @click="emit('activate', $event)"
    >
      <span v-if="slots.leading" class="ik-row__leading"><slot name="leading" /></span>
      <span class="ik-row__content"><slot /></span>
      <span v-if="slots.trailing || selectable" class="ik-row__trailing"><slot name="trailing" /><RowCheck v-if="selectable" :on="selected === true" /></span>
    </button>
    <div v-else class="ik-row__main">
      <span v-if="slots.leading" class="ik-row__leading"><slot name="leading" /></span>
      <span class="ik-row__content"><slot /></span>
      <span v-if="slots.trailing || selectable" class="ik-row__trailing"><slot name="trailing" /><RowCheck v-if="selectable" :on="selected === true" /></span>
    </div>
    <div v-if="slots.actions && !disabled" class="ik-row__actions">
      <slot name="actions" />
    </div>
  </div>
</template>

<script setup lang="ts">
// One row of a list: a leading tile or avatar, the content (a title and a
// line of meta), a trailing figure, and the row's actions, which show on
// hover with a mouse and always without a fine pointer that hovers (a touch
// screen, a stylus). The whole row is one
// button, or one link with `to` (a new tab on a modified or middle click,
// `activate` only on a plain one). No line under it: in a `CardRows` the
// step separates rows; its hover underlay is where it can be seen. With
// `selected` set (true or false) the row is one of a list to pick from: a
// ring at its end, a brand check when it is the one, `aria-pressed` on the
// button, `aria-current` on a link. A row that only shows (`interactive`
// false) cannot be picked, so `selected` draws nothing on it.
import { computed, useSlots } from 'vue'
import { RouterLink, type RouteLocationRaw } from 'vue-router'
import RowCheck from './RowCheck.vue'

const props = withDefaults(defineProps<{
  /** A button (or a link with `to`); `false` for a row that only shows. */
  interactive?: boolean
  disabled?: boolean
  /** Nesting depth; each level indents the row by 22px. */
  indent?: number
  ariaLabel?: string
  /** Makes the row a link to this route; the `actions` slot stays outside it. */
  to?: RouteLocationRaw
  /** One of a list to pick from: a ring at the end, a check when chosen. */
  selected?: boolean
}>(), {
  interactive: true,
  disabled: false,
  indent: 0,
  ariaLabel: '',
  to: undefined,
  selected: undefined,
})
const emit = defineEmits<{ activate: [event: MouseEvent] }>()
const slots = useSlots()
const selectable = computed(() => props.selected !== undefined && props.interactive)

// RouterLink's navigate leaves modified and middle clicks to the browser and
// skips a click a listener prevented: `activate` comes only with a click the
// row follows itself, and a listener that prevents its default keeps the page.
function follow(event: MouseEvent, navigate: (event: MouseEvent) => unknown) {
  if (props.disabled) {
    event.preventDefault()
    return
  }
  if (!event.defaultPrevented && event.button === 0 && !event.metaKey && !event.altKey && !event.ctrlKey && !event.shiftKey) {
    emit('activate', event)
  }
  void navigate(event)
}
</script>

<style>
.ik-row {
  --ik-row-block: 10px;
  --ik-row-inset: 12px;
  --ik-row-gap: 12px;
  --ik-row-radius: 7px;
  --ik-row-hover: rgba(255, 255, 255, .045);
  /* How far the hover underlay stays in from the row's sides: 0 on its
     own; a CardRows keeps it half a card step (8px) inside the card's
     edges, so its corners never meet the card's. In a CardRows the row's
     block padding is that half step too. */
  --ik-row-underlay-inset: 0px;
  position: relative;
  isolation: isolate;
  display: grid;
  grid-template-columns: minmax(0, 1fr) auto;
  align-items: center;
  min-width: 0;
  padding: var(--ik-row-block) var(--ik-row-inset) var(--ik-row-block) calc(var(--ik-row-inset) + var(--ik-row-indent, 0px));
}

/* The hover underlay, under the content. */
.ik-row::before {
  content: '';
  position: absolute;
  z-index: -1;
  inset: 0 var(--ik-row-underlay-inset);
  border-radius: var(--ik-row-radius);
  background: transparent;
  pointer-events: none;
  transition: background-color .15s ease;
}

/* Shown under the pointer, or while a keyboard is on the row — not after a
   click, which leaves the row focused but the pointer gone. Only a real
   pointer hovers: a touch screen keeps `:hover` on the row a finger last
   pressed, so a press that turned into a scroll left the row lit. */
@media (hover: hover) and (pointer: fine) {
  .ik-row--interactive:not(.ik-row--disabled):hover::before {
    background: var(--ik-row-hover);
  }
}

.ik-row--interactive:has(:focus-visible)::before {
  background: var(--ik-row-hover);
}

.ik-row__main {
  appearance: none;
  display: grid;
  grid-template-columns: minmax(0, 1fr);
  align-items: center;
  gap: var(--ik-row-gap);
  min-width: 0;
  padding: 0;
  border: 0;
  background: transparent;
  color: inherit;
  font: inherit;
  text-align: left;
}

.ik-row--has-leading .ik-row__main {
  grid-template-columns: auto minmax(0, 1fr);
}

.ik-row--has-trailing .ik-row__main {
  grid-template-columns: minmax(0, 1fr) auto;
}

.ik-row--has-leading.ik-row--has-trailing .ik-row__main {
  grid-template-columns: auto minmax(0, 1fr) auto;
}

button.ik-row__main,
a.ik-row__main {
  width: 100%;
  cursor: pointer;
  text-decoration: none;
}

a.ik-row__main[aria-disabled='true'],
button.ik-row__main:disabled {
  cursor: default;
}

button.ik-row__main:focus-visible,
a.ik-row__main:focus-visible {
  outline: 2px solid color-mix(in srgb, var(--color-brand, var(--color-text-muted)) 55%, transparent);
  outline-offset: 3px;
  border-radius: 5px;
}

.ik-row__leading,
.ik-row__content,
.ik-row__trailing {
  display: block;
  min-width: 0;
}

/* The leading tile or avatar centred on the row's content, not on its baseline. */
.ik-row__leading {
  display: flex;
  flex: none;
  align-items: center;
}

.ik-row__trailing {
  display: flex;
  flex: none;
  align-items: center;
  gap: 8px;
}

.ik-row--has-actions {
  column-gap: var(--ik-row-gap);
}

.ik-row__actions {
  display: flex;
  align-items: center;
  justify-content: flex-end;
  gap: 6px;
  opacity: 0;
  pointer-events: none;
  transition: opacity .15s ease;
}

/* Shown under the pointer, while a keyboard is on the row, and while one of
   the actions holds focus: a menu opened from the ⋮ keeps its trigger in
   view after the pointer has moved into the menu. */
.ik-row--has-actions:has(:focus-visible) .ik-row__actions,
.ik-row--has-actions .ik-row__actions:focus-within {
  opacity: 1;
  pointer-events: auto;
}

@media (hover: hover) and (pointer: fine) {
  .ik-row--has-actions:hover .ik-row__actions {
    opacity: 1;
    pointer-events: auto;
  }
}

/* No pointer to hover with (a finger, or one that hovers but is coarse: a
   stylus, a remote): the actions are simply there. The exact complement of
   the hover gate above, so every device has one of the two. */
@media not ((hover: hover) and (pointer: fine)) {
  .ik-row__actions {
    opacity: 1;
    pointer-events: auto;
  }
}

/* The same quiet ⋮ for a list that is not made of Rows (a table): put
   `ik-row-action` on the action (an ActionMenu takes the class). Muted at
   rest; at full strength while the pointer is on its row (a `tr`, a
   `role="row"` or an `ik-row-action-host`), while a keyboard is on or in
   the row, while the row is expanded, and while the action holds focus or
   its menu is open. With no pointer to hover with, stronger than at rest
   (--ik-row-action-touch) so it is found, nothing to tap first. Only the
   opacity changes: nothing moves. */
.ik-row-action {
  opacity: var(--ik-row-actions-rest, .45);
  transition: opacity .15s ease;
}

:is(tr, [role="row"], .ik-row-action-host):is(:focus-visible, :has(:focus-visible), [aria-expanded="true"]) .ik-row-action,
.ik-row-action:focus-within,
.ik-row-action:has([aria-expanded="true"]) {
  opacity: 1;
}

@media (hover: hover) and (pointer: fine) {
  :is(tr, [role="row"], .ik-row-action-host):hover .ik-row-action {
    opacity: 1;
  }
}

@media not ((hover: hover) and (pointer: fine)) {
  .ik-row-action {
    opacity: var(--ik-row-action-touch, .7);
  }
}

.ik-row--disabled {
  opacity: .55;
}
</style>
