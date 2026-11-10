<template>
  <!-- The toasts' column, on the public and the private branch alike (see the
       root AppScaffold): an application's own Toaster set up after this one
       draws nothing, so the ×'s name is set here. Beside the branches it makes
       the root a fragment: the attributes an application puts on the scaffold
       are bound to the branch root by hand. -->
  <Toaster :dismiss-label="toastDismissLabel" />
  <!-- Where `useDiscardGuard` and `useConfirmAction` ask, on both branches
       too: the kit's ConfirmDialog with no naive dialog provider. -->
  <ConfirmHost />

  <div v-if="publicPage || !authenticated" class="ik-app-public" v-bind="$attrs">
    <div v-if="signOutFailed && !authenticated" class="ik-app-public__notice">
      <InlineNotice tone="warning" role="alert" :message="signOutFailedMessage">
        <template #actions>
          <Button size="small" :loading="signingOut" @click="runSignOut">Retry sign-out</Button>
          <Button size="small" variant="quiet" @click="signOutFailed = false">Dismiss</Button>
        </template>
      </InlineNotice>
    </div>
    <slot name="public" />
  </div>

  <div v-else-if="immersive" class="ik-app ik-app--focus" v-bind="$attrs">
    <div class="ik-app__focus">
      <slot />
    </div>
  </div>

  <div
    v-else-if="!phone"
    class="ik-app ik-app--desktop"
    :class="{ 'ik-app--collapsed': collapsed, 'ik-app--surface': surface }"
    :style="frameStyle"
    v-bind="$attrs"
  >
    <aside class="ik-app__sidebar">
      <a class="ik-app__home" :href="homeHref" :aria-label="homeAriaLabel" @click="goHome">
        <img
          v-if="collapsed"
          class="ik-app__favicon"
          :src="faviconSrc"
          :alt="faviconAlt"
          :width="faviconSize"
          :height="faviconSize"
        >
        <slot v-else name="brand" :collapsed="false"><InatorLogo :name="brandName" :size="20" /></slot>
      </a>
      <nav class="ik-app__nav" :aria-label="navLabel">
        <AppNav
          :entries="nav"
          :current="currentKey"
          :expanded="openGroups"
          :collapsed="collapsed"
          @navigate="navigate"
          @action="act"
          @toggle="toggle"
        />
        <AppNav
          v-if="bottomNav.length"
          class="ik-app__bottom-nav"
          :entries="bottomNav"
          :current="currentKey"
          :expanded="openGroups"
          :collapsed="collapsed"
          @navigate="navigate"
          @action="act"
          @toggle="toggle"
        />
      </nav>
      <button
        type="button"
        class="ik-app__collapse"
        :aria-label="collapsed ? expandLabel : collapseLabel"
        :aria-expanded="!collapsed"
        :title="collapsed ? expandLabel : undefined"
        @click="setCollapsed(!collapsed)"
      >
        <span class="ik-app__collapse-icon" aria-hidden="true">
          <svg viewBox="0 0 16 16"><path d="M7.5 4L3.5 8l4 4M12.5 4l-4 4 4 4" fill="none" stroke="currentColor" stroke-width="1.5" stroke-linecap="round" stroke-linejoin="round" /></svg>
        </span>
        <span v-if="!collapsed" class="ik-app__collapse-label">{{ collapseLabel }}</span>
      </button>
      <div v-if="!collapsed" class="ik-app__footer">
        <slot name="footer"><BrandFooter /></slot>
      </div>
    </aside>
    <div class="ik-app__scroll">
      <div class="ik-app__frame">
        <slot />
      </div>
    </div>
  </div>

  <div
    v-else
    class="ik-app ik-app--phone"
    :class="{ 'ik-app--surface': surface }"
    :style="frameStyle"
    v-bind="$attrs"
  >
    <header class="ik-app__bar">
      <button
        ref="opener"
        type="button"
        class="ik-app__burger"
        :aria-label="openMenuLabel"
        aria-haspopup="dialog"
        :aria-expanded="drawerOpen"
        @click="drawerOpen = true"
      >
        <MenuOutline />
      </button>
      <a class="ik-app__home ik-app__home--bar" :href="homeHref" :aria-label="homeAriaLabel" @click="goHome">
        <slot name="brand" :collapsed="false"><InatorLogo :name="brandName" :size="20" /></slot>
      </a>
    </header>
    <div ref="phoneScroll" class="ik-app__scroll">
      <div v-if="surface" class="ik-app__frame">
        <slot />
      </div>
      <AppPullToRefresh
        v-else
        :disabled="!pullToRefresh"
        :scroll-target="phoneScroll"
        indicator-top="64px"
        @refresh="reloadPage"
      >
        <div class="ik-app__frame">
          <slot />
        </div>
      </AppPullToRefresh>
    </div>
    <dialog
      ref="drawer"
      class="ik-app__drawer"
      :class="{ 'ik-app__drawer--open': drawerIn }"
      :aria-label="navLabel"
      @cancel="drawerDialog.onCancel"
      @close="drawerDialog.onClose"
      @pointerdown="drawerDialog.onPointerdown"
      @click="drawerDialog.onClick"
    >
      <div ref="drawerPanel" class="ik-app__drawer-panel">
        <a class="ik-app__home" :href="homeHref" :aria-label="homeAriaLabel" @click="goHome">
          <slot name="brand" :collapsed="false"><InatorLogo :name="brandName" :size="20" /></slot>
        </a>
        <nav class="ik-app__nav" :aria-label="navLabel">
          <AppNav
            :entries="nav"
            :current="currentKey"
            :expanded="openGroups"
            @navigate="navigate"
            @action="act"
            @toggle="toggle"
          />
          <AppNav
            v-if="bottomNav.length"
            class="ik-app__bottom-nav"
            :entries="bottomNav"
            :current="currentKey"
            :expanded="openGroups"
            @navigate="navigate"
            @action="act"
            @toggle="toggle"
          />
        </nav>
        <div class="ik-app__footer ik-app__footer--drawer">
          <slot name="footer"><BrandFooter /></slot>
        </div>
      </div>
    </dialog>
  </div>
</template>

<script setup lang="ts">
// The application's frame, the root `AppScaffold` on native elements and
// nothing of naive-ui. Signed out, or on a public route (`publicPage`), the
// `#public` slot alone (the auth pages draw their own frame), with the notice
// of an unconfirmed sign-out over it. Signed in, the frame around the
// default slot:
//
// - a desktop: a 200px sidebar in the shell's chrome colour, its right edge a
//   line: the brand (the wordmark, 20px, 20px from the top, centred; a link
//   home), the nav (`nav` at the top, `bottomNav` at the bottom: links for
//   routes, buttons for actions and groups, see AppNav), the credits under
//   them; at its foot, over the credits, a 42px row as the nav's (a « 32px
//   in, its words 8px after it, muted; the pill under the pointer) collapses
//   it to 64px (the icons, the favicon for the brand, no credits; the row
//   then a » centred, 8px off the bottom), remembered under
//   `sidebarStorageKey` as the root's sidebar was. Named "Collapse sidebar"
//   or "Expand sidebar" (`collapseLabel`, `expandLabel`), `aria-expanded`. The page beside it scrolls
//   in its own pane (`ik-app__scroll`), 12px in (the PageShell's own 26px
//   and 16px inside that), the scrollbar's room kept whether the page
//   scrolls or not, at most `contentMaxWidth` (1200px) wide and centred.
// - a phone (767px and narrower): a 57px bar with the ☰ and the brand, the
//   page under it in its pane, 16px in, pulled down to reload
//   (`pullToRefresh`), and the nav in a drawer: a native `<dialog>` 280px wide
//   sliding in from the left over a scrim, so the browser keeps the page
//   inert and focus inside, and gives it back to the ☰ on close. Escape, a
//   tap on the scrim or a choice closes it; focus starts on its first link.
// - `focusMode` (on a phone, or under 540px of height with
//   `compactHeightFocus`, or everywhere with `desktopFocus`): no frame, the
//   page on the whole screen inside its safe area.
// - `contentMode: 'surface'`: the pane is the page's canvas, not padded and
//   not scrolled: a map, an editor.
//
// The current page's entry is `current`, or the route entry that is the path
// or its longest parent (`activeMenuKey`). A route entry navigates itself;
// an action key is emitted as `select`, except `__logout` with `signOut`:
// the scaffold signs out, opens `loginPath` without waiting for the server
// and, when the server does not confirm, says so there with a retry (the
// sign-in page then does not repeat it: `signOutReportKey`). `brandColors`
// sets `--color-brand` (and its hover and pressed) on the document while the
// scaffold is mounted: the brand of every v2 component, of an application's
// own CSS and of what is teleported out of this tree.
import {
  computed, nextTick, onBeforeUnmount, provide, readonly, ref, useTemplateRef, watch, watchEffect,
} from 'vue'
import { useRoute, useRouter } from 'vue-router'
import AppNav from './AppNav.vue'
import AppPullToRefresh from './AppPullToRefresh.vue'
import BrandFooter from './BrandFooter.vue'
import Button from './Button.vue'
import ConfirmHost from './ConfirmHost.vue'
import InatorLogo from './InatorLogo.vue'
import InlineNotice from './InlineNotice.vue'
import Toaster from './Toaster.vue'
import { signOutReportKey } from './auth/signOutReport'
import { firstControl, useDialog } from '../composables/useDialog'
import { useMediaQuery } from '../composables/useMediaQuery'
import { IK_MOBILE_BREAKPOINT } from '../constants'
import { activeMenuKey } from '../shell/activeMenuKey'
import type { AppBrandColors } from '../shell/brand'
import type { NavEntry, NavItem } from '../shell/nav'
import { MenuOutline } from '../shell/navGlyphs'

/** The action key AppScaffold signs out on when it is given `signOut`. */
const SIGN_OUT_KEY = '__logout'

defineOptions({ inheritAttrs: false })

const props = withDefaults(defineProps<{
  authenticated: boolean
  /** The current route is public: the `#public` slot, signed in or not. */
  publicPage?: boolean
  /** The application's prefix for the wordmark: "Thing". */
  brandName: string
  /** The nav at the top of the sidebar (`menuItem`, `menuGroup`, `menuDivider`). */
  nav: readonly NavEntry[]
  /** The nav at the bottom of the sidebar: Settings, Sign out. */
  bottomNav?: readonly NavEntry[]
  /**
   * The key of the current page's entry. Without it, the route entry that is
   * the current path or its longest parent path (`activeMenuKey`).
   */
  current?: string
  /** The groups open from the start (their keys); the user opens and closes them after. */
  expanded?: readonly string[]
  /**
   * Sign the user out when the `__logout` entry is chosen: the auth store's
   * `logout`. Without it, `__logout` is emitted as `select` like any other
   * action key.
   */
  signOut?: () => unknown
  loginPath?: string
  signOutFailedMessage?: string
  /** The name of the × on a toast, for a screen reader. */
  toastDismissLabel?: string
  /** The brand colour, set on the document as `--color-brand` (and `-hover`, `-pressed`). */
  brandColors?: AppBrandColors
  /** The page on the whole screen, without the frame, on a phone (see `desktopFocus`, `compactHeightFocus`). */
  focusMode?: boolean
  /** `focusMode` on a desktop too. */
  desktopFocus?: boolean
  /** `focusMode` in a window 540px high or less, whatever its width. */
  compactHeightFocus?: boolean
  /** `page`: a padded pane that scrolls; `surface`: the pane is the page's canvas. */
  contentMode?: 'page' | 'surface'
  /** The page's widest, centred: a number of px or a CSS length (1200px). */
  contentMaxWidth?: number | string
  /** The brand in the collapsed sidebar. */
  faviconSrc?: string
  faviconAlt?: string
  faviconSize?: number
  /** The name of the brand's link home. */
  homeAriaLabel?: string
  /** The name of the nav and of the phone's drawer. */
  navLabel?: string
  /** The name of the phone's ☰. */
  openMenuLabel?: string
  collapseLabel?: string
  expandLabel?: string
  /** Remembers the collapsed sidebar across reloads. */
  persistSidebar?: boolean
  sidebarStorageKey?: string
  /** A phone's pull down at the top of the page reloads it. */
  pullToRefresh?: boolean
}>(), {
  publicPage: false,
  bottomNav: () => [],
  current: undefined,
  expanded: () => [],
  signOut: undefined,
  loginPath: '/login',
  signOutFailedMessage: 'Local session cleared, but server sign-out could not be confirmed. Reloading may restore the session. Retry when connected.',
  toastDismissLabel: 'Dismiss',
  brandColors: undefined,
  focusMode: false,
  desktopFocus: false,
  compactHeightFocus: true,
  contentMode: 'page',
  contentMaxWidth: undefined,
  faviconSrc: '/favicon.svg',
  faviconAlt: 'App icon',
  faviconSize: 32,
  homeAriaLabel: 'Go to home',
  navLabel: 'Main',
  openMenuLabel: 'Open menu',
  collapseLabel: 'Collapse sidebar',
  expandLabel: 'Expand sidebar',
  persistSidebar: true,
  sidebarStorageKey: 'inator:app-layout:sidebar-collapsed',
  pullToRefresh: true,
})

const emit = defineEmits<{
  /** An action key was chosen (not a route: the scaffold navigates those). */
  select: [key: string]
}>()

defineSlots<{
  /** The page, inside the frame. */
  default?(): unknown
  /** A public page (sign-in, sign-up), without the frame. */
  public?(): unknown
  /** The brand in the sidebar, the bar and the drawer; the wordmark by default. */
  brand?(props: { collapsed: boolean }): unknown
  /** Under the nav; the credits by default. */
  footer?(): unknown
}>()

// Optional: a scaffold outside an application's router still renders.
const route = useRoute() as ReturnType<typeof useRoute> | undefined
const router = useRouter() as ReturnType<typeof useRouter> | undefined

const phone = useMediaQuery(`(max-width: ${IK_MOBILE_BREAKPOINT}px)`)
const compactHeight = useMediaQuery('(max-height: 540px)')
const immersive = computed(() => props.focusMode && (
  props.desktopFocus || phone.value || (props.compactHeightFocus && compactHeight.value)
))
const surface = computed(() => props.contentMode === 'surface')
const frameStyle = computed(() => {
  const width = props.contentMaxWidth
  if (width === undefined) return undefined
  return { '--ik-app-content-max-width': typeof width === 'number' ? `${width}px` : width }
})

const currentKey = computed(() => props.current
  ?? activeMenuKey(route?.path ?? '/', props.nav, props.bottomNav))

const homeHref = computed(() => {
  try {
    return router ? router.resolve('/').href : '/'
  } catch {
    return '/'
  }
})

// The sidebar.
function readCollapsed() {
  if (!props.persistSidebar || typeof window === 'undefined') return false
  try {
    return window.localStorage.getItem(props.sidebarStorageKey) === '1'
  } catch {
    return false
  }
}

const collapsed = ref(readCollapsed())

function setCollapsed(value: boolean) {
  collapsed.value = value
  if (!props.persistSidebar || typeof window === 'undefined') return
  try {
    window.localStorage.setItem(props.sidebarStorageKey, value ? '1' : '0')
  } catch {
    // Storage can be unavailable in private or restricted contexts.
  }
}

// The groups: those the application opens, and those the user toggles.
const toggled = ref(new Map<string, boolean>())
const openGroups = computed(() => {
  const open = new Set(props.expanded)
  for (const [key, value] of toggled.value) {
    if (value) open.add(key)
    else open.delete(key)
  }
  return [...open]
})

function toggle(item: NavItem) {
  const next = new Map(toggled.value)
  // In the collapsed sidebar a group's entries have no room: it opens the
  // sidebar and the group.
  if (collapsed.value && !phone.value) {
    setCollapsed(false)
    next.set(item.key, true)
  } else {
    next.set(item.key, !openGroups.value.includes(item.key))
  }
  toggled.value = next
}

// The phone's drawer.
const drawerOpen = ref(false)
const drawer = useTemplateRef<HTMLDialogElement>('drawer')
const drawerPanel = useTemplateRef<HTMLElement>('drawerPanel')
const phoneScroll = ref<HTMLElement | null>(null)
const drawerDialog = useDialog({
  dialog: drawer,
  panel: drawerPanel,
  show: () => drawerOpen.value && phone.value && !immersive.value,
  dismiss: () => { drawerOpen.value = false },
  shown: () => {
    const panel = drawerPanel.value
    if (panel) firstControl(panel)?.focus({ preventScroll: true })
  },
})
const drawerIn = drawerDialog.open
watch(immersive, focus => { if (focus) drawerOpen.value = false })
watch(phone, isPhone => { if (!isPhone) drawerOpen.value = false })

function navigate(item: NavItem) {
  drawerOpen.value = false
  void router?.push(item.key).catch(() => undefined)
}

function act(item: NavItem) {
  drawerOpen.value = false
  if (item.key === SIGN_OUT_KEY && props.signOut) void runSignOut()
  else emit('select', item.key)
}

function goHome(event: MouseEvent) {
  if (event.button !== 0 || event.metaKey || event.ctrlKey || event.shiftKey) return
  event.preventDefault()
  drawerOpen.value = false
  void router?.push('/').catch(() => undefined)
}

function reloadPage() {
  window.requestAnimationFrame(() => {
    window.setTimeout(() => window.location.reload(), 180)
  })
}

// Signing out.
const signingOut = ref(false)
const signOutFailed = ref(false)
// The notice is the one report of an unconfirmed sign-out; the sign-in page
// would otherwise show the store's copy of it in its form.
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
  let failed: Promise<boolean>
  try {
    failed = Promise.resolve(props.signOut()).then(() => false, () => true)
  } catch {
    failed = Promise.resolve(true)
  }
  await openLoginPage()
  signOutFailed.value = await failed
  signingOut.value = false
  await openLoginPage()
}

async function openLoginPage() {
  if (route?.path !== props.loginPath) await router?.push(props.loginPath).catch(() => undefined)
}

// A new sign-in makes an old sign-out failure moot.
watch(() => props.authenticated, (authenticated) => {
  if (!authenticated) return
  signOutFailed.value = false
  signOutReported.value = false
})

// The brand colour on the document, for every v2 component, an application's
// own CSS and the popovers on the top layer alike.
let brandVars: string[] = []
function clearBrandVars() {
  if (typeof document === 'undefined') return
  for (const name of brandVars) document.documentElement.style.removeProperty(name)
  brandVars = []
}
watchEffect(() => {
  if (typeof document === 'undefined') return
  const colors = props.brandColors
  const vars: Record<string, string> = {}
  if (colors?.primary) vars['--color-brand'] = colors.primary
  if (colors?.primaryHover) vars['--color-brand-hover'] = colors.primaryHover
  if (colors?.primaryPressed) vars['--color-brand-pressed'] = colors.primaryPressed
  clearBrandVars()
  for (const [name, value] of Object.entries(vars)) document.documentElement.style.setProperty(name, value)
  brandVars = Object.keys(vars)
})
onBeforeUnmount(clearBrandVars)

// A page that changes under an open drawer (the back button) closes it.
watch(() => route?.fullPath, () => { void nextTick(() => { drawerOpen.value = false }) })
</script>

<style>
.ik-app {
  /* The shell's chrome: the sidebar and the phone's bar, darker than the canvas. */
  --ik-app-chrome: #0f1012;
  --ik-app-sidebar-width: 200px;
  --ik-app-sidebar-collapsed-width: 64px;
  /* The credits stay low-contrast so they do not compete with the nav. */
  --ik-app-footer-color: #555;
  box-sizing: border-box;
  height: var(--ik-app-height, 100dvh);
  max-height: var(--ik-app-height, 100dvh);
  min-height: 0;
  overflow: hidden;
  background: var(--color-surface-0);
  color: var(--color-text);
}

.ik-app--desktop {
  display: grid;
  grid-template-columns: var(--ik-app-sidebar-width) minmax(0, 1fr);
  position: relative;
}

.ik-app--desktop.ik-app--collapsed {
  grid-template-columns: var(--ik-app-sidebar-collapsed-width) minmax(0, 1fr);
}

.ik-app--phone {
  display: flex;
  flex-direction: column;
}

/* The sidebar. */
.ik-app__sidebar {
  position: relative;
  z-index: 20;
  display: flex;
  flex-direction: column;
  min-width: 0;
  min-height: 0;
  border-right: 1px solid var(--color-border);
  background: var(--ik-app-chrome);
}

.ik-app__home {
  display: block;
  flex: none;
  box-sizing: border-box;
  min-width: 0;
  padding: 20px 16px;
  color: inherit;
  text-align: center;
  text-decoration: none;
  user-select: none;
  -webkit-tap-highlight-color: transparent;
}

.ik-app__home:focus-visible {
  outline: 2px solid var(--color-brand, var(--color-text-muted));
  outline-offset: -2px;
}

.ik-app__favicon {
  display: block;
  margin: 0 auto;
  object-fit: contain;
}

.ik-app__nav {
  display: flex;
  flex: 1 1 auto;
  flex-direction: column;
  min-height: 0;
  overflow-x: hidden;
  overflow-y: auto;
  padding-bottom: 6px;
}

.ik-app__bottom-nav {
  margin-top: auto;
  padding-top: 6px;
}

.ik-app__footer {
  flex: none;
  padding: 8px 12px;
  color: var(--ik-app-footer-color);
}

.ik-app__footer .ik-brand-footer {
  color: inherit;
}

/* The collapse row at the sidebar's foot: a nav row's geometry (42px, the
   glyph's 22px box 32px in, the words 8px after it, the pill 8px in), in
   the muted colour so it does not compete with the nav. */
.ik-app__collapse {
  appearance: none;
  position: relative;
  isolation: isolate;
  box-sizing: border-box;
  display: flex;
  flex: none;
  align-items: center;
  width: 100%;
  height: 42px;
  margin: 0;
  padding: 0 18px 0 32px;
  border: 0;
  background: transparent;
  color: var(--color-text-muted);
  font: inherit;
  font-size: 14px;
  line-height: 24.5px;
  text-align: left;
  cursor: pointer;
  outline: none;
  -webkit-tap-highlight-color: transparent;
}

.ik-app__collapse::before {
  content: '';
  position: absolute;
  inset: 0 8px;
  z-index: -1;
  border-radius: 3px;
  background: transparent;
  transition: background-color .15s ease;
}

.ik-app__collapse:hover {
  color: var(--color-text-strong);
}

.ik-app__collapse:hover::before {
  background: rgba(255, 255, 255, .06);
}

.ik-app__collapse:focus-visible::before {
  outline: 2px solid var(--color-brand, var(--color-text-muted));
  outline-offset: -2px;
}

.ik-app__collapse-icon {
  display: inline-flex;
  flex: none;
  align-items: center;
  justify-content: center;
  width: 22px;
  height: 22px;
  margin-right: 8px;
}

.ik-app__collapse-icon > svg {
  width: 18px;
  height: 18px;
}

.ik-app__collapse-label {
  flex: 1 1 auto;
  min-width: 0;
  overflow: hidden;
  white-space: nowrap;
  text-overflow: ellipsis;
}

/* Collapsed: the » alone, centred, 8px off the bottom (no credits under it). */
.ik-app--collapsed .ik-app__collapse {
  justify-content: center;
  margin-bottom: 8px;
  padding: 0;
}

.ik-app--collapsed .ik-app__collapse-icon {
  margin: 0;
  transform: scaleX(-1);
}

/* The page's pane. */
.ik-app__scroll {
  position: relative;
  z-index: 0;
  box-sizing: border-box;
  min-width: 0;
  min-height: 0;
  padding: 12px;
  overflow-x: hidden;
  overflow-y: auto;
  overscroll-behavior-y: contain;
  /* The scrollbar's room is kept while the page is short too, so a page
     that grows past the pane (a form opened, Edit mode) moves nothing
     sideways; the bar itself is thin, its thumb the strong border, where the
     root's naive scrollbar drew over the page and took no room. */
  scrollbar-gutter: stable;
  scrollbar-width: thin;
  scrollbar-color: var(--color-border-strong) transparent;
  background: var(--color-surface-0);
}

.ik-app__frame {
  max-width: var(--ik-app-content-max-width, 1200px);
  margin: 0 auto;
}

.ik-app--surface .ik-app__scroll {
  display: flex;
  padding: 0;
  overflow: hidden;
  /* A surface scrolls inside itself, edge to edge: no room kept. */
  scrollbar-gutter: auto;
}

.ik-app--surface .ik-app__frame {
  display: flex;
  flex: 1 1 auto;
  width: 100%;
  max-width: none;
  min-width: 0;
  min-height: 0;
  margin: 0;
  overflow: hidden;
}

.ik-app--surface .ik-app__frame > * {
  flex: 1 1 auto;
  min-width: 0;
  min-height: 0;
}

/* The phone. */
.ik-app__bar {
  display: flex;
  flex: none;
  align-items: center;
  gap: 12px;
  padding: 10px 14px;
  border-bottom: 1px solid var(--color-border);
  background: var(--ik-app-chrome);
}

.ik-app__burger {
  appearance: none;
  display: inline-flex;
  flex: none;
  align-items: center;
  justify-content: center;
  width: 36px;
  height: 36px;
  padding: 0;
  border: 0;
  border-radius: 8px;
  background: transparent;
  color: inherit;
  cursor: pointer;
  -webkit-tap-highlight-color: transparent;
}

.ik-app__burger > svg {
  width: 22px;
  height: 22px;
}

.ik-app__burger:focus-visible {
  outline: 2px solid var(--color-brand, var(--color-text-muted));
  outline-offset: -2px;
}

.ik-app__home--bar {
  flex: 1 1 auto;
  padding: 0;
  text-align: left;
}

.ik-app--phone .ik-app__scroll {
  flex: 1 1 auto;
  padding: 16px;
}

.ik-app--phone.ik-app--surface .ik-app__scroll {
  padding: 0;
}

/* The drawer: a modal dialog on the top layer, its panel 280px from the left. */
.ik-app__drawer {
  position: fixed;
  inset: 0;
  width: 100%;
  height: 100%;
  max-width: none;
  max-height: none;
  margin: 0;
  padding: 0;
  border: 0;
  background: transparent;
  color: var(--color-text);
  overflow: hidden;
}

.ik-app__drawer::backdrop {
  background: rgba(0, 0, 0, .3);
  opacity: 0;
  transition: opacity .22s ease;
}

.ik-app__drawer--open::backdrop {
  opacity: 1;
}

.ik-app__drawer-panel {
  --ik-app-chrome: var(--color-surface-raised);
  box-sizing: border-box;
  display: flex;
  flex-direction: column;
  width: min(280px, 100%);
  height: 100%;
  overflow: hidden;
  background: var(--color-surface-raised);
  box-shadow: 12px 0 40px rgba(0, 0, 0, .45);
  transform: translateX(-100%);
  transition: transform .22s cubic-bezier(.32, .72, 0, 1);
}

.ik-app__drawer--open > .ik-app__drawer-panel {
  transform: none;
}

/* The drawer's icons have a 24px box, as the root drawer's: the labels 64px in. */
.ik-app__drawer .ik-app-nav__icon {
  width: 24px;
  height: 24px;
}

.ik-app__footer--drawer {
  padding: 12px 12px max(12px, env(safe-area-inset-bottom, 0px));
}

/* Focus mode: the page on the whole screen, inside its safe area. */
.ik-app--focus {
  position: relative;
  isolation: isolate;
  width: 100%;
  min-width: 0;
  padding: env(safe-area-inset-top, 0px) env(safe-area-inset-right, 0px)
    env(safe-area-inset-bottom, 0px) env(safe-area-inset-left, 0px);
}

.ik-app__focus {
  display: flex;
  width: 100%;
  height: 100%;
  min-width: 0;
  min-height: 0;
  overflow: hidden;
}

.ik-app__focus > * {
  flex: 1 1 auto;
  min-width: 0;
  min-height: 0;
}

/* The public branch and the notice of an unconfirmed sign-out over it. */
.ik-app-public__notice {
  position: fixed;
  top: max(12px, env(safe-area-inset-top, 0px));
  left: 50%;
  z-index: 3000;
  width: min(560px, calc(100vw - 24px));
  transform: translateX(-50%);
}

@media (prefers-reduced-motion: reduce) {
  .ik-app__drawer::backdrop,
  .ik-app__drawer-panel {
    transition: none;
  }
}
</style>
