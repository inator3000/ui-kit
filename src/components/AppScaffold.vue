<template>
  <!-- The toasts' column, on the public and the private branch alike: the
       kit's own components say "Copied", "Selected 2 failed" and the sign-up
       notice through it. An application's own Toaster set up after this one
       (inside the slot, or after the scaffold) draws nothing: one column per
       page, so the ×'s name is set here. Beside the two branches it makes the
       root a fragment, so the attributes an application puts on the scaffold
       (class, style, data-*) are bound to the branch root by hand. -->
  <Toaster :dismiss-label="toastDismissLabel" />
  <n-config-provider
    v-if="publicPage || !authenticated"
    v-bind="$attrs"
    :theme="darkTheme"
    :theme-overrides="themeOverrides"
    :locale="locale || enUS"
    :date-locale="dateLocale || dateEnUS"
  >
    <n-message-provider>
      <n-dialog-provider>
        <div v-if="signOutFailed && !authenticated" class="inator-sign-out-notice">
          <InlineNotice tone="warning" role="alert">
            {{ signOutFailedMessage }}
            <template #action>
              <SoftButton :loading="signingOut" @click="runSignOut">Retry sign-out</SoftButton>
              <SoftButton variant="quiet" @click="signOutFailed = false">Dismiss</SoftButton>
            </template>
          </InlineNotice>
        </div>
        <slot name="public" />
      </n-dialog-provider>
    </n-message-provider>
  </n-config-provider>

  <AppLayout
    v-else
    v-bind="$attrs"
    :menu-options="menuOptions"
    :bottom-menu-options="bottomMenuOptions"
    :menu-value="selectedMenuKey"
    :menu-expanded-keys="menuExpandedKeys"
    :focus-mode="focusMode"
    :desktop-focus="desktopFocus"
    :compact-height-focus="compactHeightFocus"
    :content-mode="contentMode"
    :content-max-width="contentMaxWidth"
    :favicon-src="faviconSrc"
    :favicon-alt="faviconAlt"
    :favicon-size="faviconSize"
    :theme-overrides="themeOverrides"
    :locale="locale || enUS"
    :date-locale="dateLocale || dateEnUS"
    @menu-select="onMenuSelect"
  >
    <template #brand>
      <slot name="brand"><InatorLogo :name="brandName" :size="20" /></slot>
    </template>
    <template #footer>
      <slot name="footer"><BrandFooter /></slot>
    </template>
    <n-dialog-provider>
      <slot />
    </n-dialog-provider>
  </AppLayout>
</template>

<script setup lang="ts">
import {
  NConfigProvider,
  NDialogProvider,
  NMessageProvider,
  darkTheme,
  dateEnUS,
  enUS,
  type GlobalThemeOverrides,
  type MenuOption,
} from 'naive-ui'
import { computed, onBeforeUnmount, provide, readonly, ref, watch, watchEffect } from 'vue'
import { useRoute, useRouter } from 'vue-router'
import { DEFAULT_AUTH_STORE_MESSAGES } from '../api/auth-store'
import { inatorBrandCssVars } from '../theme'
import AppLayout from '../layout/AppLayout.vue'
import { activeMenuKey } from '../layout/activeMenuKey'
import BrandFooter from './BrandFooter.vue'
import InatorLogo from './InatorLogo.vue'
import InlineNotice from './InlineNotice.vue'
import SoftButton from './SoftButton.vue'
import { signOutReportKey } from './signOutReport'
import { providerSignOutUrl } from '../v2/api/provider-sign-out'
import Toaster from '../v2/components/Toaster.vue'

/** The menu key AppScaffold signs out on when it is given `signOut`. */
const SIGN_OUT_KEY = '__logout'

defineOptions({ inheritAttrs: false })

const props = withDefaults(defineProps<{
  authenticated: boolean
  publicPage?: boolean
  menuOptions: MenuOption[]
  bottomMenuOptions?: MenuOption[]
  /**
   * The selected menu key. Without it, the route menu key that is the current
   * path or its longest parent path is selected (`activeMenuKey`).
   */
  menuValue?: string
  menuExpandedKeys?: string[]
  /**
   * Sign the user out when the `__logout` menu item is chosen: the auth
   * store's `logout`. AppScaffold opens `loginPath` without waiting for the
   * server (the local session is cleared either way) and, when the server
   * does not confirm, shows `signOutFailedMessage` there with a retry. When it
   * resolves to `{ providerLogoutUrl }` (the auth store's `logout` over
   * `ApiClient.logout`, for a session single sign-on started), the browser
   * then leaves for that sign-out page at the provider. Without it,
   * `__logout` is emitted as `menu-select` like any other key.
   */
  signOut?: () => unknown
  loginPath?: string
  signOutFailedMessage?: string
  /**
   * The name of the × on a toast, for a screen reader ("Dismiss"). The
   * scaffold's `Toaster` is the one that draws, so an application's own
   * `Toaster` cannot set it; this prop can.
   */
  toastDismissLabel?: string
  /** Enables AppLayout's responsive immersive route surface. */
  focusMode?: boolean
  /** Extends focus mode to desktop; disabled by default for existing apps. */
  desktopFocus?: boolean
  /** Keeps legacy compact-landscape focus behavior; disable for desktop tools that need navigation. */
  compactHeightFocus?: boolean
  /** Controls whether authenticated content is a padded page or full canvas. */
  contentMode?: 'page' | 'surface'
  contentMaxWidth?: number | string
  /** Cache-bust this URL when the collapsed desktop brand asset changes. */
  faviconSrc?: string
  faviconAlt?: string
  faviconSize?: number
  brandName: string
  themeOverrides?: GlobalThemeOverrides
  locale?: any
  dateLocale?: any
}>(), {
  publicPage: false,
  bottomMenuOptions: () => [],
  menuValue: undefined,
  menuExpandedKeys: () => [],
  signOut: undefined,
  loginPath: '/login',
  signOutFailedMessage: DEFAULT_AUTH_STORE_MESSAGES.logoutUnavailable as string,
  toastDismissLabel: 'Dismiss',
  focusMode: false,
  desktopFocus: false,
  compactHeightFocus: true,
  contentMode: 'page',
  contentMaxWidth: undefined,
  faviconSrc: '/favicon.svg',
  faviconAlt: 'App icon',
  faviconSize: 32,
  themeOverrides: () => ({}),
  locale: undefined,
  dateLocale: undefined,
})

const emit = defineEmits<{
  'menu-select': [key: string]
}>()

const route = useRoute()
const router = useRouter()

const selectedMenuKey = computed(() => props.menuValue
  ?? activeMenuKey(route?.path ?? '/', props.menuOptions, props.bottomMenuOptions))

const signingOut = ref(false)
const signOutFailed = ref(false)
// The notice below is the one report of an unconfirmed sign-out; the
// sign-in page would otherwise show the store's copy of it in its form.
const signOutReported = ref(false)
provide(signOutReportKey, readonly(signOutReported))

async function runSignOut() {
  if (!props.signOut || signingOut.value) return
  signingOut.value = true
  signOutFailed.value = false
  signOutReported.value = true
  // Open the login page before the server answers: a private page left
  // mounted without a session makes requests whose 401 reloads the app, and
  // the refresh cookie an unconfirmed sign-out left valid signs the user back
  // in. The second push covers a session cleared after the first navigation.
  // The outcome is read before navigating: a rejection while the login
  // page's chunk loads must not surface as an unhandled one.
  // A session single sign-on started also signs out at the provider: once
  // the server confirmed, the browser leaves for the provider's sign-out
  // page (`providerLogoutUrl`), which sends it back to the login page.
  let outcome: Promise<{ failed: boolean, providerUrl: string | null }>
  try {
    outcome = Promise.resolve(props.signOut()).then(
      value => ({ failed: false, providerUrl: providerSignOutUrl(value) }),
      () => ({ failed: true, providerUrl: null }),
    )
  } catch {
    outcome = Promise.resolve({ failed: true, providerUrl: null })
  }
  await openLoginPage()
  const { failed, providerUrl } = await outcome
  signOutFailed.value = failed
  signingOut.value = false
  await openLoginPage()
  // Not once someone signed in again while the server was answering: that
  // new session is not the one to sign out at the provider.
  // Not once someone signed in again while the server was answering: that
  // new session is not the one to sign out at the provider.
  if (providerUrl && !props.authenticated) globalThis.location.assign(providerUrl)
}

async function openLoginPage() {
  if (route?.path !== props.loginPath) await router?.push(props.loginPath).catch(() => undefined)
}

function onMenuSelect(key: string) {
  if (key === SIGN_OUT_KEY && props.signOut) void runSignOut()
  else emit('menu-select', key)
}

// The brand colour of the theme, for the kit's stylesheet, an application's
// Tailwind utilities and popups teleported out of this tree alike.
let brandVars: string[] = []
const clearBrandVars = () => {
  if (typeof document === 'undefined') return
  for (const name of brandVars) document.documentElement.style.removeProperty(name)
  brandVars = []
}
watchEffect(() => {
  if (typeof document === 'undefined') return
  const vars = inatorBrandCssVars(props.themeOverrides)
  clearBrandVars()
  for (const [name, value] of Object.entries(vars)) document.documentElement.style.setProperty(name, value)
  brandVars = Object.keys(vars)
})
onBeforeUnmount(clearBrandVars)

// A new sign-in makes an old sign-out failure moot.
watch(() => props.authenticated, authenticated => {
  if (!authenticated) return
  signOutFailed.value = false
  signOutReported.value = false
})
</script>

<style scoped>
.inator-sign-out-notice {
  position: fixed;
  top: max(12px, env(safe-area-inset-top));
  left: 50%;
  z-index: 3000;
  width: min(560px, calc(100vw - 24px));
  transform: translateX(-50%);
}
</style>
