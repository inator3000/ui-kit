<template>
  <span class="ik-sort-chip" :class="{ 'ik-sort-chip--small': size === 'small', 'ik-sort-chip--disabled': disabled }" role="group" :aria-label="label">
    <component :is="icons.sort" class="ik-sort-chip__glyph" aria-hidden="true" />
    <SelectChip
      class="ik-sort-chip__field"
      :model-value="field"
      :options="options"
      :aria-label="fieldLabel"
      :placeholder="placeholder"
      :disabled="disabled"
      :cancel-label="cancelLabel"
      :mobile-sheet="mobileSheet"
      @update:model-value="emit('update:field', $event)"
    />
    <template v-if="direction">
      <span class="ik-sort-chip__divider" aria-hidden="true" />
      <SortDirectionButton
        class="ik-sort-chip__direction"
        :model-value="direction"
        :ascending-label="ascendingLabel"
        :descending-label="descendingLabel"
        :disabled="disabled"
        size="small"
        @update:model-value="emit('update:direction', $event)"
      />
    </template>
  </span>
</template>

<script setup lang="ts">
// A list's sort as one pill: a sort glyph, the field's chip ("Added ▾") and,
// past a hairline, the direction's arrow (↑ / ↓), where a caption "Sort", a
// SelectChip and a SortDirectionButton stood apart. The field opens the
// chip's list (a sheet on a phone); the arrow turns the way in one press.
// The pill is one 1px frame on a faint fill; inside it the chip and the
// arrow have no frames of their own and light up alone under a pointer.
// `size` is a SegmentedPicker's, so the pill stands as tall as the view
// picker beside it, its text that picker's size: `medium` (the default, as
// the picker's) 36px at 13px, `small` 30px at 12.5px. On a phone (up to
// 767px) it is 36px at either size, as tall as a picker's icons alone
// (`iconOnly`), its chip and arrow each a 36px target for a finger, and no
// wider than its size makes it: a small pill with its arrow beside three
// icons still fits a 320px phone's toolbar line.
// A `group` named by `label` ("Sort"); the chip keeps its
// own name ("Sort by: Added") and the arrow its ("Sort descending").
// `v-model:field` and `v-model:direction`; without a `direction` (a manual
// order) the pill is the glyph and the field only, no hairline, no arrow.
// `disabled` dims the pill as a whole, like any disabled kit control, not
// its chip and arrow alone inside a full-strength frame.
// `class`, `style` and other attributes (a `title`) land on the pill.
import { icons } from '../icons/icons'
import type { SelectChipOption } from './selectChip'
import SelectChip from './SelectChip.vue'
import SortDirectionButton from './SortDirectionButton.vue'

withDefaults(defineProps<{
  /** The chosen field's value, one of the options'. */
  field: string
  options: readonly SelectChipOption<string>[]
  /** `'asc'` or `'desc'`; leave it out for an order with no direction (manual). */
  direction?: 'asc' | 'desc'
  /** The pill's name as a group. */
  label?: string
  /** The field chip's name ("Sort by: Added" with the chosen field) and its sheet's title ("Sort by"). */
  fieldLabel?: string
  placeholder?: string
  ascendingLabel?: string
  descendingLabel?: string
  disabled?: boolean
  cancelLabel?: string
  /** On a phone the field's list is an action sheet; `false` keeps the popover. */
  mobileSheet?: boolean
  /** A SegmentedPicker's size, and its default, to stand beside one: `medium` 36px, `small` 30px; 36px on a phone. */
  size?: 'small' | 'medium'
}>(), {
  direction: undefined,
  label: 'Sort',
  fieldLabel: 'Sort by',
  placeholder: '',
  ascendingLabel: 'Sort ascending',
  descendingLabel: 'Sort descending',
  disabled: false,
  cancelLabel: 'Cancel',
  mobileSheet: true,
  size: 'medium',
})

const emit = defineEmits<{
  'update:field': [field: string]
  'update:direction': [direction: 'asc' | 'desc']
}>()
</script>

<style>
.ik-sort-chip {
  /* The pill's height and its text's size, a SegmentedPicker's of the same size. */
  --ik-sort-chip-height: 36px;
  --ik-sort-chip-font: 13px;
  --ik-sort-chip-glyph: 16px;
  display: inline-flex;
  flex: none;
  align-items: center;
  box-sizing: border-box;
  height: var(--ik-sort-chip-height);
  padding-left: 11px;
  border: 1px solid rgba(255, 255, 255, .1);
  border-radius: 999px;
  background: rgba(255, 255, 255, .045);
}
.ik-sort-chip--small {
  --ik-sort-chip-height: 30px;
  --ik-sort-chip-font: 12.5px;
  --ik-sort-chip-glyph: 14px;
  padding-left: 9px;
}
/* A phone: as tall as a picker's 36px icon squares, a finger's target; as
   wide as the size makes it, so a toolbar's line holds what it held. */
@media (max-width: 767px) {
  .ik-sort-chip {
    --ik-sort-chip-height: 36px;
  }
  /* Before the hairline the chip keeps its insides tight: the arrow's own
     room is the space on the hairline's other side. */
  .ik-sort-chip:has(.ik-sort-chip__direction) .ik-sort-chip__field .ik-select-chip__button {
    gap: 3px;
    padding-right: 4px;
    padding-left: 5px;
  }
}
.ik-sort-chip--disabled {
  cursor: not-allowed;
  opacity: .48;
}
.ik-sort-chip--disabled .ik-sort-chip__field .ik-select-chip__button:disabled,
.ik-sort-chip--disabled .ik-sort-chip__direction:disabled {
  opacity: 1;
}
.ik-sort-chip__glyph {
  flex: none;
  width: var(--ik-sort-chip-glyph);
  height: var(--ik-sort-chip-glyph);
  color: var(--color-text-muted);
}
/* The chip and the arrow fill the pill over its frame, the whole height a
   target; the frame shows through their faint fills. */
.ik-sort-chip .ik-sort-chip__field .ik-select-chip__button {
  height: var(--ik-sort-chip-height);
  margin-block: -1px;
  padding-left: 6px;
  font-size: var(--ik-sort-chip-font);
  border: 0;
  background: transparent;
}
.ik-sort-chip:has(.ik-sort-chip__direction) .ik-sort-chip__field .ik-select-chip__button {
  border-radius: 0;
}
@media (hover: hover) and (pointer: fine) {
  .ik-sort-chip .ik-sort-chip__field .ik-select-chip__button:hover:not(:disabled) {
    background: rgba(255, 255, 255, .06);
  }
}
.ik-sort-chip .ik-sort-chip__field.ik-select-chip--open .ik-select-chip__button {
  background: rgba(255, 255, 255, .06);
}
.ik-sort-chip__divider {
  flex: none;
  width: 1px;
  height: 16px;
  background: rgba(255, 255, 255, .12);
}
.ik-sort-chip .ik-sort-chip__direction {
  width: var(--ik-sort-chip-height);
  min-width: 0;
  height: var(--ik-sort-chip-height);
  margin-block: -1px;
  border-radius: 0 999px 999px 0;
}
</style>
