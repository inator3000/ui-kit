<template>
  <SettingsSection :title="title" :description="description" :busy="loading || saving">
    <template v-if="loadError && !settings">
      <SettingsRow label="Couldn’t load the single sign-on settings" :description="loadError">
        <Button size="small" @click="reload">Try again</Button>
      </SettingsRow>
    </template>
    <template v-else-if="settings">
      <form :id="formId" class="ik-admin-sso__form" novalidate @submit.prevent="saveProvider">
        <SettingsRow label="Provider name" description="On the login button: “Sign in with …”." :control-id="`${uid}-label`">
          <TextInput :id="`${uid}-label`" v-model="draft.label" :disabled="saving" maxlength="64" />
        </SettingsRow>
        <SettingsRow label="Issuer URL" description="The provider’s OpenID issuer. In Authentik: the provider’s “OpenID Configuration Issuer”." layout="stacked" :control-id="`${uid}-issuer`">
          <TextInput :id="`${uid}-issuer`" v-model="draft.issuer" :disabled="saving" placeholder="https://auth.example.org/application/o/app/" spellcheck="false" />
        </SettingsRow>
        <SettingsRow label="Client ID" :control-id="`${uid}-client`">
          <TextInput :id="`${uid}-client`" v-model="draft.client_id" :disabled="saving" spellcheck="false" />
        </SettingsRow>
        <SettingsRow label="Client secret" :description="secretDescription">
          <ToneChip :tone="settings!.client_secret_set ? 'success' : 'neutral'">{{ settings!.client_secret_set ? 'Set' : 'Not set' }}</ToneChip>
        </SettingsRow>
        <SettingsRow label="Redirect URI" description="Paste it into the provider’s allowed redirect URIs." layout="stacked">
          <div class="ik-admin-sso__uri">
            <code>{{ redirectUri }}</code>
            <Button size="small" @click="copyWithToast(redirectUri, 'Redirect URI copied')">Copy</Button>
          </div>
        </SettingsRow>
        <div class="ik-admin-sso__actions">
          <InlineNotice v-if="testResult" :tone="testResult.ok ? 'success' : 'error'" :message="testMessage" class="ik-admin-sso__test" />
          <Button size="small" :disabled="!draft.issuer || saving" :loading="testing" @click="test">Test</Button>
          <Button size="small" variant="primary" type="submit" :form="formId" :disabled="!dirty || !complete" :loading="saving">Save</Button>
        </div>
      </form>
      <SettingsRow label="Single sign-on" :description="enabledDescription" :control-id="`${uid}-enabled`">
        <Toggle :id="`${uid}-enabled`" :model-value="Boolean(settings!.provider?.enabled)" :disabled="!settings!.provider || saving || dirty" @update:model-value="enabled => save({ provider: { ...settings!.provider!, enabled } })" />
      </SettingsRow>
      <SettingsRow label="Create accounts on first sign-in" :description="registrationDescription" :control-id="`${uid}-registration`">
        <Toggle :id="`${uid}-registration`" :model-value="settings!.registration" :disabled="saving" @update:model-value="registration => save({ registration })" />
      </SettingsRow>
      <SettingsRow label="Password sign-in" :description="passwordDescription" :control-id="`${uid}-password`">
        <Toggle :id="`${uid}-password`" :model-value="settings!.password_login" :disabled="saving || (settings!.password_login && Boolean(settings!.password_login_lockout))" @update:model-value="password_login => save({ password_login })" />
      </SettingsRow>
    </template>
  </SettingsSection>
</template>

<script setup lang="ts">
// Settings → Instance → Registration → Single sign-on, over backend-kit's
// `/admin/sso` (`createSsoRoutes(api).admin`): the provider's name, issuer
// URL and client ID (saved with Save; Test fetches the issuer's discovery
// document and keys and says what is wrong), the client secret's state (it
// lives in the server's OIDC_CLIENT_SECRET and is never shown), the redirect
// URI to paste into the provider, and three switches saved on change:
// single sign-on on/off, "Create accounts on first sign-in" and the
// instance's password sign-in. The last is greyed out with the server's
// reason while switching it off would lock people out. A refused save is a
// toast and the switch shows the stored value again.
import { computed, onMounted, reactive, ref, useId } from 'vue'
import { requestFailureMessage } from '../api/errors'
import { copyWithToast } from '../credentials/clipboard'
import type { SsoAdminProvider, SsoAdminSettings, SsoAdminTest, SsoRoutes } from '../credentials/sso'
import { useToast } from '../toast'
import Button from './Button.vue'
import InlineNotice from './InlineNotice.vue'
import SettingsRow from './SettingsRow.vue'
import SettingsSection from './SettingsSection.vue'
import TextInput from './TextInput.vue'
import Toggle from './Toggle.vue'
import ToneChip from './ToneChip.vue'

const props = withDefaults(defineProps<{
  routes: Pick<SsoRoutes, 'admin'>
  title?: string
  description?: string
  /** The short name in the redirect URI of a provider saved for the first time. */
  defaultSlug?: string
}>(), {
  title: 'Single sign-on',
  description: 'Sign in with an OpenID Connect provider such as Authentik.',
  defaultSlug: 'authentik',
})
const emit = defineEmits<{ saved: [settings: SsoAdminSettings] }>()

const uid = useId()
const formId = `${uid}-provider`
const toast = useToast()
const settings = ref<SsoAdminSettings | null>(null)
const loading = ref(false)
const saving = ref(false)
const testing = ref(false)
const loadError = ref('')
const testResult = ref<SsoAdminTest | null>(null)
const draft = reactive({ label: '', issuer: '', client_id: '' })

function resetDraft() {
  const p = settings.value?.provider
  draft.label = p?.label ?? 'Authentik'
  draft.issuer = p?.issuer ?? ''
  draft.client_id = p?.client_id ?? ''
}

const dirty = computed(() => {
  const p = settings.value?.provider
  return draft.label !== (p?.label ?? 'Authentik') || draft.issuer !== (p?.issuer ?? '') || draft.client_id !== (p?.client_id ?? '')
})
const complete = computed(() => Boolean(draft.label.trim() && draft.issuer.trim() && draft.client_id.trim()))
const redirectUri = computed(() => settings.value?.redirect_uri ?? '')

const secretDescription = computed(() => (settings.value?.client_secret_set
  ? 'From the server’s OIDC_CLIENT_SECRET. It is never shown here.'
  : 'OIDC_CLIENT_SECRET is not set: a public client, proved by PKCE. Set it on the server for a confidential client.'))
const enabledDescription = computed(() => {
  if (!settings.value?.provider) return 'Save a provider first.'
  if (dirty.value) return 'Save the changes above first.'
  return settings.value.provider.enabled ? 'The login page shows the button.' : 'Off: the login page has no button.'
})
const registrationDescription = computed(() => (settings.value?.registration
  ? 'Someone the provider lets in gets a new account here. Existing accounts are never joined by e-mail.'
  : 'Off: only accounts linked in Settings → Account sign in this way.'))
const passwordDescription = computed(() => {
  const s = settings.value
  if (!s) return ''
  if (!s.password_login) return 'Off: only single sign-on signs anyone in.'
  return s.password_login_lockout ?? 'On. Switching it off leaves single sign-on as the only way in.'
})
const testMessage = computed(() => {
  const r = testResult.value
  if (!r) return ''
  return r.ok ? `The provider answers (signs with ${r.algorithms.join(', ')}).` : `Test failed: ${r.error}`
})

async function reload() {
  loading.value = true
  loadError.value = ''
  try {
    settings.value = await props.routes.admin.settings()
    resetDraft()
  } catch (error) {
    loadError.value = requestFailureMessage(error, 'Couldn’t load the settings')
  } finally {
    loading.value = false
  }
}

async function save(changes: Parameters<SsoRoutes['admin']['update']>[0]) {
  if (!settings.value) return
  const before = settings.value
  saving.value = true
  try {
    settings.value = await props.routes.admin.update(changes)
    resetDraft()
    emit('saved', settings.value)
  } catch (error) {
    settings.value = { ...before }
    toast.error(requestFailureMessage(error, 'Couldn’t save the setting'))
  } finally {
    saving.value = false
  }
}

async function saveProvider() {
  if (!complete.value) return
  const current = settings.value?.provider
  const provider: SsoAdminProvider = {
    slug: current?.slug ?? props.defaultSlug,
    label: draft.label.trim(),
    issuer: draft.issuer.trim(),
    client_id: draft.client_id.trim(),
    enabled: current?.enabled ?? false,
  }
  await save({ provider })
}

async function test() {
  testing.value = true
  testResult.value = null
  try {
    testResult.value = await props.routes.admin.test(draft.issuer.trim())
  } catch (error) {
    testResult.value = { ok: false, issuer: draft.issuer, algorithms: [], error: requestFailureMessage(error, 'no answer') }
  } finally {
    testing.value = false
  }
}

onMounted(reload)
defineExpose({ reload })
</script>

<style>
.ik-admin-sso__form {
  display: contents;
}

.ik-admin-sso__uri {
  display: flex;
  align-items: center;
  gap: 8px;
  min-width: 0;
}

.ik-admin-sso__uri code {
  overflow-wrap: anywhere;
  font-family: var(--ik-font-mono);
  font-size: 12px;
}

.ik-admin-sso__actions {
  display: flex;
  flex-wrap: wrap;
  justify-content: flex-end;
  align-items: center;
  gap: 8px;
  padding: 8px 0 12px;
}

.ik-admin-sso__test {
  flex: 1 1 100%;
}
</style>
