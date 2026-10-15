<script setup lang="ts" generic="T extends SegmentedPickerValue">
import { computed, h, ref } from 'vue'
import { Checkmark, ChevronDown } from '@vicons/ionicons5'
import { NIcon } from 'naive-ui'
import { useMediaQuery } from '../composables/useMediaQuery'
import { INATOR_MOBILE_BREAKPOINT } from '../constants'
import ActionMenu from './ActionMenu.vue'
import type { ActionMenuOption } from './actionMenu'
import type { SegmentedPickerValue } from './segmentedPicker'
import type { SelectChipOption } from './selectChip'

const props = withDefaults(defineProps<{
  /** One of the options' values (they, not the model, decide the type). */
  modelValue: NoInfer<T>
  options: readonly SelectChipOption<T>[]
  /** Names the chip for assistive technology and titles the phone sheet. */
  ariaLabel?: string
  disabled?: boolean
}>(), {
  ariaLabel: 'Choose an option',
  disabled: false,
})

const emit = defineEmits<{
  (event: 'update:modelValue', value: T): void
}>()

const show = ref(false)

// ActionMenu opens an action sheet on phones and a dropdown elsewhere.
const isMobile = useMediaQuery(`(max-width: ${INATOR_MOBILE_BREAKPOINT}px)`)

const selected = computed(() => props.options.find(option => option.value === props.modelValue))

// Keyed by position: an option's value may be null, which a menu key cannot be.
const menuOptions = computed<ActionMenuOption[]>(() => props.options.map((option, index) => {
  const current = option.value === props.modelValue
  return {
    key: index,
    disabled: option.disabled,
    label: () => h('span', {
      class: ['inator-select-chip__row', current && 'inator-select-chip__row--selected'],
    }, [
      h('span', { class: 'inator-select-chip__row-label' }, option.menuLabel ?? option.label),
      current
        ? h(NIcon, { class: 'inator-select-chip__check', component: Checkmark, size: 19, 'aria-label': 'selected', role: 'img' })
        : null,
    ]),
  }
}))

function choose(key: string | number) {
  const option = props.options[Number(key)]
  if (!option || option.disabled || option.value === props.modelValue) return
  emit('update:modelValue', option.value)
}
</script>

<template>
  <ActionMenu
    v-model:show="show"
    class="inator-select-chip__menu"
    :options="menuOptions"
    :aria-label="ariaLabel"
    :disabled="disabled"
    placement="bottom-end"
    @select="choose"
  >
    <template #trigger>
      <button
        type="button"
        class="inator-select-chip"
        :disabled="disabled"
        :aria-label="selected ? `${ariaLabel}: ${selected.label}` : ariaLabel"
        :aria-haspopup="isMobile ? 'dialog' : 'menu'"
        :aria-expanded="show"
      >
        <span class="inator-select-chip__label">{{ selected?.label }}</span>
        <n-icon class="inator-select-chip__chevron" :component="ChevronDown" :size="13" aria-hidden="true" />
      </button>
    </template>
  </ActionMenu>
</template>

<style>
.inator-select-chip {
  appearance: none;
  display: inline-flex;
  flex: none;
  align-items: center;
  gap: 4px;
  box-sizing: border-box;
  height: 28px;
  padding: 0 8px 0 11px;
  border: 1px solid rgba(255, 255, 255, .08);
  border-radius: 999px;
  background: rgba(255, 255, 255, .05);
  color: var(--color-text-strong, #e2e3e5);
  font: 600 13px/1 'JetBrains Mono', ui-monospace, Menlo, monospace;
  white-space: nowrap;
  cursor: pointer;
  transition: background-color .14s ease, border-color .14s ease;
}

.inator-select-chip:not(:disabled):hover {
  border-color: rgba(255, 255, 255, .14);
  background: rgba(255, 255, 255, .08);
}

.inator-select-chip:focus-visible {
  outline: 2px solid color-mix(in srgb, var(--color-brand, var(--inator-color-text-muted)) 62%, transparent);
  outline-offset: 2px;
}

.inator-select-chip:disabled {
  cursor: not-allowed;
  opacity: .58;
}

.inator-select-chip__chevron {
  color: var(--color-text-muted, #a0a0a8);
}

/* The menu rows: the label on the left, the selected one's check at the right edge. */
.inator-select-chip__menu .inator-action-sheet__label {
  flex: 1;
}

.inator-select-chip__row {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 12px;
  width: 100%;
  min-width: 0;
}

.inator-select-chip__row-label {
  min-width: 0;
  overflow: hidden;
  text-overflow: ellipsis;
}

.inator-select-chip__row--selected {
  color: var(--color-brand, var(--color-text-strong));
}
</style>
