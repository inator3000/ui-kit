<template>
  <n-input
    v-bind="$attrs"
    v-model:value="value"
    class="inator-search-input"
    :clearable="clearable"
    :disabled="disabled"
    :placeholder="placeholder"
    :size="size"
    :input-props="inputProps"
  >
    <template #prefix>
      <n-icon aria-hidden="true" :component="SearchOutline" />
    </template>
  </n-input>
</template>

<script setup lang="ts">
import { SearchOutline } from '@vicons/ionicons5'
import { NIcon, NInput, type InputProps } from 'naive-ui'
import { computed, useAttrs } from 'vue'

defineOptions({ inheritAttrs: false })

const props = withDefaults(defineProps<{
  placeholder?: string
  ariaLabel?: string
  clearable?: boolean
  disabled?: boolean
  size?: 'tiny' | 'small' | 'medium' | 'large'
}>(), {
  placeholder: 'Search…',
  ariaLabel: 'Search',
  clearable: true,
  // undefined, not false: naive-ui then takes the disabled state of the
  // surrounding NForm / NFormItem, as it does for its own controls (#72).
  disabled: undefined,
  size: 'medium',
})

const value = defineModel<string>({ default: '' })

// The name belongs on the text field a keyboard and a screen reader land on,
// not on naive-ui's wrapper. Input props an application passes still apply.
const attrs = useAttrs()
const inputProps = computed(() => ({
  'aria-label': props.ariaLabel,
  ...((attrs['input-props'] ?? attrs.inputProps) as InputProps['inputProps']),
}))
</script>

<style>
.inator-search-input {
  --inator-filter-control-background: rgba(255,255,255,.05);
  --inator-filter-control-disabled-background: rgba(255,255,255,.015);
  --inator-filter-control-boundary: rgba(255,255,255,.065);
  --inator-filter-control-placeholder: rgba(255,255,255,.5);
  min-width: 0;
  border-radius: 9px;
  background: var(--inator-filter-control-background);
}

.inator-search-input:not(.n-input--disabled) {
  box-shadow: inset 0 0 0 1px var(--inator-filter-control-boundary);
}

.inator-search-input:not(.n-input--disabled) .n-input__placeholder,
.inator-search-input:not(.n-input--disabled) .n-input__prefix {
  color: var(--inator-filter-control-placeholder);
}

.inator-search-input.n-input--disabled {
  background: var(--inator-filter-control-disabled-background);
}
</style>
