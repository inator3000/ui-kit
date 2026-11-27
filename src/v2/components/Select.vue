<template>
  <span v-bind="rootAttrs" class="ik-control ik-select" :class="{ 'ik-control--disabled': disabled, 'ik-select--empty': index === -1, 'ik-select--kit': kit }">
    <!-- The value as it shows closed: the kit's own line, cut with "…" before the chevron. The select's own text is clear (a browser cuts it under the chevron, base-select wraps it); the select, after it and so under it (this line is positioned), takes the pointer and is what a screen reader reads. -->
    <span class="ik-select__value" aria-hidden="true">{{ index === -1 ? placeholder : options[index]!.label }}</span>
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
// so the list opens inside a dialog and as the system's on a phone. On a
// desktop, where the browser lets a page draw the list (`appearance:
// base-select`, Chromium), it is the kit's: the ComboBox's panel, rows and
// headings; the others open their own list, in the dark. Options keep their type (a
// number stays a number); `group` on an option puts it under a heading.
// For a list to search through or several choices, the ComboBox.
import { computed, useAttrs, useTemplateRef } from 'vue'
import { splitAttrs } from '../attrs'
import type { SelectOption } from './select'
import '../styles/control.css'
import '../styles/popup.css'

defineOptions({ inheritAttrs: false })

// The kit draws the list where the browser hands it over (`appearance:
// base-select`, Chromium) and there is a pointer to pick with: a phone keeps
// the system's picker, which base-select gives up. Read once: the class is
// what the sheet keys on, so the gate is in one place.
const kit = typeof CSS !== 'undefined' && typeof CSS.supports === 'function' && CSS.supports('appearance', 'base-select')
  && typeof matchMedia === 'function' && matchMedia('(hover: hover) and (pointer: fine)').matches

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
  overflow: hidden;
  color: transparent; /* the value is .ik-select__value's; its options keep their colour */
  color-scheme: dark; /* the browser's own list, where it draws it, in the dark */
  cursor: pointer;
}

/* The chosen value (or the placeholder) on one line over the select, as
   wide as the select's text, cut with "…" 34px from the end: the chevron's
   16px, its 11px inset and a 7px gap. */
.ik-select__value {
  position: absolute;
  inset: 0 34px 0 var(--ik-control-padding);
  overflow: hidden;
  line-height: var(--ik-control-height);
  white-space: nowrap;
  text-overflow: ellipsis;
  pointer-events: none;
}

.ik-select--empty .ik-select__value {
  color: var(--ik-control-placeholder);
}

.ik-select__input option,
.ik-select__input optgroup {
  background: var(--color-surface-2);
  color: var(--color-text-strong);
}

/* The list as the kit's (`.ik-select--kit`, see the script): the panel and
   rows of `popup.css`; the browser's own chevron and check marks stay out,
   the control keeps its chevron, which turns while the list is open. */
.ik-select--kit .ik-select__input,
.ik-select--kit .ik-select__input::picker(select) {
  appearance: base-select;
}

.ik-select--kit .ik-select__input {
  display: flex;
  align-items: center;
}

.ik-select--kit .ik-select__input::picker-icon {
  display: none;
}

.ik-select--kit .ik-select__input::picker(select) {
  min-width: anchor-size(width);
  max-height: min(320px, 50vh);
  margin: 4px 0;
}

.ik-select--kit .ik-select__input option::checkmark {
  display: none;
}

/* The options under a group heading take the row's font back. */
.ik-select--kit .ik-select__input optgroup {
  background: transparent;
}

.ik-select--kit .ik-select__input optgroup > option {
  color: var(--color-text-strong);
  font-size: 14px;
  font-weight: 400;
  letter-spacing: normal;
  text-transform: none;
}

/* The placeholder row when it is only a way back to null: muted. */
.ik-select--kit .ik-select__input option[value="-1"] {
  color: var(--ik-control-placeholder);
}

.ik-select--kit .ik-select__input:open + .ik-select__chevron svg {
  transform: rotate(180deg);
}

.ik-select__chevron {
  position: absolute;
  right: 0;
  pointer-events: none;
}

/* Disabled: no chevron, nothing opens (the control's look is control.css's). */
.ik-control--disabled .ik-select__chevron {
  display: none;
}
</style>
