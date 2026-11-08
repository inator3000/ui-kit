<template>
  <div :id="id" ref="list" class="ik-action-menu__list" role="menu" :aria-label="label || undefined" @keydown="onKeydown">
    <template v-for="row in rows" :key="row.key">
      <div v-if="row.kind === 'divider'" class="ik-action-menu__divider" role="separator" />
      <div v-else-if="row.kind === 'heading'" class="ik-popup__group ik-action-menu__heading" role="presentation">{{ row.label }}</div>
      <RouterLink v-else-if="row.item.to !== undefined && !row.item.disabled" v-slot="{ href, navigate }" :to="row.item.to" custom>
        <a
          class="ik-popup__option ik-action-menu__item"
          :class="itemClass(row.item)"
          role="menuitem"
          :href="href"
          tabindex="-1"
          @click="choose(row.item, $event, navigate)"
        >
          <span v-if="row.item.icon" class="ik-action-menu__icon" aria-hidden="true"><component :is="row.item.icon" /></span>
          <span class="ik-action-menu__label">{{ row.item.label }}</span>
        </a>
      </RouterLink>
      <button
        v-else
        type="button"
        class="ik-popup__option ik-action-menu__item"
        :class="itemClass(row.item)"
        role="menuitem"
        tabindex="-1"
        :disabled="row.item.disabled"
        @click="choose(row.item, $event)"
      >
        <span v-if="row.item.icon" class="ik-action-menu__icon" aria-hidden="true"><component :is="row.item.icon" /></span>
        <span class="ik-action-menu__label">{{ row.item.label }}</span>
      </button>
    </template>
  </div>
</template>

<script setup lang="ts">
// The rows of an `ActionMenu`, in its popover or its phone sheet: the
// `role="menu"` with a `menuitem` per action (a `<button>`, or an `<a>` for
// one with `to`), a `separator` for a divider, a heading over a group. The
// keyboard moves among the enabled items: ArrowDown and ArrowUp (wrapping),
// Home and End; Enter and Space choose the focused one; Escape and Tab are
// the menu's to close (`close`). A disabled item is skipped, as the root's
// sheet skipped it.
import { useTemplateRef } from 'vue'
import { RouterLink } from 'vue-router'
import type { ActionMenuItem, ActionMenuRow } from './actionMenu'

const props = defineProps<{
  id: string
  rows: readonly ActionMenuRow[]
  /** The menu's name, when nothing else labels it (the sheet's title does). */
  label?: string
}>()
const emit = defineEmits<{
  /** An item was chosen; `navigate` follows its route, for one with `to`, and must be called inside the click. */
  choose: [item: ActionMenuItem, navigate?: () => void]
  /** Escape, or Tab (`byTab`): the menu closes and focus returns to its trigger. */
  close: [byTab: boolean]
}>()

const list = useTemplateRef<HTMLElement>('list')

function itemClass(item: ActionMenuItem) {
  return { 'ik-action-menu__item--danger': item.tone === 'danger', 'ik-popup__option--disabled': item.disabled }
}

/** The items the keyboard can land on, in order. */
function items(): HTMLElement[] {
  return [...(list.value?.querySelectorAll<HTMLElement>('[role="menuitem"]:not(:disabled)') ?? [])]
}

function focusAt(index: number) {
  const all = items()
  if (!all.length) return
  const target = all[((index % all.length) + all.length) % all.length]
  target?.focus({ preventScroll: true })
  target?.scrollIntoView?.({ block: 'nearest' })
}

// RouterLink's `navigate` prevents the click's default and pushes the route;
// it must run inside the click, so it is handed up as is (the owner closes
// first, then follows it). A modified click on a link is the browser's: a
// new tab, not the menu's choice.
function choose(item: ActionMenuItem, event: MouseEvent, navigate?: (event: MouseEvent) => unknown) {
  if (item.disabled) return
  if (navigate && (event.metaKey || event.ctrlKey || event.shiftKey || event.altKey || event.button !== 0)) return
  emit('choose', item, navigate ? () => { void navigate(event) } : undefined)
}

function onKeydown(event: KeyboardEvent) {
  if (event.altKey || event.ctrlKey || event.metaKey) return
  const all = items()
  const current = all.indexOf(document.activeElement as HTMLElement)
  switch (event.key) {
    case 'ArrowDown':
      event.preventDefault()
      focusAt(current < 0 ? 0 : current + 1)
      return
    case 'ArrowUp':
      event.preventDefault()
      focusAt(current < 0 ? -1 : current - 1)
      return
    case 'Home':
      event.preventDefault()
      focusAt(0)
      return
    case 'End':
      event.preventDefault()
      focusAt(-1)
      return
    case ' ': {
      // A button answers Space itself; a link does not.
      const target = event.target as HTMLElement | null
      if (target?.matches('a[role="menuitem"]')) {
        event.preventDefault()
        target.click()
      }
      return
    }
    case 'Escape':
      event.preventDefault()
      event.stopPropagation()
      emit('close', false)
      return
    case 'Tab':
      emit('close', true)
      return
    default:
  }
}

defineExpose({
  /** Focus the first enabled item (ArrowDown or Enter on the trigger, a click). */
  focusFirst: () => focusAt(0),
  /** Focus the last enabled item (ArrowUp on the trigger). */
  focusLast: () => focusAt(-1),
})
</script>
