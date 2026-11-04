<template>
  <span v-bind="rootAttrs" class="ik-control ik-select" :class="{ 'ik-control--disabled': disabled, 'ik-select--empty': index === -1 }">
    <select
      ref="select"
      v-bind="inputAttrs"
      class="ik-control__input ik-select__input"
      :value="index"
      :disabled="disabled"
      @change="onChange"
    >
      <!-- The placeholder row: in the list when clearable (picking it is the way to null, so it stays even without a placeholder text), else hidden and disabled, only there while nothing is chosen. -->
      <option v-if="placeholder || clearable || index === -1" value="-1" :disabled="!clearable" :hidden="!clearable">{{ placeholder }}</option>
      <template v-for="group in groups" :key="group.label ?? ''">
        <optgroup v-if="group.label" :label="group.label">
          <option v-for="item in group.items" :key="item.index" :value="item.index" :disabled="item.option.disabled">{{ item.option.label }}</option>
        </optgroup>
        <option v-for="item in group.label ? [] : group.items" :key="item.index" :value="item.index" :disabled="item.option.disabled">{{ item.option.label }}</option>
      </template>
    </select>
    <span class="ik-control__affix ik-control__affix--suffix ik-select__chevron" aria-hidden="true">
      <svg viewBox="0 0 16 16"><path d="M4 6l4 4 4-4" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round" /></svg>
    </span>
  </span>
</template>

<script setup lang="ts" generic="T extends string | number">
// One choice from a list: the browser's own `<select>` in the kit's control,
// so the list opens inside a dialog and as the system's on a phone. Options
// keep their type (a number stays a number); `group` on an option puts it
// under a heading. For a list to search through or several choices, the
// ComboBox.
import { computed, useAttrs, useTemplateRef } from 'vue'
import { splitAttrs } from '../attrs'
import type { SelectOption } from './select'
import '../styles/control.css'

defineOptions({ inheritAttrs: false })

const props = withDefaults(defineProps<{
  modelValue?: T | null
  options: readonly SelectOption<T>[]
  placeholder?: string
  disabled?: boolean
  /** Picking the placeholder again sets `null`. */
  clearable?: boolean
}>(), {
  modelValue: null,
  placeholder: '',
  disabled: false,
  clearable: false,
})
const emit = defineEmits<{ 'update:modelValue': [value: T | null] }>()
const { root: rootAttrs, input: inputAttrs } = splitAttrs(useAttrs())
const select = useTemplateRef<HTMLSelectElement>('select')

const index = computed(() => props.options.findIndex(option => option.value === props.modelValue))
const groups = computed(() => {
  const seen = new Map<string | undefined, { label?: string; items: { index: number; option: SelectOption<T> }[] }>()
  props.options.forEach((option, i) => {
    const group = seen.get(option.group) ?? { label: option.group, items: [] }
    group.items.push({ index: i, option })
    seen.set(option.group, group)
  })
  return [...seen.values()]
})

function onChange(event: Event) {
  const i = Number((event.target as HTMLSelectElement).value)
  emit('update:modelValue', i >= 0 ? props.options[i]!.value : null)
}
defineExpose({ focus: () => select.value?.focus() })
</script>

<style>
.ik-select__input {
  padding-right: 34px;
  cursor: pointer;
}

.ik-select--empty .ik-select__input {
  color: var(--ik-control-placeholder);
}

.ik-select__input option,
.ik-select__input optgroup {
  background: var(--color-surface-2);
  color: var(--color-text-strong);
}

.ik-select__chevron {
  position: absolute;
  right: 0;
  pointer-events: none;
}
</style>
