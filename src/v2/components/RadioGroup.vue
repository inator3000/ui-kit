<template>
  <div class="ik-radios" :class="{ 'ik-radios--row': direction === 'row' }" role="radiogroup" v-bind="attrs">
    <slot />
  </div>
</template>

<script setup lang="ts" generic="T extends string | number | boolean">
// The radios of one choice: `Radio`s in the default slot share this group's
// name and value, one under another (or in a `row`). The value is whatever
// the chosen Radio carries, typed.
import { computed, provide, useAttrs, useId } from 'vue'
import { RADIO_GROUP } from './radioGroup'

defineOptions({ inheritAttrs: false })

const props = withDefaults(defineProps<{
  modelValue?: T | null
  disabled?: boolean
  direction?: 'column' | 'row'
}>(), {
  modelValue: null,
  disabled: false,
  direction: 'column',
})
const emit = defineEmits<{ 'update:modelValue': [value: T] }>()
const attrs = useAttrs()

provide(RADIO_GROUP, {
  name: useId(),
  value: computed(() => props.modelValue),
  disabled: computed(() => props.disabled),
  pick: value => emit('update:modelValue', value as T),
})
</script>

<style>
.ik-radios {
  display: grid;
  gap: 10px;
  min-width: 0;
}

.ik-radios--row {
  display: flex;
  flex-wrap: wrap;
  gap: 8px 18px;
}
</style>
