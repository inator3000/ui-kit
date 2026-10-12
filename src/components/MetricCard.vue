<template>
  <component
    :is="as"
    class="inator-metric-card"
    :class="[
      `inator-metric-card--${tone}`,
      `inator-metric-card--${surface}`,
      `inator-metric-card--value-${valueSize}`,
      {
        'inator-metric-card--compact': compact,
        'inator-metric-card--interactive': interactive || as === 'button',
      },
    ]"
    :style="color ? { '--inator-metric-card-color': color } : undefined"
    :type="as === 'button' ? 'button' : undefined"
  >
    <div v-if="label || $slots.label || $slots.trend" class="inator-metric-card__header">
      <div v-if="label || $slots.label" class="inator-metric-card__label">
        <slot name="label">{{ label }}</slot>
      </div>
      <div v-if="$slots.trend" class="inator-metric-card__trend">
        <slot name="trend" />
      </div>
    </div>

    <div v-if="$slots.value || value !== undefined" class="inator-metric-card__value">
      <slot name="value">{{ displayValue }}</slot>
    </div>

    <div v-if="$slots.default" class="inator-metric-card__content">
      <slot />
    </div>

    <div v-if="$slots.meta" class="inator-metric-card__meta">
      <slot name="meta" />
    </div>
  </component>
</template>

<script setup lang="ts">
import { computed } from 'vue'
import { formatCount } from '../runtime/numbers'

const props = withDefaults(defineProps<{
  as?: string
  label?: string
  /** A number is shown as a grouped count (`formatCount`), null as "—". The `value` slot wins. */
  value?: number | string | null
  tone?: 'neutral' | 'brand' | 'positive' | 'negative' | 'info'
  surface?: 'inset' | 'page'
  valueSize?: 'sm' | 'md' | 'lg'
  color?: string
  compact?: boolean
  interactive?: boolean
}>(), {
  as: 'article',
  label: '',
  tone: 'neutral',
  surface: 'inset',
  valueSize: 'sm',
  color: '',
  compact: false,
  interactive: false,
  value: undefined,
})

const displayValue = computed(() => (
  typeof props.value === 'string' ? props.value : formatCount(props.value)
))
</script>

<style>
.inator-metric-card {
  --inator-metric-card-tone: var(--color-text-muted, #a0a0a8);
  --inator-metric-card-active-color: var(--inator-metric-card-color, var(--inator-metric-card-tone));
  display: flex;
  min-width: 0;
  flex-direction: column;
  gap: 10px;
  padding: 18px 20px;
  overflow: hidden;
  border: 1px solid var(--inator-metric-card-border, var(--color-border, #2a2a2e));
  border-radius: var(--inator-metric-card-radius, 10px);
  background: var(--inator-metric-card-background, color-mix(in srgb, white 1.8%, transparent));
  color: var(--color-text, #cccccc);
}

button.inator-metric-card {
  width: 100%;
  appearance: none;
  font: inherit;
  text-align: left;
}

.inator-metric-card--brand { --inator-metric-card-tone: var(--color-brand, var(--inator-color-text-muted)); }
.inator-metric-card--positive { --inator-metric-card-tone: var(--color-success, #5be7a9); }
.inator-metric-card--negative { --inator-metric-card-tone: var(--color-danger, #ff8fa1); }
.inator-metric-card--info { --inator-metric-card-tone: var(--color-info, #7dd3fc); }

.inator-metric-card--page {
  --inator-metric-card-border: var(--inator-page-card-border, var(--color-border, #2a2a2e));
  --inator-metric-card-radius: var(--inator-page-card-radius, 14px);
  --inator-metric-card-background: var(--inator-page-card-background, var(--color-surface-1, #1d1d20));
  padding: var(--inator-page-card-padding, 20px);
}

.inator-metric-card--compact {
  gap: 8px;
  padding: 14px 16px;
}

.inator-metric-card--interactive {
  cursor: pointer;
  transition: border-color .15s ease, background-color .15s ease, transform .15s ease;
}

.inator-metric-card--interactive:hover {
  border-color: color-mix(in srgb, var(--inator-metric-card-active-color) 42%, var(--color-border, #2a2a2e));
  background: color-mix(in srgb, var(--inator-metric-card-active-color) 7%, var(--color-surface-1, #1d1d20));
}

.inator-metric-card--interactive:active { transform: translateY(1px); }

.inator-metric-card--interactive:focus-visible {
  outline: 2px solid color-mix(in srgb, var(--inator-metric-card-active-color) 62%, transparent);
  outline-offset: 2px;
}

.inator-metric-card__header {
  display: flex;
  min-width: 0;
  align-items: baseline;
  justify-content: space-between;
  gap: 10px;
}

.inator-metric-card__label {
  min-width: 0;
  overflow: hidden;
  color: var(--color-text-dim, #90909a);
  font-family: 'JetBrains Mono', ui-monospace, Menlo, monospace;
  font-size: 10px;
  font-weight: 700;
  letter-spacing: .14em;
  text-overflow: ellipsis;
  text-transform: uppercase;
  white-space: nowrap;
}

.inator-metric-card__trend {
  flex: 0 0 auto;
  color: var(--inator-metric-card-active-color);
  font-family: 'JetBrains Mono', ui-monospace, Menlo, monospace;
  font-size: var(--inator-font-caption, 12px);
  font-weight: 700;
}

.inator-metric-card__value {
  min-width: 0;
  color: var(--inator-metric-card-active-color);
  font-family: 'JetBrains Mono', ui-monospace, Menlo, monospace;
  font-size: 24px;
  font-weight: 700;
  letter-spacing: -.02em;
  line-height: 1.1;
}

.inator-metric-card--value-md .inator-metric-card__value { font-size: 28px; }
.inator-metric-card--value-lg .inator-metric-card__value { font-size: 36px; }

.inator-metric-card__content,
.inator-metric-card__meta { min-width: 0; }

.inator-metric-card__content { color: var(--inator-metric-card-active-color); }

.inator-metric-card__meta {
  color: var(--color-text-dim, #90909a);
  font-size: var(--inator-font-caption, 12px);
}
</style>
