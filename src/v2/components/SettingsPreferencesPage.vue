<template>
  <div class="ik-settings-general ik-settings-preferences">
    <SettingsHeadParts :title="title">
      <template #description><slot name="description">{{ description }}</slot></template>
    </SettingsHeadParts>
    <!-- The application's own rows (`#preferences`): rows of the kit's group, after its date and time rows. -->
    <DateTimePreferencesGroup :title="dateTimeTitle"><slot name="preferences" /></DateTimePreferencesGroup>
    <!-- The application's own groups (a scanner, a theme, a language). -->
    <slot />
  </div>
</template>

<script setup lang="ts">
// Settings → Account → Preferences: how this account wants things shown,
// a section of the SettingsDialog (`settingsSections.preferences`, its URL
// `/settings/preferences`) beside Account, Notifications and the rest. The
// kit's Date and time group first (`DateTimePreferencesGroup`: date
// format, clock, first day of the week, time zone, each a setting a link
// and the search reach, `settingsLink('preferences', 'time-zone')`; the
// account's with backend-kit 2.8.0+, each saved as it changes), the
// application's own rows after the kit's (`#preferences`), then the
// application's own groups (the default slot). An application that lists
// this section passes `:preferences="false"` to `SettingsAccountPage`, so
// the rows are in one place. Outside a dialog the page draws its own
// header (`SettingsHeadParts`).
import DateTimePreferencesGroup from '../datetime/DateTimePreferencesGroup.vue'
import SettingsHeadParts from './SettingsHeadParts.vue'
import '../styles/settings-list.css'

withDefaults(defineProps<{
  title?: string
  /** The line under the section's heading. */
  description?: string
  /** The kit's group's heading. */
  dateTimeTitle?: string
}>(), {
  title: 'Preferences',
  description: 'How dates and times are written for you, in the app and in its notifications.',
  dateTimeTitle: 'Date and time',
})

defineSlots<{
  /** The line under the heading, in place of `description`. */
  description?(): unknown
  /** The application's own preference rows (SettingsRows), in the Date and time group after the kit's. */
  preferences?(): unknown
  /** The application's own preference groups (`SettingsGroup`s), after Date and time. */
  default?(): unknown
}>()
</script>
