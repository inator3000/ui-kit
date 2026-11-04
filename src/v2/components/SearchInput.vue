<template>
  <TextInput
    ref="input"
    v-bind="attrs"
    v-model="model"
    type="search"
    class="ik-search"
    :placeholder="placeholder"
    :clearable="clearable"
    :disabled="disabled"
    :aria-label="ariaLabel"
    inputmode="search"
    autocomplete="off"
  >
    <template #prefix>
      <svg viewBox="0 0 16 16"><circle cx="7" cy="7" r="4.5" fill="none" stroke="currentColor" stroke-width="1.5" /><path d="M10.5 10.5L14 14" fill="none" stroke="currentColor" stroke-width="1.5" stroke-linecap="round" /></svg>
    </template>
  </TextInput>
</template>

<script setup lang="ts">
// A search field: a `TextInput` of type search with a magnifier before the
// text and an × while there is text, named "Search" unless told otherwise.
// What it filters, and when, is the application's (a debounce, a request).
import { useAttrs, useTemplateRef } from 'vue'
import TextInput from './TextInput.vue'

defineOptions({ inheritAttrs: false })

withDefaults(defineProps<{
  placeholder?: string
  ariaLabel?: string
  clearable?: boolean
  disabled?: boolean
}>(), {
  placeholder: 'Search…',
  ariaLabel: 'Search',
  clearable: true,
  disabled: false,
})
const model = defineModel<string>({ default: '' })
const attrs = useAttrs()
const input = useTemplateRef<InstanceType<typeof TextInput>>('input')
defineExpose({ focus: () => input.value?.focus() })
</script>

<style>
/* The browser's own × and decoration on a search input: the kit draws its own. */
.ik-search input::-webkit-search-decoration,
.ik-search input::-webkit-search-cancel-button {
  appearance: none;
}
</style>
