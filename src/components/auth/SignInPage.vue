<!--
  SignInPage.vue — the whole login page of an inator app: AuthPageTemplate,
  SignInForm, the saved-session retry, the register link, and what happens
  after: the safe `next` path on success, the form's field or message on
  failure (signInError). Attributes (logo-name, backdrop, tagline, …) go to
  AuthPageTemplate.
-->
<script setup lang="ts">
import { inject } from 'vue'
import { RouterLink, useRoute, useRouter } from 'vue-router'
import { signInError, type AuthFormErrorOptions } from '../../api/auth-errors'
import { useAuthPageController, type AuthPageSessionRequest } from '../../api/auth-page'
import { safeNextPath } from '../../runtime/navigation'
import SoftButton from '../SoftButton.vue'
import { signOutReportKey } from '../signOutReport'
import AuthPageTemplate from './AuthPageTemplate.vue'
import type { SignInCredentials } from './authPages'
import SignInForm from './SignInForm.vue'

defineOptions({ inheritAttrs: false })

const props = withDefaults(defineProps<{
  /** The app's name in the logo (AuthPageTemplate's `logo-name`). */
  logoName: string
  /** The auth store's sign-in: true when signed in, false when rejected, null when superseded. */
  login: (credentials: SignInCredentials) => ReturnType<AuthPageSessionRequest>
  /** The auth store's retry of a saved session; offered while `sessionError` is set. */
  retrySession?: AuthPageSessionRequest
  /**
   * The auth store's `sessionError`: shown at first and when a sign-in is
   * rejected. Not at first after an AppScaffold sign-out: its notice reports it.
   */
  sessionError?: string | null
  /** Whether a saved session exists to retry (the API context's `hasCredentials`). */
  hasCredentials?: () => boolean
  /** Where a sign-in goes without a usable `?next=`. */
  homePath?: string
  /** Shows "no account? use an invite" linking here; the `footer` slot replaces it. */
  registerPath?: string
  submitLabel?: string
  errorOptions?: AuthFormErrorOptions
}>(), {
  retrySession: undefined,
  sessionError: null,
  hasCredentials: () => false,
  homePath: '/',
  registerPath: undefined,
  submitLabel: 'Sign in',
  errorOptions: () => ({}),
})

const route = useRoute()
const router = useRouter()
const signOutReported = inject(signOutReportKey, null)
const { authenticate, error, loading, retrySavedSession, savedSessionRetryAvailable } = useAuthPageController({
  initialError: signOutReported?.value ? null : props.sessionError,
  sessionError: () => props.sessionError,
  hasCredentials: () => props.hasCredentials(),
})

const callbacks = {
  onAuthenticated: () => router.push(safeNextPath(route.query.next, { fallback: props.homePath })),
  mapError: (failure: unknown) => signInError(failure, props.errorOptions),
}

async function submit(credentials: SignInCredentials) {
  await authenticate(() => props.login(credentials), callbacks)
}

async function retry() {
  if (props.retrySession) await retrySavedSession(props.retrySession, callbacks)
}
</script>

<template>
  <AuthPageTemplate v-bind="$attrs" :logo-name="logoName" mode="login">
    <template v-if="$slots.background" #background><slot name="background" /></template>
    <template v-if="$slots.brand" #brand><slot name="brand" /></template>
    <SignInForm :loading="loading" :error="error" :submit-label="submitLabel" @submit="submit" />
    <div v-if="retrySession && savedSessionRetryAvailable" class="ak-sign-in-retry">
      <SoftButton :loading="loading" @click="retry">Retry saved session</SoftButton>
    </div>
    <template v-if="$slots.footer || registerPath" #footer>
      <slot name="footer">no account? <RouterLink :to="registerPath!">use an invite</RouterLink></slot>
    </template>
  </AuthPageTemplate>
</template>

<style scoped>
.ak-sign-in-retry {
  display: flex;
  justify-content: center;
  margin-top: 12px;
}
</style>
