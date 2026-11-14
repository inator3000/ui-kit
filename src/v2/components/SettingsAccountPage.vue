<template>
  <div class="ik-settings-general">
    <SettingsHeadParts :title="title">
      <template #description>Your profile and how you sign in.</template>
    </SettingsHeadParts>
    <SettingsGroup title="Profile">
      <SettingsRow :label="user.name" :description="user.email">
        <template #icon><EntityAvatar :name="user.name" :size="34" shape="rounded" tone="brand" /></template>
      </SettingsRow>
      <!-- The application's own rows (a display name, a language): in the profile. -->
      <slot name="rows" />
    </SettingsGroup>
    <SettingsGroup v-if="password" title="Sign-in">
      <SettingsRow label="Password" description="Changing it signs out your other devices.">
        <PasswordChangeButton :manager="password" :username="user.name" label="Change password" @changed="emit('passwordChanged')" />
      </SettingsRow>
    </SettingsGroup>
    <SettingsDangerZone v-if="$slots.danger"><slot name="danger" /></SettingsDangerZone>
  </div>
</template>

<script setup lang="ts">
// Settings → Account → Account: who is signed in (the avatar, the name,
// the e-mail), the application's own profile rows (`#rows`), the password
// (with `password`, a `usePasswordChange()`), and the application's danger
// zone when it has one (`#danger`: delete the account).
import type { PasswordChange } from '../composables/usePasswordChange'
import EntityAvatar from './EntityAvatar.vue'
import PasswordChangeButton from './PasswordChangeButton.vue'
import SettingsDangerZone from './SettingsDangerZone.vue'
import SettingsGroup from './SettingsGroup.vue'
import SettingsHeadParts from './SettingsHeadParts.vue'
import SettingsRow from './SettingsRow.vue'
import '../styles/settings-list.css'

withDefaults(defineProps<{
  user: { name: string; email?: string }
  password?: PasswordChange
  title?: string
}>(), { password: undefined, title: 'Account' })
const emit = defineEmits<{ passwordChanged: [] }>()
</script>
