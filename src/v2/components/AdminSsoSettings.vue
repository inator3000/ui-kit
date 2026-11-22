<template>
  <SettingsSection :title="title" :description="description" :busy="loading">
    <template v-if="loadError && !settings">
      <SettingsRow label="Couldn’t load the single sign-on settings" :description="loadError">
        <Button size="small" @click="reload">Try again</Button>
      </SettingsRow>
    </template>
    <template v-else-if="settings">
      <SettingsRow label="Single sign-on" :description="statusDescription">
        <ToneChip :tone="settings.enabled ? 'success' : 'neutral'">{{ statusLabel }}</ToneChip>
      </SettingsRow>
      <template v-if="settings.configured">
        <SettingsRow label="Button" description="OIDC_BUTTON_LABEL: the login page’s button.">
          <span class="ik-admin-sso__value">{{ settings.label }}</span>
        </SettingsRow>
        <SettingsRow label="Issuer" description="OIDC_ISSUER" layout="stacked">
          <code class="ik-admin-sso__code">{{ settings.issuer }}</code>
        </SettingsRow>
        <SettingsRow label="Client ID" description="OIDC_CLIENT_ID">
          <code class="ik-admin-sso__code">{{ settings.client_id }}</code>
        </SettingsRow>
        <SettingsRow label="Client secret" :description="secretDescription">
          <ToneChip :tone="settings.client_secret_set ? 'success' : 'neutral'">{{ settings.client_secret_set ? 'Set' : 'Not set' }}</ToneChip>
        </SettingsRow>
      </template>
      <SettingsRow label="Redirect URI" description="Paste it into the provider’s allowed redirect URIs." layout="stacked">
        <div class="ik-admin-sso__uri">
          <code class="ik-admin-sso__code">{{ settings.redirect_uri }}</code>
          <Button size="small" @click="copyWithToast(settings.redirect_uri, 'Redirect URI copied')">Copy</Button>
        </div>
      </SettingsRow>
      <SettingsRow label="Create accounts on first sign-in" :description="registrationDescription">
        <ToneChip :tone="settings.registration ? 'info' : 'neutral'">{{ settings.registration ? 'On' : 'Off' }}</ToneChip>
      </SettingsRow>
      <SettingsRow label="Password sign-in" :description="passwordDescription">
        <ToneChip :tone="settings.password_login_effective ? 'neutral' : 'info'">{{ settings.password_login_effective ? 'On' : 'Off' }}</ToneChip>
      </SettingsRow>
      <InlineNotice
        v-if="settings.break_glass"
        tone="warning"
        class="ik-admin-sso__notice"
        message="PASSWORD_LOGIN_BREAK_GLASS is set: admins may sign in with a password whatever PASSWORD_LOGIN says. It is for emergencies only: remove it and restart once you are back in."
      />
      <div class="ik-admin-sso__actions">
        <InlineNotice v-if="testResult" :tone="testResult.ok ? 'success' : 'error'" :message="testMessage" class="ik-admin-sso__notice" />
        <span class="ik-admin-sso__hint">These come from the server’s environment: change them there and restart.</span>
        <Button size="small" :disabled="!settings.configured" :loading="testing" @click="test">Test</Button>
      </div>
    </template>
  </SettingsSection>
</template>

<script setup lang="ts">
// Settings → Instance → Registration → Single sign-on, over backend-kit's
// `/admin/sso` (`createSsoRoutes(api).admin`). Read only: the provider is
// configured in the server's environment (OIDC_ISSUER, OIDC_CLIENT_ID,
// OIDC_CLIENT_SECRET, OIDC_BUTTON_LABEL, OIDC_ENABLED, OIDC_AUTO_REGISTER,
// PASSWORD_LOGIN), so the page shows what is in effect, the redirect URI to
// paste into the provider, and Test: it fetches the issuer's discovery
// document and keys and says what is wrong, e.g. that Authentik needs a
// signing key because HS256 ID tokens are refused.
import { computed, onMounted, ref } from 'vue'
import { copyWithToast } from '../credentials/clipboard'
import { ssoFailureMessage, type SsoAdminSettings, type SsoAdminTest, type SsoRoutes } from '../credentials/sso'
import Button from './Button.vue'
import InlineNotice from './InlineNotice.vue'
import SettingsRow from './SettingsRow.vue'
import SettingsSection from './SettingsSection.vue'
import ToneChip from './ToneChip.vue'

const props = withDefaults(defineProps<{
  routes: Pick<SsoRoutes, 'admin'>
  title?: string
  description?: string
}>(), {
  title: 'Single sign-on',
  description: 'Sign in with an OpenID Connect provider such as Authentik.',
})

const settings = ref<SsoAdminSettings | null>(null)
const loading = ref(false)
const testing = ref(false)
const loadError = ref('')
const testResult = ref<SsoAdminTest | null>(null)

const statusLabel = computed(() => {
  const s = settings.value
  if (!s?.configured) return 'Not set up'
  return s.enabled ? 'On' : 'Off'
})
const statusDescription = computed(() => {
  const s = settings.value
  if (!s?.configured) return 'Set OIDC_ISSUER and OIDC_CLIENT_ID on the server and restart.'
  return s.enabled ? 'The login page shows the button.' : 'OIDC_ENABLED is off: the login page has no button.'
})
const secretDescription = computed(() => (settings.value?.client_secret_set
  ? 'From OIDC_CLIENT_SECRET. It is never shown here.'
  : 'OIDC_CLIENT_SECRET is not set: a public client, proved by PKCE.'))
const registrationDescription = computed(() => (settings.value?.registration
  ? 'OIDC_AUTO_REGISTER: someone the provider lets in gets a new account here. Existing accounts are never joined by e-mail.'
  : 'OIDC_AUTO_REGISTER is off: only accounts linked in Settings → Account sign in this way.'))
// Counted only while a provider is enabled: otherwise the backend counts
// every account, linked or not. Break-glass still lets unlinked admins in.
function shutOut(later: boolean): string {
  const s = settings.value
  const n = s?.enabled ? s.accounts_without_sso : 0
  if (!n) return ''
  const who = n === 1 ? '1 account has not linked single sign-on' : `${n} accounts have not linked single sign-on`
  const cannot = later ? 'will not be able to sign in' : 'cannot sign in'
  return s?.break_glass ? `${who} and ${cannot}, except admins while break-glass is set.` : `${who} and ${cannot}.`
}
const passwordDescription = computed(() => {
  const s = settings.value
  if (!s) return ''
  if (s.password_login) return 'PASSWORD_LOGIN is on.'
  if (s.password_login_lockout) {
    const later = shutOut(true) ? ` Once it takes effect, ${shutOut(true)}` : ''
    return `PASSWORD_LOGIN is off, but stays on until it is safe: ${s.password_login_lockout}.${later}`
  }
  if (shutOut(false)) return `PASSWORD_LOGIN is off: only single sign-on signs anyone in. ${shutOut(false)}`
  return 'PASSWORD_LOGIN is off: only single sign-on signs anyone in.'
})
const testMessage = computed(() => {
  const r = testResult.value
  if (!r) return ''
  return r.ok ? `The provider answers and signs with ${r.algorithms.join(', ')}.` : `Test failed: ${r.error}`
})

async function reload() {
  loading.value = true
  loadError.value = ''
  try {
    settings.value = await props.routes.admin.settings()
  } catch (error) {
    loadError.value = ssoFailureMessage(error, 'Couldn’t load the settings', 'The server answered, but not with the single sign-on settings.')
  } finally {
    loading.value = false
  }
}

async function test() {
  testing.value = true
  testResult.value = null
  try {
    testResult.value = await props.routes.admin.test()
  } catch (error) {
    testResult.value = { ok: false, issuer: settings.value?.issuer ?? '', algorithms: [], error: ssoFailureMessage(error, 'no answer', 'the server’s answer was not a test result') }
  } finally {
    testing.value = false
  }
}

onMounted(reload)
defineExpose({ reload })
</script>

<style>
.ik-admin-sso__uri {
  display: flex;
  align-items: center;
  gap: 8px;
  min-width: 0;
}

.ik-admin-sso__code {
  overflow-wrap: anywhere;
  font-family: var(--ik-font-mono);
  font-size: 12px;
}

.ik-admin-sso__value {
  overflow-wrap: anywhere;
}

.ik-admin-sso__actions {
  display: flex;
  flex-wrap: wrap;
  justify-content: flex-end;
  align-items: center;
  gap: 8px;
  padding: 8px 0 12px;
}

.ik-admin-sso__hint {
  flex: 1 1 auto;
  color: var(--color-text-muted);
  font-size: 12px;
}

.ik-admin-sso__notice {
  flex: 1 1 100%;
}
</style>
