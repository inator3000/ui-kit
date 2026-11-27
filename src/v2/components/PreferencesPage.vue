<template>
  <PageShell>
    <PageHeader :title="title" :description="description" />
    <div class="ik-settings-general ik-preferences-page">
      <!-- The application's own rows (`#preferences`): rows of the kit's group, after its date and time rows. -->
      <DateTimePreferencesGroup :title="dateTimeTitle"><slot name="preferences" /></DateTimePreferencesGroup>
      <!-- The application's own groups (a theme, a language). -->
      <slot />
    </div>
  </PageShell>
</template>

<script setup lang="ts">
// Preferences as a page of its own, for an application that keeps it in its
// sidebar (`menuItem('Preferences', '/preferences', navIcons.preferences)`);
// the kit's place for it is a section of the Settings dialog
// (`settingsSections.preferences`, `SettingsPreferencesPage`). Here: how this account wants things shown, apart from the account,
// the workspace and the tokens Settings keeps. The kit's Date and time
// group first (`DateTimePreferencesGroup`: date format, clock, first day of
// the week, time zone; the account's with backend-kit 2.8.0+, each saved as
// it changes) with the application's own rows after the kit's
// (`#preferences`, as on `SettingsAccountPage`), then the application's own
// groups (the default slot). An application that shows this page passes
// `:preferences="false"` to `SettingsAccountPage` and moves its
// `#preferences` rows here, so the rows are in one place.
import DateTimePreferencesGroup from '../datetime/DateTimePreferencesGroup.vue'
import PageHeader from './PageHeader.vue'
import PageShell from './PageShell.vue'
import '../styles/settings-list.css'

withDefaults(defineProps<{
  title?: string
  /** A line under the page's title; none by default. */
  description?: string
  /** The kit's group's heading. */
  dateTimeTitle?: string
}>(), {
  title: 'Preferences',
  description: '',
  dateTimeTitle: 'Date and time',
})

defineSlots<{
  /** The application's own preference rows (SettingsRows), in the Date and time group after the kit's. */
  preferences?(): unknown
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
