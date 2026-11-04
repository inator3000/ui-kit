<template>
  <label class="ik-radio" :class="{ 'ik-radio--disabled': off }">
    <input
      v-bind="attrs"
      class="ik-radio__input"
      type="radio"
      :name="group?.name"
      :checked="checked"
      :disabled="off"
      @change="group?.pick(value)"
    >
    <span class="ik-radio__dot" aria-hidden="true" />
    <span class="ik-radio__copy">
      <span class="ik-radio__label"><slot /></span>
      <span v-if="description" class="ik-radio__description">{{ description }}</span>
    </span>
  </label>
</template>

<script setup lang="ts">
// One of a `RadioGroup`'s choices: a native radio drawn as a 16px ring, a
// brand dot when chosen; its label in the default slot, a `description`
// under it.
import { computed, inject, useAttrs } from 'vue'
import { RADIO_GROUP } from './radioGroup'

defineOptions({ inheritAttrs: false })

const props = withDefaults(defineProps<{
  value: string | number | boolean
  disabled?: boolean
  description?: string
}>(), {
  disabled: false,
  description: '',
})
const attrs = useAttrs()
const group = inject(RADIO_GROUP, null)
const checked = computed(() => group?.value.value === props.value)
const off = computed(() => props.disabled || Boolean(group?.disabled.value))
</script>

<style>
.ik-radio {
  --ik-radio-color: var(--color-brand, var(--color-text-muted));
  position: relative;
  display: inline-flex;
  align-items: flex-start;
  gap: 9px;
  min-width: 0;
  cursor: pointer;
}

.ik-radio--disabled {
  cursor: not-allowed;
  opacity: .5;
}

.ik-radio__input {
  position: absolute;
  width: 1px;
  height: 1px;
  margin: 0;
  opacity: 0;
  pointer-events: none;
}

.ik-radio__dot {
  display: inline-grid;
  flex: none;
  place-content: center;
  box-sizing: border-box;
  width: 16px;
  height: 16px;
  margin-top: 2px;
  border: 1px solid color-mix(in srgb, var(--color-text-dim) 60%, transparent);
  border-radius: 50%;
  background: var(--color-input-bg, var(--color-surface-2));
  transition: border-color .12s;
}

.ik-radio__dot::before {
  content: '';
  width: 8px;
  height: 8px;
  border-radius: 50%;
  background: var(--ik-radio-color);
  transform: scale(0);
  transition: transform .12s ease;
}

.ik-radio__input:checked + .ik-radio__dot {
  border-color: var(--ik-radio-color);
}

.ik-radio__input:checked + .ik-radio__dot::before {
  transform: scale(1);
}

.ik-radio__input:focus-visible + .ik-radio__dot {
  outline: 2px solid color-mix(in srgb, var(--ik-radio-color) 70%, transparent);
  outline-offset: 2px;
}

.ik-radio__copy {
  display: grid;
  gap: 2px;
  min-width: 0;
}

.ik-radio__label {
  color: var(--color-text-strong);
  font-size: 14px;
  line-height: 20px;
}

.ik-radio__description {
  color: var(--color-text-muted);
  font-size: 12px;
  line-height: 1.4;
}
</style>
