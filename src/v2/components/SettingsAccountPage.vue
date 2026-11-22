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
// linked identities, Link / Unlink and the password sign-in switch
// (`AccountSignInMethods`).
import type { PasswordChange } from '../composables/usePasswordChange'
import type { SsoRoutes } from '../credentials/sso'
import AccountSignInMethods from './AccountSignInMethods.vue'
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
  /** The password dialog's "Also revoke all API tokens" switch; false for an application without API tokens. */
  offerTokenRevocation?: boolean
  /** The backend revokes every API token on a password change (backend-kit `token_revoked_on_password_change`): no switch, the dialog says so. */
  revokesTokens?: boolean
  title?: string
  /** backend-kit's single sign-on (`createSsoRoutes`): the Single sign-on group. */
  sso?: SsoRoutes
}>(), { sso: undefined, password: undefined, offerTokenRevocation: true, revokesTokens: false, title: 'Account' })
const emit = defineEmits<{ passwordChanged: [event: { revokedApiTokens: boolean }] }>()
</script>
