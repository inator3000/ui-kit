<template>
  <div class="ik-settings-general">
    <SettingsHeadParts :title="title">
      <template #description>How people get an account on this instance.</template>
    </SettingsHeadParts>
    <AdminInviteSettings :routes="routes" variant="group" description="" @saved="settings => emit('saved', settings)" />
    <AdminSsoSettings v-if="sso" :routes="sso" variant="group" description="" />
  </div>
</template>

<script setup lang="ts">
// Settings → Instance → Registration: AdminInviteSettings as a page of the
// dialog (registration mode, who may create invites, their default
// lifetime; each saved on change) over the `/admin/settings` routes, and
// with `sso` (`createSsoRoutes`) the Single sign-on section under it
// (`AdminSsoSettings`: the server's single sign-on environment, read only, with Test).
// Both as `SettingsGroup`s, the frames of General and Account, not cards,
// each under its heading alone (no line under it).
import type { AdminSettingsRoutes, KitAdminSettings } from '../credentials/admin'
import type { SsoRoutes } from '../credentials/sso'
import AdminInviteSettings from './AdminInviteSettings.vue'
import AdminSsoSettings from './AdminSsoSettings.vue'
import SettingsHeadParts from './SettingsHeadParts.vue'
import '../styles/settings-list.css'

withDefaults(defineProps<{ routes: AdminSettingsRoutes; title?: string; sso?: Pick<SsoRoutes, 'admin'> }>(), { title: 'Registration', sso: undefined })
const emit = defineEmits<{ saved: [settings: KitAdminSettings] }>()
</script>
