<script setup lang="ts">
import type { Component } from 'vue'
import type { RouteLocationRaw } from 'vue-router'
import { NIcon, NTooltip } from 'naive-ui'
import SoftButton from './SoftButton.vue'
import { useMediaQuery } from '../composables/useMediaQuery'

// A card header's or a row's action as one small icon, with no button chrome
// until it is hovered: the label is its name for screen readers and its
// tooltip with a mouse. Every card action uses this, so the icons share one
// size and line up with a SectionHeader title the same way. `page` gives the
// size and look of the page header's ⋮ (ActionMenu) button beside it.
const props = defineProps<{
  label: string
  icon: Component
  disabled?: boolean
  /** Makes the action a link to this route, as SoftButton's `to`. */
  to?: RouteLocationRaw
  page?: boolean
}>()
const emit = defineEmits<{ click: [event: MouseEvent] }>()
// Attributes (a class, an id, a data-* hook) belong to the button, not to the
// tooltip around it.
defineOptions({ inheritAttrs: false })

// A tap on a touch screen would leave the tooltip standing over what it opened.
const hover = useMediaQuery('(hover: hover)')
</script>

<template>
  <n-tooltip :disabled="!hover" :delay="350" placement="top">
    <template #trigger>
      <SoftButton
        :size="props.page ? 'small' : 'tiny'"
        :variant="props.page ? 'soft' : 'quiet'"
        v-bind="$attrs"
        icon-only
        :aria-label="label"
        :disabled="disabled"
        :to="to"
        @click="(event: MouseEvent) => emit('click', event)"
      >
        <template #icon
          ><n-icon aria-hidden="true" :size="props.page ? undefined : 17"><component :is="icon" /></n-icon></template
        >
      </SoftButton>
    </template>
    {{ label }}
  </n-tooltip>
</template>
