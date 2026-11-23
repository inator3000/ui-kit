<template>
  <component
    :is="variant === 'group' ? SettingsGroup : SettingsSection"
    :title="title"
    :description="description"
    v-bind="variant === 'group' ? { 'aria-busy': (loading) || undefined } : { busy: loading }"
  >
    <template v-if="loadError && !settings">
      <SettingsRow label="Couldn’t load the single sign-on settings" :description="loadError">
        <Button size="small" @click="reload">Try again</Button>
      </SettingsRow>
    </template>
    <template v-else-if="settings">
      <SettingsRow :label="statusLabel" :description="statusDescription" class="ik-admin-sso__status">
        <div class="ik-admin-sso__controls">
          <ToneChip :tone="status.tone">{{ status.chip }}</ToneChip>
          <Button v-if="settings.configured" size="small" :loading="testing" @click="test">Test</Button>
        </div>
      </SettingsRow>
      <SettingsRow label="Redirect URI" description="Paste it into the provider’s allowed redirect URIs." layout="stacked">
        <div class="ik-admin-sso__uri">
          <code class="ik-admin-sso__code">{{ settings.redirect_uri }}</code>
          <Button size="small" @click="copyWithToast(settings.redirect_uri, 'Redirect URI copied')">Copy</Button>
        </div>
      </SettingsRow>
      <div v-if="testFailure || warnings.length" class="ik-admin-sso__notices">
        <InlineNotice v-if="testFailure" tone="error" :message="testFailure" />
        <InlineNotice v-for="warning in warnings" :key="warning" tone="warning" :message="warning" />
      </div>
      <details class="ik-admin-sso__details">
        <summary class="ik-admin-sso__summary">
          <Icon name="expand" :size="14" class="ik-admin-sso__chevron" />
          Details
        </summary>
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
        <SettingsRow label="Create accounts on first sign-in" :description="registrationDescription">
          <ToneChip :tone="settings.registration ? 'info' : 'neutral'">{{ settings.registration ? 'On' : 'Off' }}</ToneChip>
        </SettingsRow>
        <SettingsRow label="Password sign-in" :description="passwordDescription">
          <ToneChip :tone="settings.password_login_effective ? 'neutral' : 'info'">{{ settings.password_login_effective ? 'On' : 'Off' }}</ToneChip>
        </SettingsRow>
        <p class="ik-admin-sso__hint">These come from the server’s environment: change them there and restart.</p>
      </details>
    </template>
  </component>
</template>

<script setup lang="ts">
// Settings → Instance → Registration → Single sign-on, over backend-kit's
// `/admin/sso` (`createSsoRoutes(api).admin`). Read only: the provider is
// configured in the server's environment (OIDC_ISSUER, OIDC_CLIENT_ID,
// OIDC_CLIENT_SECRET, OIDC_BUTTON_LABEL, OIDC_ENABLED, OIDC_AUTO_REGISTER,
// PASSWORD_LOGIN). The section says one thing up front: the provider and
// whether it works (not configured, off, not tested, connected, failed),
// with Test beside it; then the redirect URI to paste into the provider, and
// a warning only for what is wrong: no client secret, a provider that signs
// with a shared secret or none, password sign-in off while accounts have no
// way in, no admin linked yet, break-glass. The values themselves are under
// Details, closed. `variant="group"` frames it as a dialog page's
// `SettingsGroup` (`SettingsRegistrationPage`) instead of a card.
import { computed, onMounted, ref } from 'vue'
import { copyWithToast } from '../credentials/clipboard'
import { ssoFailureMessage, type SsoAdminSettings, type SsoAdminTest, type SsoRoutes } from '../credentials/sso'
import Button from './Button.vue'
import Icon from './Icon.vue'
import InlineNotice from './InlineNotice.vue'
import SettingsGroup from './SettingsGroup.vue'
import SettingsRow from './SettingsRow.vue'
import SettingsSection from './SettingsSection.vue'
import ToneChip from './ToneChip.vue'

const props = withDefaults(defineProps<{
  routes: Pick<SsoRoutes, 'admin'>
  title?: string
  description?: string
  /** `section`: a card of its own (`SettingsSection`); `group`: a `SettingsGroup`, as on a Settings dialog page. */
  variant?: 'section' | 'group'
}>(), {
  variant: 'section',
  title: 'Single sign-on',
  description: 'Sign in with an OpenID Connect provider such as Authentik.',
})

const settings = ref<SsoAdminSettings | null>(null)
const loading = ref(false)
const testing = ref(false)
const loadError = ref('')
const testResult = ref<SsoAdminTest | null>(null)

// HS256 and friends are signed with the client secret, `none` with nothing:
// the backend refuses both ID tokens, so a provider offering only these
// answers Test and still signs nobody in.
const insecure = (alg: string) => /^HS\d+$/i.test(alg) || alg.toLowerCase() === 'none'
const insecureOnly = computed(() => {
  const r = testResult.value
  return Boolean(r?.ok && r.algorithms.length && r.algorithms.every(insecure))
})

type Tone = 'neutral' | 'success' | 'warning' | 'danger'
const status = computed<{ chip: string, tone: Tone, says: string }>(() => {
  const s = settings.value
  const r = testResult.value
  if (!s?.configured) {
    return { chip: 'Not configured', tone: 'neutral', says: 'Set OIDC_ISSUER, OIDC_CLIENT_ID and OIDC_CLIENT_SECRET on the server and restart.' }
  }
  if (testing.value) return { chip: 'Testing…', tone: 'neutral', says: 'Asking the provider for its discovery document and keys.' }
  if (r && (!r.ok || insecureOnly.value)) return { chip: 'Error', tone: 'danger', says: 'The provider’s answer will not sign anyone in.' }
  const off = s.enabled ? '' : ' OIDC_ENABLED is off: the login page has no button.'
  if (r) return { chip: 'Connected ✓', tone: 'success', says: `The provider answers and signs with ${r.algorithms.join(', ')}.${off}` }
  if (!s.enabled) return { chip: 'Off', tone: 'neutral', says: 'Configured, but OIDC_ENABLED is off: the login page has no button.' }
  return { chip: 'Not tested', tone: 'neutral', says: 'Configured. Test asks the provider whether it answers.' }
})
const statusLabel = computed(() => (settings.value?.configured && settings.value.label) || 'Single sign-on')
const statusDescription = computed(() => status.value.says)

const testFailure = computed(() => {
  const r = testResult.value
  if (!r || r.ok) return ''
  return `Test failed: ${r.error}`
})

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
const passwordLockout = computed(() => {
  const s = settings.value
  if (!s || s.password_login || !s.password_login_lockout) return ''
  const later = shutOut(true) ? ` Once it takes effect, ${shutOut(true)}` : ''
  return `PASSWORD_LOGIN is off, but stays on until it is safe: ${s.password_login_lockout}.${later}`
})
const noAdminLinked = computed(() => {
  const s = settings.value
  if (!s?.enabled || s.admin_linked !== false) return false
  return !passwordLockout.value
})

const warnings = computed(() => {
  const s = settings.value
  if (!s) return []
  const out: string[] = []
  if (s.configured && !s.client_secret_set) {
    out.push('OIDC_CLIENT_SECRET is not set: only a public client, proved by PKCE, can sign in. Set it if the provider gave the client a secret.')
  }
  if (insecureOnly.value) {
    const algs = testResult.value!.algorithms.join(', ')
    out.push(`The provider signs ID tokens with ${algs}, which is refused. In Authentik: pick a signing key in the provider.`)
  }
  if (passwordLockout.value) out.push(passwordLockout.value)
  else if (!s.password_login && !s.password_login_effective && shutOut(false)) {
    out.push(`PASSWORD_LOGIN is off: only single sign-on signs anyone in. ${shutOut(false)}`)
  }
  if (noAdminLinked.value) {
    out.push('No admin has linked their own account yet (Settings → Account): link one before turning PASSWORD_LOGIN off.')
  }
  if (s.break_glass) {
    out.push('PASSWORD_LOGIN_BREAK_GLASS is set: admins may sign in with a password whatever PASSWORD_LOGIN says. It is for emergencies only: remove it and restart once you are back in.')
  }
  return out
})

const secretDescription = computed(() => (settings.value?.client_secret_set
  ? 'From OIDC_CLIENT_SECRET. It is never shown here.'
  : 'OIDC_CLIENT_SECRET is not set: a public client, proved by PKCE.'))
const registrationDescription = computed(() => (settings.value?.registration
  ? 'OIDC_AUTO_REGISTER: someone the provider lets in gets a new account here. Existing accounts are never joined by e-mail.'
  : 'OIDC_AUTO_REGISTER is off: only accounts linked in Settings → Account sign in this way.'))
const passwordDescription = computed(() => {
  const s = settings.value
  if (!s) return ''
  if (s.password_login) return 'PASSWORD_LOGIN is on.'
  if (s.password_login_lockout) return 'PASSWORD_LOGIN is off, but stays on until it is safe.'
  return 'PASSWORD_LOGIN is off: only single sign-on signs anyone in.'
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
defineExpose({ reload, test })
</script>

<style>
.ik-admin-sso__controls {
  display: flex;
  flex-wrap: wrap;
  justify-content: flex-end;
  align-items: center;
  gap: 8px;
}

.ik-admin-sso__uri {
  display: flex;
  align-items: center;
  gap: 8px;
  min-width: 0;
}

/* The URI wraps; Copy keeps its word. */
.ik-admin-sso__uri > .ik-button {
  flex: none;
}

.ik-admin-sso__code {
  min-width: 0;
  overflow-wrap: anywhere;
  font-family: var(--ik-font-mono);
  font-size: 12px;
}

.ik-admin-sso__value {
  overflow-wrap: anywhere;
}

.ik-admin-sso__notices {
  display: grid;
  gap: 8px;
  padding: calc(var(--ik-card-step) / 4) var(--ik-card-inset);
}

/* Details: the rows inside sit on the card's inset as CardRows' own do. */
.ik-admin-sso__details > .ik-row {
  --ik-row-block: calc(var(--ik-card-step) / 2);
  --ik-row-inset: var(--ik-card-inset);
  --ik-row-underlay-inset: calc(var(--ik-card-step) / 2);
}

.ik-admin-sso__summary {
  display: flex;
  align-items: center;
  gap: 6px;
  padding: calc(var(--ik-card-step) / 2) var(--ik-card-inset);
  color: var(--color-text-muted);
  font-size: 13px;
  font-weight: 600;
  cursor: pointer;
  list-style: none;
}

.ik-admin-sso__summary::-webkit-details-marker {
  display: none;
}

.ik-admin-sso__summary:hover {
  color: var(--color-text);
}

.ik-admin-sso__chevron {
  transform: rotate(-90deg);
  transition: transform 120ms ease;
}

.ik-admin-sso__details[open] .ik-admin-sso__chevron {
  transform: none;
}

.ik-admin-sso__hint {
  margin: 0;
  padding: calc(var(--ik-card-step) / 4) var(--ik-card-inset) calc(var(--ik-card-step) / 2);
  color: var(--color-text-muted);
  font-size: 12px;
}
</style>
