<script setup lang="ts">
import { computed, nextTick, useTemplateRef } from 'vue'
import { EllipsisVerticalOutline } from '@vicons/ionicons5'
import { NDropdown, NIcon, type DropdownOption } from 'naive-ui'
import { useMediaQuery } from '../composables/useMediaQuery'
import { INATOR_MOBILE_BREAKPOINT } from '../constants'
import ResponsiveDrawer from './ResponsiveDrawer.vue'
import SoftButton from './SoftButton.vue'
import { actionSheetRows, type ActionMenuOption, type ActionMenuTrigger } from './actionMenu'

// Two roots on phones (the trigger and its sheet): attributes go to the
// menu surface, as naive-ui's dropdown does.
defineOptions({ inheritAttrs: false })

type ActionMenuPlacement =
  | 'top'
  | 'top-start'
  | 'top-end'
  | 'right'
  | 'right-start'
  | 'right-end'
  | 'bottom'
  | 'bottom-start'
  | 'bottom-end'
  | 'left'
  | 'left-start'
  | 'left-end'

const props = withDefaults(defineProps<{
  options: ActionMenuOption[]
  ariaLabel?: string
  disabled?: boolean
  placement?: ActionMenuPlacement
  trigger?: ActionMenuTrigger
  /** The action sheet's last row, which closes it (phones). */
  cancelLabel?: string
  /**
   * Below the kit's mobile breakpoint the menu opens as an action sheet.
   * `false` keeps the dropdown on phones too.
   */
  mobileSheet?: boolean
}>(), {
  ariaLabel: 'Actions',
  disabled: false,
  placement: 'bottom-end',
  trigger: 'click',
  cancelLabel: 'Cancel',
  mobileSheet: true,
})

const show = defineModel<boolean>('show', { default: false })

const emit = defineEmits<{
  select: [key: string | number, option: ActionMenuOption]
}>()

const isMobile = useMediaQuery(`(max-width: ${INATOR_MOBILE_BREAKPOINT}px)`)
const sheet = computed(() => props.mobileSheet && isMobile.value)

// Keep Naive UI vnode types inside ui-kit so linked consumers can resolve
// their own compatible Vue installation.
const dropdownOptions = computed(() => props.options as DropdownOption[])
const rows = computed(() => actionSheetRows(props.options))

function select(key: string | number, option: DropdownOption) {
  emit('select', key, option as ActionMenuOption)
}

function openSheet() {
  if (props.disabled || props.trigger === 'manual') return
  show.value = true
}

// The sheet closes first, so focus is back on the trigger before the
// application reacts (a confirmation it opens then takes focus from there).
function selectFromSheet(option: ActionMenuOption) {
  if (option.disabled) return
  show.value = false
  void nextTick(() => emit('select', option.key, option))
}

function renderLabel(label: unknown) {
  return typeof label === 'function' ? (label as () => unknown)() : label
}

const list = useTemplateRef<HTMLElement>('list')

/** Arrow keys move between the actions, like the dropdown they replace. */
function onListKeydown(event: KeyboardEvent) {
  if (!['ArrowDown', 'ArrowUp', 'Home', 'End'].includes(event.key) || !list.value) return
  const buttons = [...list.value.querySelectorAll<HTMLButtonElement>('button:not(:disabled)')]
  if (!buttons.length) return
  event.preventDefault()
  const current = buttons.indexOf(document.activeElement as HTMLButtonElement)
  let next = 0
  if (event.key === 'End') next = buttons.length - 1
  else if (event.key === 'ArrowDown') next = current < 0 ? 0 : (current + 1) % buttons.length
  else if (event.key === 'ArrowUp') next = current <= 0 ? buttons.length - 1 : current - 1
  buttons[next]?.focus()
}
</script>

<template>
  <template v-if="sheet">
    <span class="inator-action-menu-trigger" @click="openSheet">
      <slot name="trigger" :disabled="disabled" :aria-label="ariaLabel">
        <SoftButton icon-only :aria-label="ariaLabel" aria-haspopup="dialog" :disabled="disabled">
          <template #icon><n-icon aria-hidden="true" :component="EllipsisVerticalOutline" /></template>
        </SoftButton>
      </slot>
    </span>
    <ResponsiveDrawer
      v-bind="$attrs"
      v-model="show"
      placement="bottom"
      :title="ariaLabel"
      :closable="false"
      class="inator-action-sheet"
    >
      <div ref="list" class="inator-action-sheet__list" @keydown="onListKeydown">
        <template v-for="row in rows" :key="row.key">
          <div v-if="row.kind === 'divider'" class="inator-action-sheet__divider" role="separator" />
          <div v-else-if="row.kind === 'heading'" class="inator-action-sheet__heading">
            <component :is="() => renderLabel(row.label)" />
          </div>
          <button
            v-else
            type="button"
            class="inator-action-sheet__action"
            :disabled="row.option.disabled"
            @click="selectFromSheet(row.option)"
          >
            <span v-if="row.option.icon" class="inator-action-sheet__icon" aria-hidden="true">
              <component :is="row.option.icon" />
            </span>
            <span class="inator-action-sheet__label"><component :is="() => renderLabel(row.option.label)" /></span>
          </button>
        </template>
        <div class="inator-action-sheet__divider" role="separator" />
        <button type="button" class="inator-action-sheet__action inator-action-sheet__cancel" @click="show = false">
          {{ cancelLabel }}
        </button>
      </div>
    </ResponsiveDrawer>
  </template>
  <n-dropdown
    v-else
    v-bind="$attrs"
    v-model:show="show"
    :options="dropdownOptions"
    :trigger="trigger"
    :placement="placement"
    :disabled="disabled"
    @select="select"
  >
    <slot name="trigger" :disabled="disabled" :aria-label="ariaLabel">
      <SoftButton icon-only :aria-label="ariaLabel" :disabled="disabled">
        <template #icon><n-icon aria-hidden="true" :component="EllipsisVerticalOutline" /></template>
      </SoftButton>
    </slot>
  </n-dropdown>
</template>

<style>
.inator-action-menu-trigger { display: contents; }

.inator-action-sheet .inator-responsive-drawer__header { padding-bottom: 10px; }
.inator-action-sheet .inator-responsive-drawer__heading strong {
  color: var(--color-text-muted);
  font-size: var(--inator-font-body);
  font-weight: 600;
}
.inator-responsive-drawer.inator-action-sheet .inator-responsive-drawer__body {
  padding: 6px 8px max(8px, env(safe-area-inset-bottom, 0px));
}

.inator-action-sheet__list { display: grid; }

.inator-action-sheet__action {
  display: flex;
  align-items: center;
  gap: 12px;
  width: 100%;
  min-height: 52px;
  padding: 0 14px;
  border: 0;
  border-radius: 10px;
  background: transparent;
  color: var(--color-text-strong);
  font: inherit;
  font-size: 16px;
  font-weight: 550;
  text-align: left;
  cursor: pointer;
}
.inator-action-sheet__action:active:not(:disabled),
.inator-action-sheet__action:focus-visible {
  background: rgba(255, 255, 255, .06);
  outline: none;
}
.inator-action-sheet__action:focus-visible { box-shadow: inset 0 0 0 2px var(--color-brand); }
.inator-action-sheet__action:disabled { color: var(--color-text-disabled); cursor: not-allowed; }
.inator-action-sheet__icon { display: inline-flex; color: var(--color-text-muted); font-size: 20px; }
.inator-action-sheet__label { min-width: 0; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
.inator-action-sheet__cancel { justify-content: center; color: var(--color-text-muted); }
.inator-action-sheet__heading {
  padding: 10px 14px 4px;
  color: var(--color-text-dim);
  font-size: var(--inator-font-label);
  font-weight: 650;
  letter-spacing: .07em;
  text-transform: uppercase;
}
.inator-action-sheet__divider { height: 1px; margin: 6px 6px; background: var(--color-divider); }
</style>
