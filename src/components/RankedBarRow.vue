<template>
  <div class="inator-ranked-bar-row" :style="{ '--inator-ranked-bar-tone': tone }">
    <div class="inator-ranked-bar-row__label">
      <span v-if="$slots.leading" class="inator-ranked-bar-row__leading" aria-hidden="true">
        <slot name="leading" />
      </span>
      <span class="inator-ranked-bar-row__label-text">
        <slot name="label">{{ label }}</slot>
      </span>
    </div>

    <div
      class="inator-ranked-bar-row__track"
      role="progressbar"
      :aria-label="label || undefined"
      aria-valuemin="0"
      :aria-valuemax="safeMax"
      :aria-valuenow="progressValue"
      :aria-valuetext="String(value)"
    >
      <div class="inator-ranked-bar-row__bar" :style="{ width: `${percentage}%` }" />
    </div>

    <div class="inator-ranked-bar-row__value">
      <slot name="value">{{ value }}</slot>
    </div>
  </div>
</template>

<script setup lang="ts">
import { computed } from 'vue'

const props = withDefaults(defineProps<{
  label?: string
  value: number
  max: number
  tone?: string
}>(), {
  label: '',
  tone: 'var(--color-brand, var(--inator-color-text-muted))',
})

const safeValue = computed(() => Number.isFinite(props.value) ? Math.max(0, props.value) : 0)
const safeMax = computed(() => Number.isFinite(props.max) && props.max > 0
  ? props.max
  : Math.max(1, safeValue.value))
const progressValue = computed(() => Math.min(safeMax.value, safeValue.value))
const percentage = computed(() => (progressValue.value / safeMax.value) * 100)
</script>

<style>
.inator-ranked-bar-row {
  display: grid;
  min-width: 0;
  align-items: center;
  grid-template-columns: minmax(120px, 180px) minmax(80px, 1fr) minmax(70px, auto);
  gap: 14px;
  color: var(--color-text, #cccccc);
  font-size: var(--inator-font-body, 13px);
}

.inator-ranked-bar-row__label {
  display: flex;
  min-width: 0;
  align-items: center;
  gap: 8px;
}

.inator-ranked-bar-row__leading {
  display: inline-flex;
  width: 18px;
  flex: 0 0 18px;
  align-items: center;
  justify-content: center;
}

.inator-ranked-bar-row__label-text {
  min-width: 0;
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
}

.inator-ranked-bar-row__track {
  height: 8px;
  overflow: hidden;
  border-radius: 999px;
  background: color-mix(in srgb, white 4%, transparent);
}

.inator-ranked-bar-row__bar {
  height: 100%;
  border-radius: inherit;
  background: var(--inator-ranked-bar-tone);
  opacity: .82;
  transition: width .2s ease;
}

.inator-ranked-bar-row__value {
  color: var(--color-text, #cccccc);
  font-family: 'JetBrains Mono', ui-monospace, Menlo, monospace;
  font-size: var(--inator-font-caption, 12px);
  font-weight: 700;
  text-align: right;
  white-space: nowrap;
}

@media (max-width: 767px) {
  .inator-ranked-bar-row {
    grid-template-columns: minmax(0, 1fr) auto;
    gap: 8px 12px;
  }

  .inator-ranked-bar-row__track {
    grid-column: 1 / -1;
    grid-row: 2;
  }
}
</style>
