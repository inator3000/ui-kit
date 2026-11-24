<template>
  <SettingsGroup tone="danger" :title="title" :description="description">
    <slot />
  </SettingsGroup>
</template>

<script setup lang="ts">
// What cannot be undone (leave, delete), at the foot of a settings screen:
// a `SettingsGroup` in the danger tone titled "Danger zone", its rows
// `SettingsRow`s whose controls are quiet `tone="danger"` Buttons (red on
// hover), each asking before it acts. A disabled
// action says why in its row's description ("You are the only owner").
import SettingsGroup from './SettingsGroup.vue'

withDefaults(defineProps<{
  title?: string
  description?: string
}>(), {
  title: 'Danger zone',
  description: '',
})

defineSlots<{
  /** The rows: `SettingsRow`s with a danger Button each. */
  default?(): unknown
}>()
</script>
