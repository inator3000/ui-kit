<template>
  <template v-if="head">
    <Teleport v-if="$slots.actions" defer :to="head.actions"><slot name="actions" /></Teleport>
    <Teleport v-if="$slots.description" defer :to="head.description"><slot name="description" /></Teleport>
  </template>
  <SettingsPageHead v-else :title="title">
    <template v-if="$slots.actions" #actions><slot name="actions" /></template>
    <template v-if="$slots.description" #description><slot name="description" /></template>
  </SettingsPageHead>
</template>

<script setup lang="ts">
// A settings page's action ("+ Invite member") and its line of
// description: inside a SettingsDialog they go to the dialog's header for
// the page (beside its title, under it; a phone's body opens with them); on
// a page of its own the page draws its own header with `title`.
import { inject } from 'vue'
import SettingsPageHead from './SettingsPageHead.vue'
import { IK_SETTINGS_PAGE_HEAD } from './settingsDialog'

defineProps<{ title?: string }>()
const head = inject(IK_SETTINGS_PAGE_HEAD, null)
</script>
