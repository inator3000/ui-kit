<template>
  <Button class="ik-settings-group__action" size="small" :variant="settingsGroupActionVariant" :disabled="disabled" :loading="loading" :to="to" @click="emit('click', $event)">
    <slot />
  </Button>
</template>

<script setup lang="ts">
// The button in a `SettingsGroup`'s `#actions`: what the group adds ("Create
// token", "New invite", "Invite member"). Every group's action has the one
// look chosen here, so the sections of a `SettingsDialog` agree; the
// credential lists' own action (`CredentialListCard`) is this button too.
import type { RouteLocationRaw } from 'vue-router'
import Button from './Button.vue'
import { settingsGroupActionVariant } from './settingsDialog'

withDefaults(defineProps<{
  disabled?: boolean
  loading?: boolean
  /** A link to this route with the button's look. */
  to?: RouteLocationRaw
}>(), {
  disabled: false,
  loading: false,
  to: undefined,
})
const emit = defineEmits<{ click: [event: MouseEvent] }>()
</script>
