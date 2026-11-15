<template>
  <Button
    class="ik-sort-direction"
    :class="`ik-sort-direction--${modelValue}`"
    variant="quiet"
    :size="size"
    icon-only
    :disabled="disabled"
    :aria-label="name"
    :title="name"
    @click="emit('update:modelValue', modelValue === 'asc' ? 'desc' : 'asc')"
  >
    <template #icon>
      <component :is="modelValue === 'asc' ? icons.up : icons.down" />
    </template>
  </Button>
</template>

<script setup lang="ts">
// Which way a list is sorted, as one arrow: ↑ ascending, ↓ descending; a
// press turns it the other way (`v-model`). A quiet icon-only `Button`
// (30px beside a toolbar's SelectChip and SearchInput, `size`), named and
// titled with the way it sorts now ("Sort ascending"), so a screen reader
// and a pointer's tooltip both say the direction the arrow draws. It
// replaces an Asc/Desc pair of segments beside a sort field.
import { computed } from 'vue'
import { icons } from '../icons/icons'
import Button from './Button.vue'

const props = withDefaults(defineProps<{
  modelValue: 'asc' | 'desc'
  /** The button's name and title while it sorts ascending. */
  ascendingLabel?: string
  /** The button's name and title while it sorts descending. */
  descendingLabel?: string
  size?: 'small' | 'toolbar' | 'medium' | 'large'
  disabled?: boolean
}>(), {
  ascendingLabel: 'Sort ascending',
  descendingLabel: 'Sort descending',
  size: 'toolbar',
  disabled: false,
})

const emit = defineEmits<{ 'update:modelValue': [direction: 'asc' | 'desc'] }>()

const name = computed(() => (props.modelValue === 'asc' ? props.ascendingLabel : props.descendingLabel))
</script>
