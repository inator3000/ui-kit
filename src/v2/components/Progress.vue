<template>
  <div
    class="ik-progress"
    :class="{ 'ik-progress--active': active, 'ik-progress--indeterminate': indeterminate }"
    :style="{ '--ik-progress-height': `${height}px` }"
    role="progressbar"
    :aria-label="label || undefined"
    aria-valuemin="0"
    :aria-valuemax="max"
    :aria-valuenow="indeterminate ? undefined : shown"
  >
    <div class="ik-progress__fill" :style="indeterminate ? undefined : { width: `${percent}%` }" />
  </div>
</template>

<script setup lang="ts">
// How far a job is: a rail (8px tall, rounded, a faint fill) with the done
// part in the brand colour, `value` of `max`. `value` null or undefined is
// a job of unknown length: a short band slides along the rail. `active`
// draws a sheen over the done part while the job runs. The rail reports
// itself as a progressbar; `label` names it when nothing beside it does.
import { computed } from 'vue'

const props = withDefaults(defineProps<{
  value?: number | null
  max?: number
  height?: number
  active?: boolean
  label?: string
}>(), {
  value: undefined,
  max: 100,
  height: 8,
  active: false,
})

const indeterminate = computed(() => props.value === null || props.value === undefined || Number.isNaN(props.value))
const shown = computed(() => Math.min(props.max, Math.max(0, props.value ?? 0)))
const percent = computed(() => (props.max > 0 ? (shown.value / props.max) * 100 : 0))
</script>

<style>
.ik-progress {
  --ik-progress-color: var(--color-brand, var(--color-text-muted));
  position: relative;
  box-sizing: border-box;
  width: 100%;
  height: var(--ik-progress-height, 8px);
  overflow: hidden;
  border-radius: 999px;
  background: rgba(255, 255, 255, .08);
}

.ik-progress__fill {
  position: relative;
  height: 100%;
  border-radius: inherit;
  background: var(--ik-progress-color);
  transition: width .3s ease;
}

/* `active`: a sheen runs along the done part. */
.ik-progress--active .ik-progress__fill::after {
  content: '';
  position: absolute;
  inset: 0;
  border-radius: inherit;
  background: linear-gradient(90deg, transparent 0%, rgba(255, 255, 255, .35) 50%, transparent 100%);
  background-size: 200% 100%;
  animation: ik-progress-sheen 1.6s linear infinite;
}

@keyframes ik-progress-sheen {
  from { background-position: 200% 0; }
  to { background-position: -200% 0; }
}

/* Unknown length: a 40% band slides along the rail. */
.ik-progress--indeterminate .ik-progress__fill {
  width: 40%;
  animation: ik-progress-slide 1.4s ease-in-out infinite;
}

@keyframes ik-progress-slide {
  from { transform: translateX(-100%); }
  to { transform: translateX(250%); }
}

@media (prefers-reduced-motion: reduce) {
  .ik-progress__fill {
    transition: none;
  }

  .ik-progress--active .ik-progress__fill::after {
    animation: none;
    background: none;
  }

  .ik-progress--indeterminate .ik-progress__fill {
    animation-duration: 2.8s;
  }
}
</style>
