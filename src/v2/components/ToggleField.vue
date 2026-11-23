<template>
  <div class="ik-toggle-field" :class="{ 'ik-toggle-field--disabled': disabled }">
    <div class="ik-toggle-field__copy">
      <label :id="labelId" :for="inputId" class="ik-toggle-field__label">{{ label }}</label>
      <div v-if="note || (!perState && slots.description)" :id="descriptionId" class="ik-toggle-field__description">
        <template v-if="perState">{{ note }}</template>
        <slot v-else name="description">{{ note }}</slot>
      </div>
    </div>
    <Toggle
      :id="inputId"
      v-model="model"
      :disabled="disabled"
      :aria-labelledby="labelId"
      :aria-describedby="note || (!perState && slots.description) ? descriptionId : undefined"
    />
  </div>
</template>

<script setup lang="ts">
// A switch with its name and a note, on a faint surface: the label at the
// left, the switch at the right edge. One `description` for both states, or
// `onDescription` / `offDescription` for a note per state, which the kit
// starts with "On: " / "Off: " so the reader knows which state it describes.
import { computed, useId, useSlots } from 'vue'
import Toggle from './Toggle.vue'

const props = withDefaults(defineProps<{
  label: string
  description?: string
  onDescription?: string
  offDescription?: string
  disabled?: boolean
}>(), {
  description: '',
  onDescription: '',
  offDescription: '',
  disabled: false,
})
const model = defineModel<boolean>({ default: false })
const slots = useSlots()
const labelId = useId()
const inputId = useId()
const descriptionId = useId()

const perState = computed(() => Boolean(props.onDescription || props.offDescription))
const note = computed(() => {
  if (!perState.value) return props.description
  const text = model.value ? props.onDescription : props.offDescription
  if (!text) return ''
  return `${model.value ? 'On' : 'Off'}: ${text}`
})
</script>

<style>
.ik-toggle-field {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 16px;
  min-width: 0;
  padding: 12px 13px;
  border: 1px solid var(--color-divider, #1f1f23);
  border-radius: 9px;
  background: var(--color-surface-raised-card, #242427);
}

.ik-toggle-field--disabled {
  opacity: .6;
}

.ik-toggle-field__copy {
  min-width: 0;
}

.ik-toggle-field__label {
  display: block;
  color: var(--color-text-strong);
  font-size: 13px;
  font-weight: 650;
  cursor: pointer;
}

.ik-toggle-field__description {
  margin-top: 3px;
  color: var(--color-text-dim);
  font-size: 11px;
  line-height: 1.4;
}
</style>
