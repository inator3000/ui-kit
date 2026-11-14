<template>
  <div class="ik-settings-general">
    <SettingsHeadParts :title="title">
      <template #description>How people get an account on this instance.</template>
    </SettingsHeadParts>
    <AdminInviteSettings :routes="routes" @saved="settings => emit('saved', settings)" />
  </div>
</template>

<script setup lang="ts">
// Settings → Instance → Registration: AdminInviteSettings as a page of the
// dialog (registration mode, who may create invites, their default
// lifetime; each saved on change) over the `/admin/settings` routes.
import type { AdminSettingsRoutes, KitAdminSettings } from '../credentials/admin'
import AdminInviteSettings from './AdminInviteSettings.vue'
import SettingsHeadParts from './SettingsHeadParts.vue'
import '../styles/settings-list.css'

withDefaults(defineProps<{ routes: AdminSettingsRoutes; title?: string }>(), { title: 'Registration' })
const emit = defineEmits<{ saved: [settings: KitAdminSettings] }>()
</script>
