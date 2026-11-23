<template>
  <div v-if="row.kind === 'divider'" class="ik-action-menu__divider" role="separator" />
  <div v-else-if="row.kind === 'heading'" class="ik-popup__group ik-action-menu__heading" role="presentation">{{ row.label }}</div>
  <button
    v-else-if="row.kind === 'back'"
    type="button"
    class="ik-popup__option ik-action-menu__item ik-action-menu__item--back"
    role="menuitem"
    tabindex="-1"
    data-back
    @click="emit('back')"
  >
    <span class="ik-action-menu__icon" aria-hidden="true">
      <svg viewBox="0 0 16 16"><path d="M10 3.5L5.5 8l4.5 4.5" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round" /></svg>
    </span>
    <span class="ik-action-menu__label">{{ row.label }}</span>
  </button>
  <RouterLink v-else-if="row.item.to !== undefined && !row.item.disabled && !hasSubmenu(row.item)" v-slot="{ href, navigate }" :to="row.item.to" custom>
    <a
      class="ik-popup__option ik-action-menu__item"
      :class="itemClass(row.item)"
      role="menuitem"
      :href="href"
      tabindex="-1"
      :data-row="row.key"
      @click="emit('choose', row, $event, navigate)"
    >
      <span v-if="row.item.icon || glyphs" class="ik-action-menu__icon" aria-hidden="true"><component :is="row.item.icon" v-if="row.item.icon" /></span>
      <span v-cut-title class="ik-action-menu__label">{{ row.item.label }}</span>
      <span v-if="row.item.badge" class="ik-action-menu__badge">{{ row.item.badge }}</span>
    </a>
  </RouterLink>
  <button
    v-else
    type="button"
    class="ik-popup__option ik-action-menu__item"
    :class="[itemClass(row.item), { 'ik-popup__option--active ik-action-menu__item--expanded': flyout && row.key === expanded }]"
    :role="row.item.checked === undefined ? 'menuitem' : 'menuitemradio'"
    :aria-checked="row.item.checked === undefined ? undefined : row.item.checked"
    tabindex="-1"
    :aria-haspopup="hasSubmenu(row.item) ? 'menu' : undefined"
    :aria-expanded="flyout && hasSubmenu(row.item) ? row.key === expanded : undefined"
    :aria-controls="flyout && row.key === expanded ? controls : undefined"
    :disabled="row.item.disabled"
    :title="row.item.disabled ? row.item.reason : undefined"
    :data-row="row.key"
    @click="emit('choose', row, $event)"
  >
    <span v-if="row.item.icon || glyphs" class="ik-action-menu__icon" aria-hidden="true"><component :is="row.item.icon" v-if="row.item.icon" /></span>
    <span v-cut-title="!row.item.disabled" class="ik-action-menu__label">{{ row.item.label }}<span v-if="row.item.disabled && row.item.reason" class="ik-action-menu__reason">{{ row.item.reason }}</span></span>
    <span v-if="row.item.badge" class="ik-action-menu__badge">{{ row.item.badge }}</span>
    <span v-if="row.item.checked" class="ik-action-menu__check" aria-hidden="true">
      <svg viewBox="0 0 16 16"><path d="M3.5 8.5l3 3 6-7" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round" /></svg>
    </span>
    <span v-if="hasSubmenu(row.item)" class="ik-action-menu__chevron" aria-hidden="true">
      <svg viewBox="0 0 16 16"><path d="M6 3.5l4.5 4.5L6 12.5" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round" /></svg>
    </span>
  </button>
</template>

<script setup lang="ts">
// One row of `ActionMenuList`: a line, a heading, Back, or an item (a link
// for one with `to`, else a button). The list owns the keyboard and what a
// choice does; a row only says it was clicked.
import { RouterLink } from 'vue-router'
import { vCutTitle } from '../cutTitle'
import { hasSubmenu, type ActionMenuItem, type ActionMenuRow } from './actionMenu'

type ItemRow = Extract<ActionMenuRow, { kind: 'item' }>

defineProps<{
  row: ActionMenuRow
  /** Some item in the list has a glyph: every item keeps a glyph's box. */
  glyphs: boolean
  flyout?: boolean
  expanded?: string | null
  controls?: string
}>()
const emit = defineEmits<{
  choose: [row: ItemRow, event: MouseEvent, navigate?: (event: MouseEvent) => unknown]
  back: []
}>()

function itemClass(item: ActionMenuItem) {
  return {
    'ik-action-menu__item--danger': item.tone === 'danger',
    'ik-action-menu__item--submenu': hasSubmenu(item),
    'ik-popup__option--disabled': item.disabled,
  }
}
</script>
