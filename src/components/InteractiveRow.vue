<script setup lang="ts">
import { computed, useSlots } from 'vue'
import { RouterLink, type RouteLocationRaw } from 'vue-router'

const props = withDefaults(defineProps<{
  interactive?: boolean
  disabled?: boolean
  last?: boolean
  indent?: number
  hoverable?: boolean
  actionMode?: 'append' | 'replace-trailing'
  actionsOnMobile?: boolean
  ariaLabel?: string
  /**
   * Makes the row a link to this route: an `<a href>` that opens in a new tab
   * (Ctrl/Cmd/Shift/Alt+click, a middle click, the long-press menu are the
   * browser's and do not activate the row) and reads as a
   * link. A plain click navigates in the application. While `disabled` the
   * link has no `href`. The `actions` slot stays outside the link.
   */
  to?: RouteLocationRaw
}>(), {
  interactive: true,
  disabled: false,
  last: false,
  indent: 0,
  hoverable: true,
  actionMode: 'append',
  actionsOnMobile: false,
  ariaLabel: '',
  to: undefined,
})

const emit = defineEmits<{
  activate: [event: MouseEvent]
}>()

const slots = useSlots()

// RouterLink's navigate leaves modified and middle clicks to the browser
// (new tab, new window) and skips a click a listener prevented: `activate`
// comes only with a click the row follows itself, and a listener that
// prevents its default keeps the page.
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
const rowStyle = computed(() => ({
  '--inator-interactive-row-indent': `${Math.max(0, props.indent) * 22}px`,
}))
</script>

<template>
  <div
    class="inator-interactive-row"
    :class="[
      `inator-interactive-row--actions-${actionMode}`,
      {
        'inator-interactive-row--interactive': interactive,
        'inator-interactive-row--disabled': disabled,
        'inator-interactive-row--last': last,
        'inator-interactive-row--hoverable': hoverable,
        'inator-interactive-row--has-actions': slots.actions && !disabled,
        'inator-interactive-row--actions-mobile': actionsOnMobile,
        'inator-interactive-row--has-leading': Boolean(slots.leading),
        'inator-interactive-row--has-trailing': Boolean(slots.trailing),
      },
    ]"
    :style="rowStyle"
  >
    <RouterLink v-if="interactive && to !== undefined" v-slot="{ href, navigate }" :to="to" custom>
      <a
        class="inator-interactive-row__main"
        :href="disabled ? undefined : href"
        :role="disabled ? 'link' : undefined"
        :aria-disabled="disabled || undefined"
        :aria-label="ariaLabel || undefined"
        @click="follow($event, navigate)"
      >
        <span v-if="slots.leading" class="inator-interactive-row__leading"><slot name="leading" /></span>
        <span class="inator-interactive-row__content"><slot /></span>
        <span v-if="slots.trailing" class="inator-interactive-row__trailing"><slot name="trailing" /></span>
      </a>
    </RouterLink>

    <button
      v-else-if="interactive"
      type="button"
      class="inator-interactive-row__main"
      :disabled="disabled"
      :aria-label="ariaLabel || undefined"
      @click="emit('activate', $event)"
    >
      <span v-if="slots.leading" class="inator-interactive-row__leading"><slot name="leading" /></span>
      <span class="inator-interactive-row__content"><slot /></span>
      <span v-if="slots.trailing" class="inator-interactive-row__trailing"><slot name="trailing" /></span>
    </button>

    <div v-else class="inator-interactive-row__main">
      <span v-if="slots.leading" class="inator-interactive-row__leading"><slot name="leading" /></span>
      <span class="inator-interactive-row__content"><slot /></span>
      <span v-if="slots.trailing" class="inator-interactive-row__trailing"><slot name="trailing" /></span>
    </div>

    <div v-if="slots.actions && !disabled" class="inator-interactive-row__actions">
      <slot name="actions" />
    </div>
  </div>
</template>

<style>
.inator-interactive-row {
  --inator-interactive-row-block-padding: 10px;
  --inator-interactive-row-inline-padding: 12px;
  --inator-interactive-row-gap: 12px;
  position: relative;
  isolation: isolate;
  display: grid;
  grid-template-columns: minmax(0, 1fr) auto;
  align-items: center;
  min-width: 0;
  padding:
    var(--inator-interactive-row-block-padding)
    var(--inator-interactive-row-inline-padding)
    var(--inator-interactive-row-block-padding)
    calc(var(--inator-interactive-row-inline-padding) + var(--inator-interactive-row-indent));
  border-bottom: 1px solid var(--color-divider, #1f1f23);
}

/*
 * A row of a flush PageCard takes the card's own inset (20px, 16px on mobile),
 * so its content lines up with the padded cards above and below the list
 * instead of sitting 8px further left. Rows anywhere else keep 12px.
 */
.inator-page-card--flush > .inator-interactive-row {
  --inator-interactive-row-inline-padding: var(--inator-page-card-padding, 20px);
}

.inator-interactive-row--last {
  border-bottom-color: transparent;
}

.inator-interactive-row::before {
  content: '';
  position: absolute;
  z-index: -1;
  inset: 0;
  border-radius: var(--inator-interactive-row-radius, 7px);
  background: transparent;
  pointer-events: none;
  transition: background-color .15s ease;
}

.inator-interactive-row__main {
  appearance: none;
  display: grid;
  grid-template-columns: minmax(0, 1fr);
  align-items: center;
  min-width: 0;
  gap: var(--inator-interactive-row-gap);
  padding: 0;
  border: 0;
  background: transparent;
  color: inherit;
  font: inherit;
  text-align: left;
}

.inator-interactive-row--has-leading .inator-interactive-row__main {
  grid-template-columns: auto minmax(0, 1fr);
}

.inator-interactive-row--has-trailing .inator-interactive-row__main {
  grid-template-columns: minmax(0, 1fr) auto;
}

.inator-interactive-row--has-leading.inator-interactive-row--has-trailing .inator-interactive-row__main {
  grid-template-columns: auto minmax(0, 1fr) auto;
}

button.inator-interactive-row__main,
a.inator-interactive-row__main {
  width: 100%;
  cursor: pointer;
}

a.inator-interactive-row__main {
  text-decoration: none;
}

a.inator-interactive-row__main[aria-disabled='true'] {
  cursor: default;
}

button.inator-interactive-row__main:focus-visible,
a.inator-interactive-row__main:focus-visible {
  outline: 2px solid color-mix(in srgb, var(--color-brand, var(--inator-color-text-muted)) 55%, transparent);
  outline-offset: 3px;
  border-radius: 5px;
}

.inator-interactive-row__leading,
.inator-interactive-row__content,
.inator-interactive-row__trailing {
  display: block;
  min-width: 0;
}

/*
 * The leading avatar or icon is centred on the row's content. As a block, an
 * inline-level child sat on the text baseline with the descender's room below
 * it, about 3px above the centre.
 */
.inator-interactive-row__leading {
  display: flex;
  align-items: center;
}

.inator-interactive-row__leading,
.inator-interactive-row__trailing {
  flex: none;
}

.inator-interactive-row__trailing {
  transition: opacity .15s ease, transform .15s ease;
}

.inator-interactive-row--has-actions.inator-interactive-row--actions-append {
  column-gap: var(--inator-interactive-row-gap);
}

.inator-interactive-row__actions {
  display: flex;
  align-items: center;
  justify-content: flex-end;
  gap: 6px;
  opacity: 0;
  pointer-events: none;
  transition: opacity .15s ease;
}

.inator-interactive-row--actions-replace-trailing {
  grid-template-columns: minmax(0, 1fr);
}

.inator-interactive-row--actions-replace-trailing .inator-interactive-row__actions {
  position: absolute;
  top: 50%;
  right: var(--inator-interactive-row-inline-padding);
  transform: translateY(-50%);
}

.inator-interactive-row--hoverable:hover::before,
.inator-interactive-row--hoverable:focus-within::before {
  background: rgba(255, 255, 255, .018);
}

.inator-interactive-row--has-actions:hover .inator-interactive-row__actions,
.inator-interactive-row--has-actions:focus-within .inator-interactive-row__actions {
  opacity: 1;
  pointer-events: auto;
}

.inator-interactive-row--actions-replace-trailing:hover .inator-interactive-row__trailing,
.inator-interactive-row--actions-replace-trailing:focus-within .inator-interactive-row__trailing {
  opacity: 0;
  transform: translateX(-8px);
}

.inator-interactive-row--disabled {
  opacity: .55;
}

@media (max-width: 767px) {
  .inator-interactive-row--has-actions.inator-interactive-row--actions-append:not(.inator-interactive-row--actions-mobile) {
    column-gap: 0;
  }

  .inator-interactive-row:not(.inator-interactive-row--actions-mobile) .inator-interactive-row__actions {
    display: none;
  }

  .inator-interactive-row:not(.inator-interactive-row--actions-mobile):hover .inator-interactive-row__trailing,
  .inator-interactive-row:not(.inator-interactive-row--actions-mobile):focus-within .inator-interactive-row__trailing {
    opacity: 1;
    transform: none;
  }

  .inator-interactive-row--actions-mobile .inator-interactive-row__actions {
    opacity: 1;
    pointer-events: auto;
  }
}
</style>
