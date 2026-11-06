<template>
  <RouterLink v-if="to !== undefined" v-slot="{ href, navigate, isExactActive }" :to="to" custom>
    <a
      class="ak-soft-button"
      :class="classes"
      :href="inert ? undefined : href"
      :role="inert ? 'link' : undefined"
      :aria-disabled="inert || undefined"
      :aria-current="isExactActive ? 'page' : undefined"
      :aria-label="ariaLabel"
      :aria-busy="loading || undefined"
      @click="follow($event, navigate)"
    >
      <span v-if="loading" class="ak-soft-button__spinner" aria-hidden="true" />
      <span v-else-if="$slots.icon" class="ak-soft-button__icon">
        <slot name="icon" />
      </span>
      <span v-if="!iconOnly" class="ak-soft-button__label">
        <slot />
      </span>
    </a>
  </RouterLink>
  <button
    v-else
    class="ak-soft-button"
    :class="classes"
    :type="htmlType"
    :disabled="inert"
    :aria-label="ariaLabel"
    :aria-busy="loading || undefined"
    @click="emit('click', $event)"
  >
    <span v-if="loading" class="ak-soft-button__spinner" aria-hidden="true" />
    <span v-else-if="$slots.icon" class="ak-soft-button__icon">
      <slot name="icon" />
    </span>
    <span v-if="!iconOnly" class="ak-soft-button__label">
      <slot />
    </span>
  </button>
</template>

<script setup lang="ts">
import { computed } from 'vue'
import { RouterLink, type RouteLocationRaw } from 'vue-router'

const props = withDefaults(defineProps<{
  /**
   * The accessible name. An icon-only button needs one. On a button with
   * visible text it replaces the text as the name, so it must contain the
   * visible text as it is shown, ideally at its start (WCAG 2.5.3, "Label in
   * Name"): "Patronymic: Андріївна (from father)" for a chip that reads
   * "Андріївна", "25 / page, rows per page" for "25 / page".
   */
  ariaLabel?: string
  disabled?: boolean
  iconOnly?: boolean
  loading?: boolean
  htmlType?: 'button' | 'submit' | 'reset'
  size?: 'tiny' | 'small' | 'medium'
  tone?: 'neutral' | 'danger'
  variant?: 'soft' | 'quiet'
  /**
   * Makes the button a link to this route: an `<a href>` that opens in a new
   * tab and reads as a link, with the button's look. While `disabled` or
   * `loading` the link has no `href` and cannot be followed.
   */
  to?: RouteLocationRaw
}>(), {
  htmlType: 'button',
  size: 'small',
  tone: 'neutral',
  variant: 'soft',
  to: undefined,
})

const emit = defineEmits<{
  (event: 'click', value: MouseEvent): void
}>()

const inert = computed(() => props.disabled || props.loading)
const classes = computed(() => [
  `ak-soft-button--${props.size}`,
  `ak-soft-button--${props.tone}`,
  `ak-soft-button--${props.variant}`,
  {
    'ak-soft-button--icon-only': props.iconOnly,
    'ak-soft-button--loading': props.loading,
  },
])

// RouterLink's navigate leaves modified and middle clicks to the browser
// (new tab, new window) and skips a click a listener prevented.
function follow(event: MouseEvent, navigate: (event: MouseEvent) => unknown) {
  if (inert.value) {
    event.preventDefault()
    return
  }
  emit('click', event)
  void navigate(event)
}
</script>

<style scoped>
.ak-soft-button {
  --ak-soft-button-focus-color: var(--color-brand, var(--inator-color-text-muted));
  display: inline-flex;
  align-items: center;
  justify-content: center;
  gap: 7px;
  min-width: 0;
  min-height: 32px;
  box-sizing: border-box;
  padding: 7px 11px;
  border: 1px solid rgba(255, 255, 255, .1);
  border-radius: 7px;
  background: rgba(255, 255, 255, .045);
  color: var(--color-text-strong, #e2e3e5);
  cursor: pointer;
  font-family: Inter, system-ui, -apple-system, BlinkMacSystemFont, "Segoe UI", sans-serif;
  font-size: var(--inator-font-control);
  font-weight: 700;
  letter-spacing: 0;
  line-height: 1.15;
  text-decoration: none;
  transition: border-color .15s, background-color .15s, color .15s, opacity .15s;
  user-select: none;
  white-space: nowrap;
}

.ak-soft-button:focus-visible {
  outline: 2px solid color-mix(in srgb, var(--ak-soft-button-focus-color) 40%, transparent);
  outline-offset: 2px;
}

.ak-soft-button:is(:disabled, [aria-disabled="true"]) {
  cursor: not-allowed;
  opacity: .48;
}

.ak-soft-button--tiny {
  min-height: 28px;
  gap: 5px;
  padding: 5px 8px;
  font-size: var(--inator-font-body);
}

.ak-soft-button--small {
  min-height: 32px;
}

.ak-soft-button--medium {
  min-height: 36px;
  padding: 9px 13px;
  font-size: var(--inator-font-control);
}

.ak-soft-button--icon-only {
  width: 32px;
  min-width: 32px;
  padding-right: 0;
  padding-left: 0;
}

.ak-soft-button--danger {
  --ak-soft-button-focus-color: var(--color-danger, var(--color-error, #ff8fa1));
}

.ak-soft-button--quiet {
  border-color: transparent;
  background: transparent;
}

.ak-soft-button--tiny.ak-soft-button--icon-only {
  width: 28px;
  min-width: 28px;
}

.ak-soft-button--medium.ak-soft-button--icon-only {
  width: 36px;
  min-width: 36px;
}

@media (hover: hover) and (pointer: fine) {
  .ak-soft-button:hover:not(:disabled, [aria-disabled="true"]) {
    border-color: rgba(255, 255, 255, .18);
    background: rgba(255, 255, 255, .075);
  }

  .ak-soft-button--quiet:hover:not(:disabled, [aria-disabled="true"]) {
    border-color: transparent;
    background: rgba(255, 255, 255, .055);
  }

  .ak-soft-button--danger:hover:not(:disabled, [aria-disabled="true"]) {
    border-color: color-mix(in srgb, var(--color-danger, var(--color-error, #ff8fa1)) 56%, transparent);
    background: color-mix(in srgb, var(--color-danger, var(--color-error, #ff8fa1)) 13%, transparent);
    color: var(--color-danger, var(--color-error, #ff8fa1));
  }

  .ak-soft-button--quiet.ak-soft-button--danger:hover:not(:disabled, [aria-disabled="true"]) {
    border-color: transparent;
  }
}

/* Pressed, with a finger or a mouse: a touch past hover. After the hover
   block, at the same specificity, so under a mouse the press wins. */
.ak-soft-button:active:not(:disabled, [aria-disabled="true"]) {
  border-color: rgba(255, 255, 255, .22);
  background: rgba(255, 255, 255, .095);
}

.ak-soft-button--quiet:active:not(:disabled, [aria-disabled="true"]) {
  border-color: transparent;
  background: rgba(255, 255, 255, .075);
}

.ak-soft-button--danger:active:not(:disabled, [aria-disabled="true"]) {
  border-color: color-mix(in srgb, var(--color-danger, var(--color-error, #ff8fa1)) 62%, transparent);
  background: color-mix(in srgb, var(--color-danger, var(--color-error, #ff8fa1)) 17%, transparent);
  color: var(--color-danger, var(--color-error, #ff8fa1));
}

.ak-soft-button--quiet.ak-soft-button--danger:active:not(:disabled, [aria-disabled="true"]) {
  border-color: transparent;
}

.ak-soft-button__icon {
  display: inline-flex;
  align-items: center;
  justify-content: center;
  flex: 0 0 auto;
  font-size: var(--inator-font-section);
}

.ak-soft-button__label {
  min-width: 0;
  overflow: hidden;
  text-overflow: ellipsis;
}

.ak-soft-button__spinner {
  width: 13px;
  height: 13px;
  border: 2px solid currentColor;
  border-right-color: transparent;
  border-radius: 999px;
  animation: ak-soft-spin .8s linear infinite;
}

@keyframes ak-soft-spin {
  to { transform: rotate(360deg); }
}
</style>
