<template>
  <div v-if="providers.length || failure" class="ik-sso">
    <InlineNotice v-if="failure" tone="error" reveal :message="failure" />
    <Button
      v-for="provider in providers"
      :key="provider.slug"
      class="ik-sso__button"
      size="large"
      :variant="passwordLogin ? 'soft' : 'primary'"
      :href="startHref(provider)"
    >
      Sign in with {{ provider.label }}
    </Button>
    <p v-if="providers.length && !passwordLogin" class="ik-sso__note">Password sign-in is switched off on this instance.</p>
    <div v-if="providers.length && passwordLogin" class="ik-sso__or" role="separator"><span>or</span></div>
  </div>
</template>

<script setup lang="ts">
// Single sign-on on the login page, over backend-kit's
// `/auth/sign-in-options`: one "Sign in with <provider>" button per enabled
// provider (a full-page link to its `start_url` with the page's `?next=`),
// an "or" divider above the password form, and the notice for a callback
// that came back with `?sso_error=` (`ssoSignInErrorMessage`). While password
// sign-in is off on the instance (PASSWORD_LOGIN=off) the button is the primary one and
// a line says so; `passwordLogin` tells the page to hide its form. Nothing
// shows while no provider is enabled, or when the options fail to load (the
// password form stays the way in).
import { computed, onMounted, ref } from 'vue'
import { useRoute } from 'vue-router'
import { safeNextPath } from '../../runtime/navigation'
import { ssoSignInErrorMessage, type SsoProvider, type SsoRoutes } from '../../credentials/sso'
import Button from '../Button.vue'
import InlineNotice from '../InlineNotice.vue'

const props = defineProps<{ routes: Pick<SsoRoutes, 'options'> }>()
const emit = defineEmits<{ passwordLogin: [enabled: boolean] }>()

const route = useRoute()
const providers = ref<SsoProvider[]>([])
const passwordLogin = ref(true)

const failure = computed(() => {
  const code = route.query.sso_error
  if (typeof code !== 'string' || !code) return ''
  return ssoSignInErrorMessage(code, providers.value[0]?.label)
})

function startHref(provider: SsoProvider): string {
  const next = safeNextPath(route.query.next, { fallback: '' })
  const base = provider.start_url
  return next ? `${base}?${new URLSearchParams({ next })}` : base
}

onMounted(async () => {
  try {
    const options = await props.routes.options()
    providers.value = options.providers
    passwordLogin.value = options.password_login
    emit('passwordLogin', options.password_login)
  } catch {
    // The password form stays; the page says nothing about single sign-on.
  }
})
</script>

<style>
.ik-sso {
  display: grid;
  gap: 12px;
  margin-bottom: 16px;
}

.ik-sso__button {
  width: 100%;
}

.ik-sso__note {
  margin: 0;
  color: var(--color-text-muted);
  font-size: 13px;
  text-align: center;
}

.ik-sso__or {
  display: flex;
  align-items: center;
  gap: 12px;
  color: var(--color-text-muted);
  font-size: 12px;
}

.ik-sso__or::before,
.ik-sso__or::after {
  content: '';
  flex: 1;
  border-top: 1px solid var(--color-border);
}
</style>
