<script setup lang="ts">
import type { Component } from 'vue'
import { NIcon, NTooltip } from 'naive-ui'
import SoftButton from '../SoftButton.vue'
import { useMediaQuery } from '../../composables/useMediaQuery'

// A card header's action as one small icon: the label is its name for screen
// readers and its tooltip with a mouse.
defineProps<{ label: string; icon: Component; disabled?: boolean }>()
const emit = defineEmits<{ click: [event: MouseEvent] }>()

// A tap on a touch screen would leave the tooltip standing over what it opened.
const hover = useMediaQuery('(hover: hover)')
</script>

<template>
  <n-tooltip :disabled="!hover" :delay="350" placement="top">
    <template #trigger>
      <SoftButton
        size="tiny"
        variant="quiet"
        icon-only
        :aria-label="label"
        :disabled="disabled"
        @click="(event: MouseEvent) => emit('click', event)"
      >
        <template #icon
          ><n-icon :size="17"><component :is="icon" /></n-icon></template
        >
      </SoftButton>
    </template>
    {{ label }}
  </n-tooltip>
</template>
