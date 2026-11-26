<template>
  <PageShell>
    <PageHeader :title="title" :description="description" />
    <div class="ik-settings-general ik-preferences-page">
      <DateTimePreferencesGroup :title="dateTimeTitle" />
      <!-- The application's own groups (a scanner's sound, a theme, a language). -->
      <slot />
    </div>
  </PageShell>
</template>

<script setup lang="ts">
// Preferences as a page of its own, an entry in the application's sidebar
// (`menuItem('Preferences', '/preferences', navIcons.preferences)`) beside
// Settings: how this account wants things shown, apart from the account,
// the workspace and the tokens Settings keeps. The kit's Date and time
// group first (`DateTimePreferencesGroup`: date format, clock, first day of
// the week, time zone; the account's with backend-kit 2.8.0+, each saved as
// it changes), then the application's own groups (the default slot). An
// application that shows this page passes `:preferences="false"` to
// `SettingsAccountPage`, so the rows are in one place.
import DateTimePreferencesGroup from '../datetime/DateTimePreferencesGroup.vue'
import PageHeader from './PageHeader.vue'
import PageShell from './PageShell.vue'
import '../styles/settings-list.css'

withDefaults(defineProps<{
  title?: string
  /** The line under the page's title. */
  description?: string
  /** The kit's group's heading. */
  dateTimeTitle?: string
}>(), {
  title: 'Preferences',
  description: 'How dates, times and the rest are shown to you, on every device.',
  dateTimeTitle: 'Date and time',
})

defineSlots<{
  /** The application's own preference groups (`SettingsGroup`s), after Date and time. */
  default?(): unknown
}>()
</script>

<style>
/* Settings rows read as a column, not across a wide pane. */
.ik-preferences-page {
  width: 100%;
  max-width: 760px;
}
</style>
