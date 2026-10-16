<script setup lang="ts">
import { useId } from 'vue'
import { NSwitch } from 'naive-ui'

withDefaults(defineProps<{
  label: string
  description?: string
  disabled?: boolean
  size?: 'small' | 'medium' | 'large'
}>(), {
  description: '',
  // undefined, not false: naive-ui then takes the disabled state of the
  // surrounding NForm / NFormItem, as it does for its own controls (#72).
  disabled: undefined,
  size: 'medium',
})

const model = defineModel<boolean>({ default: false })
const labelId = useId()
const descriptionId = useId()
</script>

<template>
  <div class="inator-toggle-field" role="group" :aria-labelledby="labelId">
    <div class="inator-toggle-field__copy">
      <div :id="labelId" class="inator-toggle-field__label">{{ label }}</div>
      <div
        v-if="description || $slots.description"
        :id="descriptionId"
        class="inator-toggle-field__description"
      >
        <slot name="description">{{ description }}</slot>
      </div>
    </div>
    <n-switch
      v-model:value="model"
      :size="size"
      :disabled="disabled"
      :aria-labelledby="labelId"
      :aria-describedby="description || $slots.description ? descriptionId : undefined"
    />
  </div>
</template>

<style>
.inator-toggle-field {
  display: flex;
  min-width: 0;
  align-items: center;
  justify-content: space-between;
  gap: 16px;
  padding: 12px 13px;
  border: 1px solid var(--color-divider, #1f1f23);
  border-radius: 9px;
  background: rgba(255, 255, 255, .025);
}

.inator-toggle-field__copy {
  min-width: 0;
}

.inator-toggle-field__label {
  color: var(--color-text-strong, #e2e3e5);
  font-size: var(--inator-font-body, 13px);
  font-weight: 650;
}

.inator-toggle-field__description {
  margin-top: 3px;
  color: var(--color-text-dim, #90909a);
  font-size: var(--inator-font-label, 11px);
  line-height: 1.4;
}
</style>
