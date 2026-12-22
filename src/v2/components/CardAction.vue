<template>
  <RouterLink v-if="to !== undefined" v-slot="{ href, navigate }" :to="to" custom>
    <a
      class="ik-action"
      :href="disabled ? undefined : href"
      :role="disabled ? 'link' : undefined"
      :aria-disabled="disabled || undefined"
      :aria-label="label"
      :title="label"
      @click="follow($event, navigate)"
    >
      <span class="ik-action__icon" aria-hidden="true"><slot /></span>
    </a>
  </RouterLink>
  <button
    v-else
    type="button"
    class="ik-action"
    :aria-label="label"
    :title="label"
    :disabled="disabled"
    @click="emit('click', $event)"
  >
    <span class="ik-action__icon" aria-hidden="true"><slot /></span>
  </button>
</template>

<script setup lang="ts">
// A card's or a row's action as one icon: a round 28px button with no
// chrome at rest around a 14px glyph (the default slot), the look of a
// quiet round icon-only Button holding a 14px pencil (thinginator's
// dashboard Customize, its Thing page Edit), so a card's pencil is the
// header's; or with `to` a link to a route with the same look (a new tab on a modified or middle click, a URL
// to copy). `label` is its name for a screen reader and its tooltip with a
// mouse (the browser's own, which a tap does not leave standing). Beside a
// title in a `CardHeader` the glyph, not the button, sits on the card's
// inset.
import { RouterLink, type RouteLocationRaw } from 'vue-router'

const props = withDefaults(defineProps<{
  label: string
  disabled?: boolean
  /** A link to this route with the action's look; inert while `disabled`. */
  to?: RouteLocationRaw
}>(), { disabled: false, to: undefined })
const emit = defineEmits<{ click: [event: MouseEvent] }>()

// RouterLink's navigate leaves modified and middle clicks to the browser
// and skips a click a listener prevented.
function follow(event: MouseEvent, navigate: (event: MouseEvent) => unknown) {
  if (props.disabled) {
    event.preventDefault()
    return
  }
  emit('click', event)
  void navigate(event)
}
</script>

<style>
.ik-action {
  --ik-action-size: 28px;
  --ik-action-glyph: 14px;
  appearance: none;
  display: inline-flex;
  flex: none;
  align-items: center;
  justify-content: center;
  box-sizing: border-box;
  width: var(--ik-action-size);
  height: var(--ik-action-size);
  padding: 0;
  border: 0;
  /* Round: the fill under the pointer, pressed, and the focus ring a disc. */
  border-radius: 999px;
  background: transparent;
  color: var(--color-text-strong);
  text-decoration: none;
  cursor: pointer;
  transition: background-color .15s, opacity .15s;
}

.ik-action:disabled,
.ik-action[aria-disabled="true"] {
  cursor: not-allowed;
  opacity: .48;
}

@media (hover: hover) and (pointer: fine) {
  .ik-action:hover:not(:disabled, [aria-disabled="true"]) {
    background: rgba(255, 255, 255, .055);
  }
}

.ik-action:active:not(:disabled, [aria-disabled="true"]) {
  background: rgba(255, 255, 255, .09);
}

.ik-action:focus-visible {
  outline: 2px solid color-mix(in srgb, var(--color-brand, var(--color-text-muted)) 80%, transparent);
  outline-offset: 2px;
}

/* What the slot holds sits in the box's middle, as in a Button. */
.ik-action__icon {
  display: inline-flex;
  align-items: center;
  justify-content: center;
  width: var(--ik-action-glyph);
  height: var(--ik-action-glyph);
}

.ik-action__icon svg {
  width: 100%;
  height: 100%;
}
</style>
