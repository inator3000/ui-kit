<template>
  <AuthPageTemplate v-bind="$attrs" :logo-name="logoName" mode="login">
    <template v-if="slots.background" #background><slot name="background" /></template>
    <InlineNotice v-if="invited && !refusal" class="ik-auth__invitation" tone="info">
      {{ registerPath && passwordLogin ? invitationText : 'You opened an invitation. Sign in to see it.' }}
    </InlineNotice>
    <SsoSignIn v-if="sso" :routes="sso" @password-login="enabled => passwordLogin = enabled" />
    <div v-if="refusal" class="ik-auth__origin" data-ik-origin-refusal>
      <InlineNotice tone="warning" :message="refusalLine" />
      <Button v-if="refusalTarget" class="ik-auth__origin-open" variant="primary" size="large" :href="refusalTarget">
        {{ refusalWords.open(refusal.expectedOrigin) }}
      </Button>
      <p class="ik-auth__origin-hint">{{ refusal.source === 'request' ? refusalWords.requestHint : refusalWords.configuredHint }}</p>
    </div>
    <SignInForm v-if="passwordLogin" :loading="loading" :error="refusal ? null : error" :autofocus="autofocus && !refusal" :initial-credentials="initialCredentials" @submit="submit" />
    <div v-if="retrySession && savedSessionRetryAvailable && !refusal" class="ik-auth__retry">
      <Button :loading="loading" @click="retry">Retry saved session</Button>
    </div>
    <template v-if="slots.footer || (registerPath && passwordLogin)" #footer>
      <slot name="footer">no account? <RouterLink :to="registerTo">use an invite</RouterLink></slot>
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
// The link to `registerPath` keeps `?next=`, so what the visitor came for
// opens after a registration too. When that is a workspace's invitation
// (`/join/<code>`), a line above the form says so, and that a new account may
// take a code of its own (`invitationText`).
//
// With `sso` (`createSsoRoutes`, backend-kit's single sign-on) the form
// has the provider's "Sign in with …" button above it (`SsoSignIn`), and the
// form goes while an admin has switched password sign-in off, and with it
// the "use an invite" line (registering takes a password).
//
// The page opened at an address the server refuses (backend-kit's
// `origin_not_allowed`, met by the auth store's restore or retry or by a
// sign-in): a warning above the form says so in one plain line ("This page
// is open at …, but the app's address is …"), a primary "Open …" button
// opens the same path at a configured address, and a small line tells an admin
// which setting to change; the form shows no error of its own then, and
// "Retry saved session" is gone (a retry from here cannot work). The words
// come from `originMessages` (an application's own language).
//
// Not ported: `submitLabel`, `errorOptions`, `#brand` (nobody passed them).
import { computed, inject, ref, useSlots } from 'vue'
import { RouterLink, useRoute, useRouter } from 'vue-router'
import { signInError } from '../../api/auth-errors'
import { useAuthPageController, type AuthPageSessionRequest } from '../../api/auth-page'
import {
  DEFAULT_ORIGIN_REFUSAL_MESSAGES,
  clearOriginRefusal,
  currentPageOrigin,
  originRefusalMessage,
  originRefusalTarget,
  pageOriginRefusal,
  reportOriginRefusal,
  type OriginRefusalMessages,
} from '../../api/origin-refusal'
import InlineNotice from '../InlineNotice.vue'
import { safeNextPath } from '../../runtime/navigation'
import { invitationCode, nextPathOf } from '../../workspaces/invitation'
import Button from '../Button.vue'
import AuthPageTemplate from './AuthPageTemplate.vue'
import type { SignInCredentials } from './authPages'
import SignInForm from './SignInForm.vue'
import SsoSignIn from './SsoSignIn.vue'
import type { SsoRoutes } from '../../credentials/sso'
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
  /** What a visitor who came with a workspace's invitation is told; for an application's own language. */
  invitationText?: string
  /** Focus the username when the page is shown. */
  autofocus?: boolean
  /** backend-kit's single sign-on (`createSsoRoutes`): its button above the form. */
  sso?: Pick<SsoRoutes, 'options'>
  /**
   * The form's starting values (a public demo's shared account: the visitor
   * only presses Sign in). Filled in when they arrive while the fields are
   * empty, never over what was typed.
   */
  initialCredentials?: SignInCredentials | null
  /**
   * The application's words for a failed sign-in, before the kit's own
   * (`signInError`): a string replaces them, `undefined` keeps them.
   */
  errorMessage?: (failure: unknown) => string | undefined
  /** The words for a page open at an address the server refuses; English by default. */
  originMessages?: Partial<OriginRefusalMessages>
}>(), {
  retrySession: undefined,
  sessionError: null,
  hasCredentials: () => false,
  homePath: '/',
  registerPath: undefined,
  invitationText: 'You opened an invitation. Sign in to see it, or create an account first: that may take a code of its own, from this server’s admin.',
  autofocus: true,
  sso: undefined,
  initialCredentials: null,
  errorMessage: undefined,
  originMessages: undefined,
})

defineSlots<{
  /** Behind the page: an `AuthBackdrop` with the application's art. */
  background?(): unknown
  /** Under the form, in place of "no account? use an invite". */
  footer?(): unknown
}>()

const slots = useSlots()
const passwordLogin = ref(true)
const route = useRoute()
const router = useRouter()
const signOutReported = inject(signOutReportKey, null)
const { authenticate, error, loading, retrySavedSession, savedSessionRetryAvailable } = useAuthPageController({
  initialError: signOutReported?.value ? null : props.sessionError,
  sessionError: () => props.sessionError,
  hasCredentials: () => props.hasCredentials(),
})

const next = computed(() => nextPathOf(route.query.next))
const invited = computed(() => invitationCode(next.value) !== null)
const registerTo = computed(() => {
  const { path, query, hash } = router.resolve(props.registerPath ?? '/')
  return { path, hash, query: next.value ? { ...query, next: next.value } : query }
})

const refusal = pageOriginRefusal
const refusalWords = computed(() => ({ ...DEFAULT_ORIGIN_REFUSAL_MESSAGES, ...props.originMessages }))
const refusalLine = computed(() =>
  refusal.value ? originRefusalMessage(refusal.value, currentPageOrigin(), refusalWords.value.mismatch) : '',
)
// A button only to a configured address, and not to the one the page is
// already at. An address the server derived from the request is the hop
// behind a reverse proxy (an internal host, or http for an https page):
// nothing a browser should open, so that case gets the proxy hint only.
const refusalTarget = computed(() =>
  refusal.value && refusal.value.expectedOrigin !== currentPageOrigin()
    ? originRefusalTarget(refusal.value)
    : undefined,
)

const callbacks = {
  onAuthenticated: () => {
    clearOriginRefusal()
    return router.push(safeNextPath(route.query.next, { fallback: props.homePath }))
  },
  // The warning above the form says it: no error under the form as well.
  mapError: (failure: unknown) =>
    reportOriginRefusal(failure) ? null : props.errorMessage?.(failure) ?? signInError(failure),
}

async function submit(credentials: SignInCredentials) {
  await authenticate(() => props.login(credentials), callbacks)
}

async function retry() {
  if (props.retrySession) await retrySavedSession(props.retrySession, callbacks)
}
</script>

<style>
.ik-auth__invitation {
  margin-bottom: 16px;
}
.ik-auth__origin {
  display: flex;
  flex-direction: column;
  gap: 12px;
  margin-bottom: 16px;
}
.ik-auth__origin-open {
  align-self: stretch;
}
.ik-auth__origin-hint {
  margin: 0;
  color: var(--color-text-dim, var(--color-text-muted));
  font-size: 13px;
  line-height: 1.5;
  overflow-wrap: anywhere;
}
.ik-auth__retry {
  display: flex;
  justify-content: center;
  margin-top: 12px;
}
</style>
