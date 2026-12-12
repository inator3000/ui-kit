<script setup lang="ts">
import { ref } from 'vue'
import { Button, Select, SettingsRow, SettingsSection, Toggle, useToast } from '@inator3000/ui-kit/v2'

// A Settings page's own blocks after the shared ones: a section of rows
// (each setting with its control at the row's end) and a padded section
// holding a form with a footer of buttons.
const toast = useToast()
const weekStart = ref<string | null>('monday')
const diagnostics = ref(false)
const days = [
  { value: 'monday', label: 'Monday' },
  { value: 'sunday', label: 'Sunday' },
]
</script>

<template>
  <div style="display: grid; gap: 16px">
    <SettingsSection title="Preferences" description="Display and scheduling preferences for this account.">
      <SettingsRow label="Week starts on" description="Used by calendars and weekly summaries." control-id="ex-week-start">
        <Select id="ex-week-start" v-model="weekStart" :options="days" style="width: 160px" />
      </SettingsRow>
      <SettingsRow label="Sync diagnostics" description="Include device details in integration logs." control-id="ex-sync-diagnostics">
        <Toggle id="ex-sync-diagnostics" v-model="diagnostics" />
      </SettingsRow>
      <SettingsRow label="Export" description="Everything in this workspace as one archive.">
        <template #meta><span>last export never</span></template>
        <Button size="small" @click="toast.info('Export started')">Export</Button>
      </SettingsRow>
    </SettingsSection>

    <SettingsSection title="Healthinator" description="Send device measurements to canonical health storage." padded>
      <template #actions><span class="ik-chip ik-chip--compact ik-chip--success">online</span></template>
      <p style="margin: 0; color: var(--color-text-muted); font-size: 13px">The application's own form goes here, as wide as the card's content.</p>
      <template #footer>
        <Button @click="toast.info('Connection tested')">Test</Button>
        <Button variant="primary" @click="toast.success('Saved')">Save</Button>
      </template>
    </SettingsSection>
  </div>
</template>
