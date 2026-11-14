<template>
  <!-- The filters and the bulk actions share one cell, as wide as the wider: neither the box nor Select moves. -->
  <div class="ik-settings-list__slot">
    <div class="ik-settings-list__filters" :inert="selecting"><slot /></div>
    <div class="ik-settings-list__bulk" :inert="!selecting">
      <span class="ik-settings-list__picked ik-settings-list__twin" data-label="888 selected">{{ count }} {{ selectedLabel }}</span>
      <Button size="small" variant="quiet" :disabled="!count" @click="emit('clear')">{{ clearLabel }}</Button>
      <slot name="bulk" />
    </div>
  </div>
  <!-- As wide as Done in both states; Select is the 30px square at its right end. -->
  <span class="ik-settings-list__select-cell" :title="!selecting && empty ? nothingLabel : undefined">
    <Button
      ref="button"
      class="ik-settings-list__select"
      size="toolbar"
      variant="quiet"
      :icon-only="!selecting"
      :aria-pressed="selecting"
      :disabled="!selecting && empty"
      :aria-label="selecting ? doneLabel : selectLabel"
      :title="selecting ? `${doneLabel} (Esc)` : empty ? nothingLabel : selectLabel"
      @click="emit('toggle')"
    >
      <template v-if="!selecting" #icon>
        <svg viewBox="0 0 16 16"><rect x="2.5" y="2.5" width="11" height="11" rx="2.5" fill="none" stroke="currentColor" stroke-width="1.4" /><path d="M5.3 8.2l1.8 1.8 3.6-3.8" fill="none" stroke="currentColor" stroke-width="1.5" stroke-linecap="round" stroke-linejoin="round" /></svg>
      </template>
      Done
    </Button>
  </span>
</template>

<script setup lang="ts">
// A settings list's selection tools: the filters (the default slot) and,
// while selecting, "N selected · Clear" and the list's bulk actions
// (`#bulk`: Revoke N, Remove N, Disable N · Delete N) in their place, then
// Select / Done. Select is off when there is nothing to pick.
import { useTemplateRef } from 'vue'
import Button from './Button.vue'

withDefaults(defineProps<{
  selecting: boolean
  count: number
  /** Nothing found can be picked. */
  empty: boolean
  selectedLabel?: string
  clearLabel?: string
  selectLabel?: string
  doneLabel?: string
  nothingLabel?: string
}>(), {
  selectedLabel: 'selected',
  clearLabel: 'Clear',
  selectLabel: 'Select rows (or shift-click a row)',
  doneLabel: 'Done selecting',
  nothingLabel: 'Nothing to select',
})
const emit = defineEmits<{ toggle: []; clear: [] }>()
const button = useTemplateRef<{ $el: HTMLElement }>('button')
defineExpose({ focus: () => button.value?.$el.focus() })
</script>
