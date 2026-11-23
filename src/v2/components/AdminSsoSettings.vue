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
      <SettingsRow v-if="!settings.configured" label="Not set up" description="Set OIDC_* in the server’s environment and restart." />
      <SettingsRow v-else :label="settings.label || 'Single sign-on'" :description="status.says">
        <div class="ik-admin-sso__controls">
          <ToneChip :tone="status.tone">{{ status.chip }}</ToneChip>
          <Button size="small" :loading="testing" @click="test">Test</Button>
        </div>
      </SettingsRow>
      <div v-if="problem" class="ik-admin-sso__notice">
        <InlineNotice tone="error" :message="problem" />
      </div>
      <div v-if="settings.break_glass" class="ik-admin-sso__notice">
        <InlineNotice tone="warning" role="status" message="Break-glass password sign-in is on. Turn it off once SSO works." />
      </div>
    </template>
  </component>
</template>

<script setup lang="ts">
// Settings → Instance → Registration → Single sign-on, over backend-kit's
// `/admin/sso` (`createSsoRoutes(api).admin`). Read only: the provider is
// configured in the server's environment (the OIDC_* variables, see
// docs/settings.md), so the section is one row: the provider, one line on
// whether it works (off, not tested, connected, failed), its chip and Test;
// and, only when Test failed or the provider signs with a shared secret or
// none, one line saying what is wrong. With nothing configured it is one
// quiet row naming where to set it up, with nothing to test. While
// `PASSWORD_LOGIN_BREAK_GLASS` is on, one more line, a warning in the error
// line's style, says to turn it off (polite: it is the page's state, read as
// it loads, not news). `variant="group"`
// frames it as a dialog page's `SettingsGroup` (`SettingsRegistrationPage`)
// instead of a card.
import { computed, onMounted, ref } from 'vue'
import { ssoFailureMessage, type SsoAdminSettings, type SsoAdminTest, type SsoRoutes } from '../credentials/sso'
import Button from './Button.vue'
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
// the backend refuses both ID tokens. backend-kit itself reports such a
// provider as a failed Test (`ok: false`, "no asymmetric algorithm"); this is
// the guard for a backend that answers `ok: true` with only these, which
// would still sign nobody in.
const insecure = (alg: string) => /^HS\d+$/i.test(alg) || alg.toLowerCase() === 'none'

// What is wrong after Test, in one line; empty when nothing is.
const problem = computed(() => {
  const r = testResult.value
  if (!r) return ''
  if (!r.ok) return `Test failed: ${r.error}`
  if (r.algorithms.length && r.algorithms.every(insecure)) {
    return `The provider signs ID tokens with ${r.algorithms.join(', ')}, which is refused. In Authentik: pick a signing key in the provider.`
  }
  return ''
})

type Tone = 'neutral' | 'success' | 'danger'
const status = computed<{ chip: string, tone: Tone, says: string }>(() => {
  const s = settings.value
  const r = testResult.value
  if (testing.value) return { chip: 'Testing…', tone: 'neutral', says: 'Asking the provider for its discovery document and keys.' }
  if (problem.value) return { chip: 'Error', tone: 'danger', says: 'The provider’s answer will not sign anyone in.' }
  const off = s?.enabled ? '' : ' OIDC_ENABLED is off: the login page has no button.'
  if (r) return { chip: 'Connected ✓', tone: 'success', says: `The provider answers and signs with ${r.algorithms.join(', ')}.${off}` }
  if (!s?.enabled) return { chip: 'Off', tone: 'neutral', says: 'Configured, but OIDC_ENABLED is off: the login page has no button.' }
  return { chip: 'Not tested', tone: 'neutral', says: 'Configured. Test asks the provider whether it answers.' }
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

.ik-admin-sso__notice {
  padding: calc(var(--ik-card-step) / 4) var(--ik-card-inset) calc(var(--ik-card-step) / 2);
}
</style>
