<template>
  <RouterLink v-if="to !== undefined" v-slot="{ href, navigate, isExactActive }" :to="to" custom>
    <a
      class="ak-action-button"
      :class="classes"
      :href="inert ? undefined : href"
      :role="inert ? 'link' : undefined"
      :aria-disabled="inert || undefined"
      :aria-current="isExactActive ? 'page' : undefined"
      :aria-busy="loading || undefined"
      @click="follow($event, navigate)"
    >
      <span v-if="loading" class="ak-action-button__spinner" aria-hidden="true" />
      <span v-else-if="$slots.icon" class="ak-action-button__icon">
        <slot name="icon" />
      </span>
      <span class="ak-action-button__label">
        <slot />
      </span>
    </a>
  </RouterLink>
  <button
    v-else
    class="ak-action-button"
    :class="classes"
    :type="htmlType"
    :disabled="inert"
    :aria-busy="loading || undefined"
    @click="emit('click', $event)"
  >
    <span v-if="loading" class="ak-action-button__spinner" aria-hidden="true" />
    <span v-else-if="$slots.icon" class="ak-action-button__icon">
      <slot name="icon" />
    </span>
    <span class="ak-action-button__label">
      <slot />
    </span>
  </button>
</template>

<script setup lang="ts">
import { computed } from 'vue'
import { RouterLink, type RouteLocationRaw } from 'vue-router'

const props = withDefaults(defineProps<{
  disabled?: boolean
  loading?: boolean
  htmlType?: 'button' | 'submit' | 'reset'
  size?: 'small' | 'medium'
  /**
   * Makes the button a link to this route: an `<a href>` that opens in a new
   * tab and reads as a link, with the button's look. While `disabled` or
   * `loading` the link has no `href` and cannot be followed.
   */
  to?: RouteLocationRaw
}>(), {
  htmlType: 'button',
  size: 'medium',
  to: undefined,
})

const emit = defineEmits<{
  (event: 'click', value: MouseEvent): void
}>()

const inert = computed(() => props.disabled || props.loading)
const classes = computed(() => [`ak-action-button--${props.size}`, { 'ak-action-button--loading': props.loading }])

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
.ak-action-button {
  display: inline-flex;
  align-items: center;
  justify-content: center;
  box-sizing: border-box;
  gap: 8px;
  min-height: 34px;
  color: var(--color-brand, var(--inator-color-text-muted));
  /* The brand at 12% over whatever the button sits on, as v2's Button. */
  background: color-mix(
    in srgb,
    var(--color-brand, var(--inator-color-text-muted)) 12%,
    transparent
  );
  border: 1px solid color-mix(in srgb, var(--color-brand, var(--inator-color-text-muted)) 52%, transparent);
  border-radius: 8px;
  cursor: pointer;
  font-family: Inter, system-ui, -apple-system, BlinkMacSystemFont, "Segoe UI", sans-serif;
  font-size: var(--inator-font-control);
  font-weight: 700;
  letter-spacing: 0;
  line-height: 1.2;
  padding: 9px 14px;
  text-decoration: none;
  transition: background-color .15s, border-color .15s, color .15s, opacity .15s;
  user-select: none;
  white-space: nowrap;
}

@media (hover: hover) and (pointer: fine) {
  .ak-action-button:hover:not(:disabled, [aria-disabled="true"]) {
    color: var(--color-brand-fg, #1a1207);
    background: var(--color-brand, var(--inator-color-text-muted));
    border-color: var(--color-brand, var(--inator-color-text-muted));
  }
}

.ak-action-button:active:not(:disabled, [aria-disabled="true"]) {
  color: var(--color-brand-fg, #1a1207);
  background: color-mix(in oklab, var(--color-brand, var(--inator-color-text-muted)), black 10%);
  border-color: color-mix(in oklab, var(--color-brand, var(--inator-color-text-muted)), black 10%);
}

.ak-action-button:focus-visible {
  outline: 2px solid color-mix(in oklab, var(--color-brand, var(--inator-color-text-muted)), white 18%);
  outline-offset: 2px;
}

.ak-action-button:is(:disabled, [aria-disabled="true"]) {
  color: var(--color-text-disabled, #66666d);
  background: color-mix(in srgb, var(--color-text-disabled, #66666d) 10%, transparent);
  border-color: color-mix(in srgb, var(--color-text-disabled, #66666d) 32%, transparent);
  cursor: not-allowed;
}

.ak-action-button--small {
  min-height: 30px;
  gap: 6px;
  padding: 7px 11px;
  font-size: var(--inator-font-body);
}

.ak-action-button__icon {
  display: inline-flex;
  align-items: center;
  justify-content: center;
  flex: 0 0 auto;
}

.ak-action-button__label {
  min-width: 0;
}

.ak-action-button__spinner {
  width: 13px;
  height: 13px;
  border: 2px solid currentColor;
  border-right-color: transparent;
  border-radius: 999px;
  animation: ak-action-spin .8s linear infinite;
}

@keyframes ak-action-spin {
  to { transform: rotate(360deg); }
}
</style>
