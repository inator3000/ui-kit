<script setup lang="ts">
import { NSelect, type SelectOption } from 'naive-ui'
import { vFocusLabel } from '../directives/focusLabel'
import type { FormSelectOption, FormSelectValue } from './formSelect'

withDefaults(defineProps<{
  value?: FormSelectValue
  options: FormSelectOption[]
  disabled?: boolean
  loading?: boolean
  clearable?: boolean
  filterable?: boolean
  placeholder?: string
  consistentMenuWidth?: boolean
  ariaLabel?: string
}>(), {
  value: null,
  // undefined, not false: naive-ui then takes the disabled state of the
  // surrounding NForm / NFormItem, as it does for its own controls (#72).
  disabled: undefined,
  loading: false,
  clearable: false,
  filterable: false,
  placeholder: '',
  consistentMenuWidth: true,
  ariaLabel: undefined,
})

const emit = defineEmits<{
  'update:value': [value: FormSelectValue]
}>()

function updateValue(value: string | number | null, _option: SelectOption | null): void {
  emit('update:value', value)
}
</script>

<template>
  <NSelect
    class="inator-form-select"
    :value="value"
    :options="options"
    :disabled="disabled"
    :loading="loading"
    :clearable="clearable"
    :filterable="filterable"
    :placeholder="placeholder"
    v-focus-label="ariaLabel"
    :consistent-menu-width="consistentMenuWidth"
    @update:value="updateValue"
  />
</template>

<style scoped>
.inator-form-select {
  width: 100%;
  min-width: 0;
}

.inator-form-select :deep(.n-base-selection) {
  --n-border-radius: 9px !important;
  /* naive-ui paints the field on the label; an opaque layer here would show
     through its translucent fill and darken the select next to an NInput. */
  background: var(--inator-form-select-background, transparent);
}
</style>
