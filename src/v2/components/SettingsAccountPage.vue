<template>
  <div class="ik-settings-general">
    <SettingsHeadParts :title="title">
      <template #description>Your profile and how you sign in.</template>
    </SettingsHeadParts>
    <SettingsGroup title="Profile">
      <SettingsRow :label="user.name" :description="user.email">
        <template #icon><AccountAvatar :name="user.name" :url="avatarUrl" :size="34" tone="brand" /></template>
        <AvatarField v-if="avatar" :upload="avatar" :url="avatarUrl" @changed="url => emit('avatarChanged', url)" />
      </SettingsRow>
      <!-- The application's own rows (a display name, a language): in the profile. -->
      <slot name="rows" />
    </SettingsGroup>
    <!-- The application's own preferences (a scanner's sound): rows of the same group, after the kit's. -->
    <DateTimePreferencesGroup v-if="preferences"><slot name="preferences" /></DateTimePreferencesGroup>
    <SettingsGroup v-else-if="$slots.preferences" title="Preferences"><slot name="preferences" /></SettingsGroup>
    <SettingsGroup v-if="password" title="Sign-in">
      <SettingsRow label="Password" description="Changing it signs out your other devices.">
        <PasswordChangeButton :manager="password" :username="user.name" label="Change password" :offer-token-revocation="offerTokenRevocation" :revokes-tokens="revokesTokens" @changed="event => emit('passwordChanged', event)" />
      </SettingsRow>
    </SettingsGroup>
    <AccountSignInMethods v-if="sso" :routes="sso" />
    <SettingsDangerZone v-if="$slots.danger"><slot name="danger" /></SettingsDangerZone>
  </div>
</template>

<script setup lang="ts">
// Settings → Account → Account: who is signed in (the avatar, the name,
// the e-mail), the application's own profile rows (`#rows`), the password
// (with `password`, a `usePasswordChange()`), and the application's danger
// zone when it has one (`#danger`: delete the account). The password's
// dialog offers "Also revoke all API tokens" (off until ticked; sent as
// `revoke_api_tokens`, backend-kit 0.16.0+); an application without API
// tokens turns it off with `offerTokenRevocation: false`; one whose backend
// revokes them on every change (`token_revoked_on_password_change`) passes
// `revokesTokens`, and the dialog says so instead. `passwordChanged` says
// whether the tokens went (`revokedApiTokens`). With `sso`
// (`createSsoRoutes`) the page has the Single sign-on group under it:
// linked identities, Link / Unlink and Remove password
// (`AccountSignInMethods`). With `avatar` (a `useAvatarUpload()`), the
// profile row offers to upload, change and remove the picture (`avatarUrl`,
// backend-kit `avatars`); `avatarChanged` says the new URL or `null`.
// Without a picture the initials stand in. The Preferences group (date
// format, clock, first day of the week, time zone) is there unless
// `preferences` is false: the account's with backend-kit 2.8.0+, this
// browser's before. The application's own preferences (`#preferences`,
// SettingsRows) are rows of that group, after the kit's; with
// `preferences` false they are the group's only rows.
import type { PasswordChange } from '../composables/usePasswordChange'
import type { SsoRoutes } from '../credentials/sso'
import AccountAvatar from '../avatars/AccountAvatar.vue'
import AvatarField from '../avatars/AvatarField.vue'
import type { AvatarUpload } from '../avatars/avatars'
import AccountSignInMethods from './AccountSignInMethods.vue'
import DateTimePreferencesGroup from '../datetime/DateTimePreferencesGroup.vue'
import PasswordChangeButton from './PasswordChangeButton.vue'
import SettingsDangerZone from './SettingsDangerZone.vue'
import SettingsGroup from './SettingsGroup.vue'
import SettingsHeadParts from './SettingsHeadParts.vue'
import SettingsRow from './SettingsRow.vue'
import '../styles/settings-list.css'

withDefaults(defineProps<{
  user: { name: string; email?: string }
  password?: PasswordChange
  /** The password dialog's "Also revoke all API tokens" switch; false for an application without API tokens. */
  offerTokenRevocation?: boolean
  /** The backend revokes every API token on a password change (backend-kit `token_revoked_on_password_change`): no switch, the dialog says so. */
  revokesTokens?: boolean
  title?: string
  /** backend-kit's single sign-on (`createSsoRoutes`): the Single sign-on group. */
  sso?: SsoRoutes
  /** Upload and remove the picture (`useAvatarUpload()`); without it the row only shows it. */
  avatar?: AvatarUpload
  /** The current picture's URL (`/auth/me`'s `avatar`). */
  avatarUrl?: string | null
  /** The kit's date and time rows in the Preferences group; with `#preferences` the group stays, holding only the application's rows. */
  preferences?: boolean
}>(), { sso: undefined, password: undefined, offerTokenRevocation: true, revokesTokens: false, title: 'Account', avatar: undefined, avatarUrl: null, preferences: true })
const emit = defineEmits<{ passwordChanged: [event: { revokedApiTokens: boolean }]; avatarChanged: [url: string | null] }>()
</script>
