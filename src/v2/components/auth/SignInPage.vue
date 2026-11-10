<template>
  <AuthPageTemplate v-bind="$attrs" :logo-name="logoName" mode="login">
    <template v-if="slots.background" #background><slot name="background" /></template>
    <SignInForm :loading="loading" :error="error" :autofocus="autofocus" @submit="submit" />
    <div v-if="retrySession && savedSessionRetryAvailable" class="ik-auth__retry">
      <Button :loading="loading" @click="retry">Retry saved session</Button>
    </div>
    <template v-if="slots.footer || registerPath" #footer>
      <slot name="footer">no account? <RouterLink :to="registerPath!">use an invite</RouterLink></slot>
    </template>
  </AuthPageTemplate>
</template>

<script setup lang="ts">
// The whole login page of an inator application: `AuthPageTemplate` in
// the login mode with the `SignInForm`, "Retry saved session" (a soft
// `Button` 12px under the form, centred) while the store's `sessionError`
// is set and a saved session exists, the footer's "no account? use an
// invite" linking to `registerPath`, and what happens after: a sign-in
// opens the safe `?next=` path (`safeNextPath`, same origin only) or
// `homePath`; a rejection shows the store's `sessionError` as the form's
// notice; a failure the form's field or notice (`signInError`). The
// `sessionError` is the notice at first too, except right after an
// `AppScaffold` sign-out, which reports it itself. Attributes
// (`description`, `eyebrow`, `title`) go to the template.
//
// Not ported: `submitLabel`, `errorOptions`, `#brand` (nobody passed them).
import { inject, useSlots } from 'vue'
import { RouterLink, useRoute, useRouter } from 'vue-router'
import { signInError } from '../../api/auth-errors'
import { useAuthPageController, type AuthPageSessionRequest } from '../../api/auth-page'
import { safeNextPath } from '../../runtime/navigation'
import Button from '../Button.vue'
import AuthPageTemplate from './AuthPageTemplate.vue'
import type { SignInCredentials } from './authPages'
import SignInForm from './SignInForm.vue'
import { signOutReportKey } from './signOutReport'

defineOptions({ inheritAttrs: false })

const props = withDefaults(defineProps<{
  /** The application's prefix in the logo. */
  logoName: string
  /** The auth store's sign-in: true when signed in, false when rejected, null when superseded. */
  login: (credentials: SignInCredentials) => ReturnType<AuthPageSessionRequest>
  /** The auth store's retry of a saved session; offered while `sessionError` is set. */
  retrySession?: AuthPageSessionRequest
  /** The auth store's `sessionError`. */
  sessionError?: string | null
  /** Whether a saved session exists to retry (the API context's `hasCredentials`). */
  hasCredentials?: () => boolean
  /** Where a sign-in goes without a usable `?next=`. */
  homePath?: string
  /** The footer's "use an invite" link; the `#footer` slot replaces the line. */
  registerPath?: string
  /** Focus the username when the page is shown. */
  autofocus?: boolean
}>(), {
  retrySession: undefined,
  sessionError: null,
  hasCredentials: () => false,
  homePath: '/',
  registerPath: undefined,
  autofocus: true,
})

defineSlots<{
  /** Behind the page: an `AuthBackdrop` with the application's art. */
  background?(): unknown
  /** Under the form, in place of "no account? use an invite". */
  footer?(): unknown
}>()

const slots = useSlots()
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
  mapError: (failure: unknown) => signInError(failure),
}

async function submit(credentials: SignInCredentials) {
  await authenticate(() => props.login(credentials), callbacks)
}

async function retry() {
  if (props.retrySession) await retrySavedSession(props.retrySession, callbacks)
}
</script>

<style>
.ik-auth__retry {
  display: flex;
  justify-content: center;
  margin-top: 12px;
}
</style>
