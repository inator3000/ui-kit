<script setup lang="ts">
import { onMounted, ref } from 'vue'
import { AdminSsoSettings, type SsoAdminSettings, type SsoAdminTest } from '@inator/ui-kit/v2'

// Settings → Registration → Single sign-on over a pretend backend-kit
// `/admin/sso`, in one of its states. `connected` and `hs256` press Test as
// the page opens, so the result is on the card.
const props = defineProps<{
  state: 'unconfigured' | 'untested' | 'connected' | 'hs256' | 'password-off'
}>()

const configured: SsoAdminSettings = {
  configured: true,
  enabled: true,
  label: 'Authentik',
  issuer: 'https://auth.example.org/application/o/thinginator/',
  client_id: 'thinginator',
  client_secret_set: true,
  redirect_uri: 'https://things.example.test/api/auth/oidc/sso/callback',
  registration: false,
  password_login: true,
  password_login_effective: true,
  password_login_lockout: null,
  accounts_without_sso: 0,
  break_glass: false,
  admin_linked: true,
}

const settings: Record<typeof props.state, SsoAdminSettings> = {
  unconfigured: {
    ...configured, configured: false, enabled: false, label: null, issuer: null, client_id: null,
    client_secret_set: false, admin_linked: undefined,
  },
  untested: configured,
  connected: configured,
  hs256: configured,
  'password-off': { ...configured, password_login: false, password_login_effective: false, accounts_without_sso: 3 },
}

const answers: Record<'ok' | 'hs256', SsoAdminTest> = {
  ok: { ok: true, issuer: configured.issuer!, algorithms: ['RS256'], error: null },
  hs256: { ok: true, issuer: configured.issuer!, algorithms: ['HS256'], error: null },
}

const routes = {
  admin: {
    settings: async () => settings[props.state],
    test: async () => answers[props.state === 'hs256' ? 'hs256' : 'ok'],
  },
}

const panel = ref<InstanceType<typeof AdminSsoSettings> | null>(null)
onMounted(() => {
  if (props.state === 'connected' || props.state === 'hs256') void panel.value?.test()
})
</script>

<template>
  <AdminSsoSettings ref="panel" :routes="routes" />
</template>
