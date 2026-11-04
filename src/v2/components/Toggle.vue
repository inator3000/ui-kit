<template>
  <input
    v-bind="attrs"
    class="ik-toggle"
    type="checkbox"
    role="switch"
    :checked="modelValue"
    :disabled="disabled"
    :aria-checked="modelValue"
    @change="emit('update:modelValue', ($event.target as HTMLInputElement).checked)"
  >
</template>

<script setup lang="ts">
// A switch: a native checkbox with `role="switch"`, drawn as a 40×22 rail
// with an 18px knob, filled with the brand colour when on. Name it with
// `aria-label` or `aria-labelledby`, or put it in a `ToggleField`.
import { useAttrs } from 'vue'

defineOptions({ inheritAttrs: false })

withDefaults(defineProps<{
  modelValue?: boolean
  disabled?: boolean
}>(), {
  modelValue: false,
  disabled: false,
})
const emit = defineEmits<{ 'update:modelValue': [value: boolean] }>()
const attrs = useAttrs()
</script>

<style>
.ik-toggle {
  --ik-toggle-color: var(--color-brand, var(--color-text-muted));
  --ik-toggle-bezier: cubic-bezier(.4, 0, .2, 1);
  appearance: none;
  position: relative;
  flex: none;
  box-sizing: border-box;
  width: 40px;
  height: 22px;
  margin: 0;
  border: 0;
  border-radius: 11px;
  background: rgba(255, 255, 255, .2);
  vertical-align: middle;
  cursor: pointer;
  transition: opacity .3s var(--ik-toggle-bezier), background .3s var(--ik-toggle-bezier), box-shadow .3s var(--ik-toggle-bezier);
}

.ik-toggle::before {
  content: '';
  position: absolute;
  top: 2px;
  left: 2px;
  width: 18px;
  height: 18px;
  border-radius: 9px;
  background: #fff;
  box-shadow: 0 2px 4px 0 rgba(0, 0, 0, .4);
  transition: left .3s var(--ik-toggle-bezier), width .3s var(--ik-toggle-bezier);
}

.ik-toggle:checked {
  background: var(--ik-toggle-color);
}

.ik-toggle:checked::before {
  left: 20px;
}

/* The knob stretches while pressed. */
.ik-toggle:active:not(:disabled)::before {
  width: 24px;
}

.ik-toggle:checked:active:not(:disabled)::before {
  left: 14px;
}

.ik-toggle:focus-visible {
  outline: none;
  box-shadow: 0 0 0 2px color-mix(in srgb, var(--ik-toggle-color) 45%, transparent);
}

.ik-toggle:disabled {
  cursor: not-allowed;
  opacity: .38;
}

@media (prefers-reduced-motion: reduce) {
  .ik-toggle,
  .ik-toggle::before {
    transition: none;
  }
}
</style>
