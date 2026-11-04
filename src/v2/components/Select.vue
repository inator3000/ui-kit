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
  color-scheme: dark; /* the browser's own list, where it draws it, in the dark */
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

/* The list as the kit's, where the browser hands it over and there is a
   pointer to pick with: the ComboBox's panel (6px padding, a 10px radius,
   surface-2 under a border and a shadow), 34px rows on a 7px radius, the
   one under the pointer or the keyboard lit, the chosen one in the brand
   colour, headings small caps. The browser's own chevron and check marks
   stay out; the control keeps its own chevron. A phone keeps the system's
   picker: base-select gives that up, and the page's list is no match for
   it there. */
@supports (appearance: base-select) {
  @media (hover: hover) and (pointer: fine) {
    .ik-select__input,
    .ik-select__input::picker(select) {
      appearance: base-select;
    }

    .ik-select__input {
      display: flex;
      align-items: center;
    }

    .ik-select__input::picker-icon {
      display: none;
    }

    .ik-select__input::picker(select) {
      box-sizing: border-box;
      min-width: anchor-size(width);
      max-height: min(320px, 50vh);
      margin: 4px 0;
      padding: 6px;
      overflow-y: auto;
      overscroll-behavior: contain;
      border: 1px solid var(--color-border);
      border-radius: 10px;
      background: var(--color-surface-2);
      color: var(--color-text-strong);
      box-shadow: 0 12px 32px rgba(0, 0, 0, .45), 0 2px 8px rgba(0, 0, 0, .3);
      font-size: 14px;
    }

    .ik-select__input option {
      display: flex;
      align-items: center;
      min-height: 34px;
      padding: 6px 10px;
      border-radius: 7px;
      background: transparent;
      cursor: pointer;
    }

    .ik-select__input option::checkmark {
      display: none;
    }

    .ik-select__input option:hover,
    .ik-select__input option:focus-visible {
      background: rgba(255, 255, 255, .07);
      outline: none;
    }

    .ik-select__input option:checked {
      color: var(--color-brand, var(--color-text-strong));
    }

    .ik-select__input option:disabled {
      opacity: .45;
      cursor: not-allowed;
    }

    /* A group's heading is the optgroup's own text (its `label`); the
       options under it take the row's font back. */
    .ik-select__input optgroup {
      padding: 8px 0 0;
      background: transparent;
      color: var(--color-text-dim);
      font-size: 11px;
      font-weight: 600;
      letter-spacing: .06em;
      text-transform: uppercase;
    }

    .ik-select__input optgroup > option {
      color: var(--color-text-strong);
      font-size: 14px;
      font-weight: 400;
      letter-spacing: normal;
      text-transform: none;
    }

    /* The placeholder row when it is only a way back to null: muted. */
    .ik-select__input option[value="-1"] {
      color: var(--ik-control-placeholder);
    }
  }
}

.ik-select__chevron {
  position: absolute;
  right: 0;
  pointer-events: none;
}
</style>
