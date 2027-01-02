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
  <GlobalSearch
    v-if="searching"
    v-model:show="searchOpen"
    :sources="search"
    :layout="searchLayout"
    :namespace="searchNamespace ?? brandName"
    :workspace="activeWorkspace ?? null"
    :label="searchLabel"
    :placeholder="searchPlaceholder"
  />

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

  <!-- One root for the desktop, the phone and focus mode, and the page in
       one place in it: a window resized across the breakpoint (or into focus
       mode) swaps the chrome around the page (the sidebar, the bar, the tabs)
       and never the page itself, which keeps what was typed in it, an open
       dialog, the focus and the scroll. -->
  <div
    v-else
    class="ik-app"
    :class="rootClass"
    :style="immersive ? undefined : frameStyle"
    v-bind="$attrs"
  >
    <aside v-if="layout === 'desktop'" class="ik-app__sidebar">
      <a class="ik-app__home" :href="homeHref" :aria-label="homeLabel()" @click="goHome">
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
      <!-- Search and the shell's buttons (the bell) in one row; without buttons display: contents. -->
      <div class="ik-app__search-row" :class="{ 'ik-app__search-row--actions': $slots.actions }">
        <button
          v-if="searching"
          type="button"
          class="ik-app__search"
          :aria-label="collapsed ? searchLabel : undefined"
          :title="collapsed ? `${searchLabel} (/)` : undefined"
          aria-haspopup="dialog"
          :aria-expanded="searchOpen"
          aria-keyshortcuts="/ Control+K Meta+K"
          @click="searchOpen = true"
        >
          <component :is="icons.search" />
          <template v-if="!collapsed"><span class="ik-app__search-label">{{ searchLabel }}</span><kbd>/</kbd></template>
        </button>
        <div v-if="$slots.actions" class="ik-app__actions ik-app__actions--search">
          <slot name="actions" :collapsed="collapsed" :phone="false" />
        </div>
      </div>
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
          v-if="bottomNav.length && !account"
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
      <!-- The instance's own short line (a demo, maintenance): above the account. -->
      <div v-if="$slots.notice" class="ik-app__notice">
        <slot name="notice" :collapsed="collapsed" :phone="false" />
      </div>
      <!-- The account chip has the sidebar's whole width: the bell is up beside Search. -->
      <AppAccount
        v-if="account"
        :account="account"
        :workspaces="workspaces"
        :active-workspace="activeWorkspace"
        :entries="bottomNav"
        :workspace-entries="workspaceNav"
        :collapsed="collapsed"
        :menu-label="accountLabel"
        :workspaces-label="workspacesLabel"
        @select-workspace="selectWorkspace"
        @action="act"
        @navigated="drawerOpen = false"
      />
      <div class="ik-app__footer">
        <div v-if="!collapsed" class="ik-app__credits">
          <slot name="footer"><BrandFooter /></slot>
        </div>
        <button
          type="button"
          class="ik-app__collapse"
          :aria-label="collapsed ? expandLabel : collapseLabel"
          :aria-expanded="!collapsed"
          :title="collapsed ? expandLabel : collapseLabel"
          @click="setCollapsed(!collapsed)"
        >
          <svg viewBox="0 0 16 16" aria-hidden="true"><path d="M7.5 4L3.5 8l4 4M12.5 4l-4 4 4 4" fill="none" stroke="currentColor" stroke-width="1.5" stroke-linecap="round" stroke-linejoin="round" /></svg>
        </button>
      </div>
    </aside>
    <header v-if="layout === 'phone'" class="ik-app__bar" :class="{ 'ik-app__bar--tabs': tabsOn }">
      <button
        v-if="!tabsOn"
        ref="opener"
        type="button"
        class="ik-app__burger"
        :aria-label="openMenuLabel"
        aria-haspopup="dialog"
        :aria-expanded="drawerOpen"
        @click="drawerOpen = true"
      >
        <component :is="icons.menu" />
      </button>
      <a class="ik-app__home ik-app__home--bar" :href="homeHref" :aria-label="homeLabel()" @click="goHome">
        <slot name="brand" :collapsed="false"><InatorLogo :name="brandName" :size="20" /></slot>
      </a>
      <template v-if="searching">
        <!-- Focused in the tap itself: iOS raises the keyboard only for a
             focus inside the gesture, and keeps it as focus moves on to the
             dialog's field. -->
        <input ref="searchProxy" class="ik-app__search-proxy" type="text" tabindex="-1" aria-hidden="true" @focus="onSearchProxyFocus">
        <button
          ref="searchButton"
          type="button"
          class="ik-app__burger ik-app__search-button"
          :aria-label="searchLabel"
          aria-haspopup="dialog"
          :aria-expanded="searchOpen"
          @click="openSearchFromTap"
        >
          <component :is="icons.search" />
        </button>
      </template>
      <div v-if="$slots.actions" class="ik-app__actions ik-app__actions--bar">
        <slot name="actions" :collapsed="false" :phone="true" />
      </div>
      <!-- Every entry a tab: no More, so the account's sheet opens here. -->
      <button
        v-if="tabsOn && !tabSplit.more && account"
        type="button"
        class="ik-app__burger ik-app__account-button"
        :aria-label="accountLabel"
        aria-haspopup="dialog"
        @click="tabBar?.openSheet()"
      >
        <span class="ik-app-account__avatar" aria-hidden="true">{{ initialOf(account.name) }}<span v-if="accountFlag" class="ik-app-account__dot" /></span>
      </button>
    </header>
    <!-- The pull to refresh is the phone's, on a page that scrolls; elsewhere
         it is there and draws nothing, so the page under it stays put. -->
    <div ref="phoneScroll" :class="immersive ? 'ik-app__focus' : 'ik-app__scroll'">
      <AppPullToRefresh
        :bare="layout !== 'phone' || surface"
        :disabled="!pullToRefresh"
        :fixed-to-screen="pageFixedToScreen"
        :scroll-target="phoneScroll"
        indicator-top="64px"
        @refresh="reloadPage"
      >
        <div class="ik-app__frame">
          <slot />
        </div>
      </AppPullToRefresh>
    </div>
    <AppTabBar
      v-if="layout === 'phone' && tabsOn"
      ref="tabBar"
      :tabs="tabSplit.tabs"
      :overflow="tabSplit.overflow"
      :more="tabSplit.more"
      :floating="phoneTabsStyle === 'floating'"
      :action="phoneAction"
      :current="currentKey"
      :expanded="openGroups"
      :account="account"
      :workspaces="workspaces"
      :active-workspace="activeWorkspace"
      :workspace-nav="workspaceNav"
      :bottom-nav="bottomNav"
      :nav-label="navLabel"
      :more-label="moreLabel"
      :account-label="accountLabel"
      :workspaces-label="workspacesLabel"
      @navigate="navigate"
      @action="actFromTabs"
      @toggle="toggle"
      @select-workspace="selectWorkspace"
    >
      <template v-if="$slots.notice" #notice>
        <slot name="notice" :collapsed="false" :phone="true" />
      </template>
    </AppTabBar>
    <dialog
      v-if="layout === 'phone' && !tabsOn"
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
        <a class="ik-app__home" :href="homeHref" :aria-label="homeLabel()" @click="goHome">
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
            v-if="bottomNav.length && !account"
            class="ik-app__bottom-nav"
            :entries="bottomNav"
            :current="currentKey"
            :expanded="openGroups"
            @navigate="navigate"
            @action="act"
            @toggle="toggle"
          />
        </nav>
        <div v-if="$slots.notice" class="ik-app__notice">
          <slot name="notice" :collapsed="false" :phone="true" />
        </div>
        <AppAccount
          v-if="account"
          :account="account"
          :workspaces="workspaces"
          :active-workspace="activeWorkspace"
          :entries="bottomNav"
          :workspace-entries="workspaceNav"
          :menu-label="accountLabel"
          :workspaces-label="workspacesLabel"
          @select-workspace="selectWorkspace"
          @action="act"
          @navigated="drawerOpen = false"
        />
        <div class="ik-app__footer ik-app__footer--drawer">
          <div class="ik-app__credits">
            <slot name="footer"><BrandFooter /></slot>
          </div>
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
//   routes, buttons for actions and groups, see AppNav). With `account`,
//   the account block at its foot instead of `bottomNav` (AppAccount: the
//   workspace of `workspaces` that is `activeWorkspace` and the user, its
//   menu the workspaces to switch to, reported as `selectWorkspace`, and
//   `bottomNav`'s entries). Under it the credits, from 20px in (the
//   version in the monospace over "built by", on one line), and at their
//   right end, centred on them and 6px from the edge, a 28px button with a
//   muted « (16px) that collapses the
//   sidebar to 64px (the icons, the favicon for the brand, the account's
//   badge alone, no credits; the button then a », centred under the
//   badge), remembered under `sidebarStorageKey` as the root's sidebar was.
//   Named "Collapse sidebar" or "Expand sidebar" (`collapseLabel`,
//   `expandLabel`, its title too), `aria-expanded`. The page beside it scrolls
//   in its own pane (`ik-app__scroll`), 12px in (the PageShell's own 26px
//   and 16px inside that), the scrollbar's room kept whether the page
//   scrolls or not, at most `contentMaxWidth` (1200px) wide and centred.
// - a phone (767px and narrower): a 57px bar with the ☰ and the brand, the
//   page under it in its pane, 16px in, pulled down to reload
//   (the bar keeps the page's edges: the wordmark or the ☰'s glyph starts
//   where the PageShell's cards do, the last button's glyph ends where they
//   end, its hit area running on into the bar's padding)
//   (`pullToRefresh`), and the nav in a drawer: a native `<dialog>` 280px wide
//   sliding in from the left over a scrim, so the browser keeps the page
//   inert and focus inside, and gives it back to the ☰ on close. Escape, a
//   tap on the scrim or a choice closes it; focus starts on its first link.
//   The same rows, the same account block and the credits at its foot.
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
import AppAccount from './AppAccount.vue'
import AppNav from './AppNav.vue'
import AppPullToRefresh from './AppPullToRefresh.vue'
import AppTabBar from './AppTabBar.vue'
import BrandFooter from './BrandFooter.vue'
import Button from './Button.vue'
import GlobalSearch from './GlobalSearch.vue'
import ConfirmHost from './ConfirmHost.vue'
import InatorLogo from './InatorLogo.vue'
import InlineNotice from './InlineNotice.vue'
import Toaster from './Toaster.vue'
import { signOutReportKey } from './auth/signOutReport'
import { providerSignOutUrl } from '../api/provider-sign-out'
import { confirmAction } from '../confirm'
import { firstControl, openDialogs, useDialog } from '../composables/useDialog'
import { useMediaQuery } from '../composables/useMediaQuery'
import { IK_MOBILE_BREAKPOINT } from '../constants'
import { activeMenuKey } from '../shell/activeMenuKey'
import { useModalRoute } from '../shell/modalRoute'
import { initialOf, type AppAccount as Account, type AppWorkspace } from '../shell/account'
import { navBadge } from '../shell/nav'
import { phoneTabs as splitPhoneTabs } from '../shell/phoneTabs'
import type { AppBrandColors } from '../shell/brand'
import type { NavEntry, NavItem } from '../shell/nav'
import { icons } from '../icons/icons'
import { focusQuietly, installInputModality } from '../modality'
import { installSubmitShortcut } from '../submitShortcut'
import { recentSearches, searchShortcut, type GlobalSearchSource } from '../globalSearch'
import { provideWorkspaceScope } from '../shell/workspaceScope'
import '../styles/bar-button.css'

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
  /**
   * The nav at the bottom of the sidebar: Settings, Sign out. With `account`,
   * the entries of the account menu instead.
   */
  bottomNav?: readonly NavEntry[]
  /**
   * The signed-in user (`{ name, subtitle? }`): an account block at the
   * sidebar's foot (and the drawer's) whose menu holds `bottomNav`, their
   * badges at their rows' ends (a dot on the block while any has one).
   * Without it, `bottomNav` is rows at the bottom of the nav.
   */
  account?: Account
  /** The user's workspaces: the menu lists them to switch between when there are two or more. */
  workspaces?: readonly AppWorkspace[]
  /**
   * Entries under the workspaces in the account menu: "New workspace" (an
   * action key, emitted as `select`), "Manage workspaces" (a route, e.g. a
   * `SettingsDialog`'s `/settings/workspaces`).
   */
  workspaceNav?: readonly NavEntry[]
  /**
   * The id of the workspace in use: its badge and name on the account block.
   * Changing it switches workspace in place: the page (`PageRouterView`) and
   * a `SettingsDialog`'s screen mount again and load the new one's data
   * (`WorkspaceScoped`; a store watches `useWorkspaceScope()`), no reload.
   */
  activeWorkspace?: string | number
  /** The name of the account menu. */
  accountLabel?: string
  /** The heading over the workspaces in the account menu. */
  workspacesLabel?: string
  /**
   * The key of the current page's entry. Without it, the route entry that is
   * the current path or its longest parent path (`activeMenuKey`).
   */
  current?: string
  /** The groups open from the start (their keys); the user opens and closes them after. */
  expanded?: readonly string[]
  /**
   * Sign the user out when the `__logout` entry is chosen: the auth store's
   * `logout`. When it resolves to `{ providerLogoutUrl }` (the auth store's
   * `logout` over `ApiClient.logout`, for a session single sign-on started),
   * the browser leaves for that sign-out page at the provider once the
   * server confirmed. Without it, `__logout` is emitted as `select` like any
   * other action key.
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
  /**
   * The name of the brand's link home. Defaults to “{brandName}inator3000 — Go to home”.
   * With a custom `#brand` slot it defaults to “Go to home”; include your wordmark here.
   */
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
  /**
   * On a phone a `position: fixed` element of the page (an editor's Save bar)
   * is held to the screen, as on a desktop. Without it the pull to refresh
   * holds it to the page: on a long one it stands at the page's end. The
   * element clears the tab bar with `bottom: var(--ik-app-tabs-height, 0px)`.
   */
  pageFixedToScreen?: boolean
  /**
   * The global search's sources (`createApiSearchSource`, `navSearchSource`):
   * with any, the sidebar's "Search /" and the phone bar's magnifier, and
   * "/" or Ctrl K / ⌘ K on every signed-in page open it (GlobalSearch),
   * also on a page whose list has its own search (`useListKeys`'s
   * `page.search`): that one is a click away, or ↑ from the list's first item.
   */
  search?: readonly GlobalSearchSource[]
  searchLayout?: 'palette' | 'preview' | 'inline'
  /** Where recents are kept apart (one application's); `brandName` if left out. */
  searchNamespace?: string
  searchLabel?: string
  searchPlaceholder?: string
  /**
   * A tab bar at a phone's foot instead of the ☰ and its drawer (AppTabBar):
   * at most five slots (`phoneTabs`); entries marked `phoneTab` when they
   * do not all fit, the rest in More's bottom sheet with the account, the
   * workspaces and `bottomNav`.
   */
  phoneTabs?: boolean
  /** `always`: More closes the bar even when every entry would fit. */
  phoneTabsMore?: 'auto' | 'always'
  /**
   * `floating`: the bar is a solid pill inset from the edges and the foot,
   * the page scrolling on under it (its pane padded by the bar's reach).
   */
  phoneTabsStyle?: 'docked' | 'floating'
  /** A centre "+" in the bar (a route or an action key), in place of the page's floating button. */
  phoneAction?: NavItem
  /** The name of the bar's More tab and its sheet. */
  moreLabel?: string
  /** The title of the question Sign out in More asks first. */
  signOutConfirmTitle?: string
  /** Its text, under the title. */
  signOutConfirmText?: string
  /** Its button that signs out (beside Cancel). */
  signOutConfirmLabel?: string
}>(), {
  publicPage: false,
  bottomNav: () => [],
  account: undefined,
  workspaces: () => [],
  workspaceNav: () => [],
  activeWorkspace: undefined,
  accountLabel: 'Account',
  workspacesLabel: 'Workspaces',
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
  homeAriaLabel: undefined,
  navLabel: 'Main',
  openMenuLabel: 'Open menu',
  collapseLabel: 'Collapse sidebar',
  expandLabel: 'Expand sidebar',
  persistSidebar: true,
  sidebarStorageKey: 'inator:app-layout:sidebar-collapsed',
  pullToRefresh: true,
  pageFixedToScreen: false,
  search: () => [],
  searchLayout: 'palette',
  searchNamespace: undefined,
  searchLabel: 'Search',
  searchPlaceholder: 'Search…',
  phoneTabs: false,
  phoneTabsMore: 'auto',
  phoneTabsStyle: 'docked',
  phoneAction: undefined,
  moreLabel: 'More',
  signOutConfirmTitle: 'Sign out?',
  signOutConfirmText: 'You will need to sign in again to use this app.',
  signOutConfirmLabel: 'Sign out',
})

const emit = defineEmits<{
  /** An action key was chosen (not a route: the scaffold navigates those). */
  select: [key: string]
  /** A workspace was chosen in the account menu: its id. */
  selectWorkspace: [id: string | number]
}>()

const slots = defineSlots<{
  /** The page, inside the frame. */
  default?(): unknown
  /** A public page (sign-in, sign-up), without the frame. */
  public?(): unknown
  /** The brand in the sidebar, the bar and the drawer; the wordmark by default. */
  brand?(props: { collapsed: boolean }): unknown
  /** Under the nav; the credits by default. */
  footer?(): unknown
  /**
   * Shell-wide buttons (the notification bell): beside Search at the
   * sidebar's top, under the magnifier when collapsed, and at the phone
   * bar's end. The account block at the foot keeps the sidebar's whole
   * width. Icon-sized controls only; nothing renders without it.
   */
  actions?(props: { collapsed: boolean, phone: boolean }): unknown
  /**
   * The instance's own short line (a public demo, a maintenance window),
   * small and muted, directly above the account: in the sidebar
   * (`collapsed` as it is), in the phone drawer, and at the top of the
   * phone's More sheet (`phone`). Nothing renders without it.
   */
  notice?(props: { collapsed: boolean, phone: boolean }): unknown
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
const layout = computed(() => immersive.value ? 'focus' : phone.value ? 'phone' : 'desktop')
const rootClass = computed(() => {
  if (layout.value === 'focus') return 'ik-app--focus'
  if (layout.value === 'desktop') return ['ik-app--desktop', { 'ik-app--collapsed': collapsed.value, 'ik-app--surface': surface.value }]
  return ['ik-app--phone', { 'ik-app--surface': surface.value, 'ik-app--tabs-floating': tabsOn.value && props.phoneTabsStyle === 'floating' }]
})
const frameStyle = computed(() => {
  const width = props.contentMaxWidth
  if (width === undefined) return undefined
  return { '--ik-app-content-max-width': typeof width === 'number' ? `${width}px` : width }
})

// Under a modal route (a SettingsDialog), the page under it is the current one.
const modalRoute = useModalRoute()
const currentKey = computed(() => props.current
  ?? activeMenuKey((modalRoute.open.value ? modalRoute.page.value?.path : route?.path) ?? '/', props.nav, props.bottomNav))

// Keep the visible wordmark in the link name for voice control. A custom
// brand can give its own name with homeAriaLabel; don't invent a wordmark for it.
function homeLabel() {
  return props.homeAriaLabel ?? (slots.brand ? 'Go to home' : `${props.brandName}inator3000 — Go to home`)
}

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

// The phone's tab bar, when the application turns it on.
const tabsOn = computed(() => props.phoneTabs)
const tabBar = useTemplateRef<InstanceType<typeof AppTabBar>>('tabBar')
// Without an account there is no account button to open the sheet from:
// More stays whenever the sheet has something to hold (Settings, Sign out).
const sheetEntries = computed(() => props.bottomNav.some(entry => entry.type !== 'divider'))
const tabSplit = computed(() => splitPhoneTabs(props.nav, {
  action: !!props.phoneAction,
  more: props.phoneTabsMore === 'always' || (!props.account && sheetEntries.value) ? 'always' : 'auto',
}))
const accountFlag = computed(() => props.bottomNav.some(entry => entry.type !== 'divider' && navBadge(entry) !== ''))

// Global search: shown signed in, off the public pages and focus mode.
const searchOpen = ref(false)
const searchProxy = ref<HTMLInputElement | null>(null)
const searchButton = ref<HTMLButtonElement | null>(null)
const searching = computed(() => props.search.length > 0 && props.authenticated && !props.publicPage && !immersive.value)
let proxyFocusing = false
function openSearchFromTap() {
  proxyFocusing = true
  try {
    searchProxy.value?.focus({ preventScroll: true })
  } finally {
    proxyFocusing = false
  }
  searchOpen.value = true
}
// The proxy only carries the tap's focus into the dialog, so the dialog
// takes it for its opener. Focus given back to it (hidden, aria-hidden, an
// editable field that "/" ignores) goes on to the magnifier, quietly.
function onSearchProxyFocus() {
  if (!proxyFocusing && !searchOpen.value && searchButton.value) focusQuietly(searchButton.value)
}
function onSearchKey(event: KeyboardEvent) {
  if (!searching.value) return
  const own = openDialogs.length > 0 && openDialogs[openDialogs.length - 1]?.classList.contains('ik-gsearch')
  const kind = searchShortcut(event, openDialogs.length > 0 && !own)
  if (!kind || (kind === 'slash' && own)) return
  // Ctrl K over another dialog would open on top of it: the shortcut is the page's.
  if (kind === 'mod-k' && openDialogs.length > 0 && !own) return
  event.preventDefault()
  searchOpen.value = kind === 'mod-k' ? !searchOpen.value : true
}
if (typeof document !== 'undefined') {
  document.addEventListener('keydown', onSearchKey)
  onBeforeUnmount(() => document.removeEventListener('keydown', onSearchKey))
}
// Signed out: this browser forgets what was opened, in every workspace.
watch(() => props.authenticated, (now, before) => {
  if (before && !now) {
    searchOpen.value = false
    recentSearches(props.searchNamespace ?? props.brandName, () => null).clearAll()
  }
})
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

// On a phone, Sign out sits a thumb away from Settings in More: it asks
// first, in a sheet of its own, so a slip of the finger does not end the
// session.
async function actFromTabs(item: NavItem) {
  if (item.key === SIGN_OUT_KEY) {
    const sure = await confirmAction({
      title: props.signOutConfirmTitle,
      content: props.signOutConfirmText,
      confirmLabel: props.signOutConfirmLabel,
      tone: 'danger',
    })
    if (!sure) return
  }
  act(item)
}

function selectWorkspace(id: string | number) {
  drawerOpen.value = false
  emit('selectWorkspace', id)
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
// The workspace in use is the scope of the pages and Settings' screens: in
// another one they mount again and load its data, the page is not reloaded.
provideWorkspaceScope(() => props.activeWorkspace)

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
  if (providerUrl && !props.authenticated) globalThis.location.assign(providerUrl)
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

// The focus rings are the keyboard's, not a clicked element's (modality.ts).
installInputModality()
// Ctrl/⌘+Enter submits the form or dialog it is pressed in (submitShortcut.ts).
installSubmitShortcut()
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
  /* The sidebar folds and unfolds, quickly: the page beside it follows. */
  transition: grid-template-columns .18s ease;
}

.ik-app--desktop.ik-app--collapsed {
  grid-template-columns: var(--ik-app-sidebar-collapsed-width) minmax(0, 1fr);
}

.ik-app--phone {
  display: flex;
  flex-direction: column;
}

/* The sidebar. It is painted over the pane (its menus open over the page),
   so Chromium moved it onto a layer of its own whenever the page had a
   frosted chip with a colour filter (`backdrop-filter: blur() saturate()`),
   and on that layer its text lost its subpixel antialiasing: on an LCD
   desktop the nav, the account and the footer's names looked duller on
   such a page than on the others. A layer of its own from the start, on its
   opaque background, draws the text the same on every page. `opacity`, as
   `transform` would drop subpixel text and `filter` or `transform` would
   make the sidebar the containing block of the fixed menus inside it.
   Nothing inside the sidebar may draw past its background: then the whole
   layer, and so the whole sidebar's text, is greyscale on every page. */
.ik-app__sidebar {
  position: relative;
  z-index: 20;
  will-change: opacity;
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

/* In the sidebar and the drawer the block is the kit's 64px (the 20px above
   the mark, its 22px, the 22px under it), not the mark's line box on the
   text around the shell: that line box followed the app's font size and
   line height and rounded with the screen's scale, so Search and the nav
   under it started on a fraction (63.4px in two apps at 125%). The mark is
   a flex item, out of any line; collapsed, the block is the favicon's (72px
   at 32px). */
.ik-app__sidebar > .ik-app__home,
.ik-app__drawer-panel > .ik-app__home {
  display: flex;
  flex-direction: column;
  align-items: center;
  height: 64px;
  padding-bottom: 0;
}

.ik-app--collapsed .ik-app__sidebar > .ik-app__home {
  height: auto;
  padding-bottom: 20px;
}

.ik-app__home:focus-visible {
  outline: 2px solid var(--color-brand, var(--color-text-muted));
  outline-offset: -2px;
}

/* The shell's own buttons. On a desktop beside Search at the sidebar's top
   (under the magnifier when collapsed); at the phone bar's end. */
.ik-app__actions {
  display: flex;
  flex: none;
  align-items: center;
  justify-content: center;
  gap: 4px;
}

.ik-app__actions--bar {
  /* The glyph's inset in a 36px bar button, as the burger's. */
  --ik-app-bar-bleed: 7px;
  margin-left: auto;
}

/* The bar's last: its glyph ends where the page's cards do, its hit area
   running on into the bar's padding (as a last burger's). */
.ik-app__bar > .ik-app__actions--bar:last-child {
  margin-inline-end: calc(-1 * var(--ik-app-bar-bleed));
}

.ik-app__favicon {
  display: block;
  margin: 0 auto;
  object-fit: contain;
}

.ik-app__search {
  appearance: none;
  display: flex;
  flex: none;
  align-items: center;
  gap: 8px;
  height: 34px;
  margin: -6px 12px 10px;
  padding: 0 8px 0 10px;
  border: 1px solid var(--color-border);
  border-radius: 8px;
  background: var(--color-surface-0, transparent);
  color: var(--color-text-muted);
  font: inherit;
  font-size: 13.5px;
  cursor: pointer;
}
.ik-app__search:hover { border-color: var(--color-border-strong, var(--color-border)); color: var(--color-text); }
.ik-app__search:active { background: var(--color-surface-2, var(--color-surface-raised)); }
.ik-app__search:focus-visible { outline: 2px solid var(--color-brand, var(--color-text-muted)); outline-offset: 1px; }
.ik-app__search > svg { flex: none; width: 16px; height: 16px; }
.ik-app__search-label { flex: 1; text-align: left; }
.ik-app__search kbd {
  display: inline-grid;
  place-items: center;
  min-width: 18px;
  height: 18px;
  border: 1px solid var(--color-border);
  border-bottom-width: 2px;
  border-radius: 4px;
  font: 11px/1 var(--ik-font-mono, ui-monospace, monospace);
}
.ik-app--collapsed .ik-app__search { justify-content: center; width: 40px; margin: -6px auto 10px; padding: 0; }

/* Search and the shell's buttons in one row at the top; stacked, the bell
   under the magnifier, when collapsed. */
.ik-app__search-row { display: contents; }
.ik-app__search-row--actions { display: flex; flex: none; align-items: center; gap: 6px; margin: -6px 12px 10px; }
.ik-app__search-row--actions > .ik-app__search { flex: 1 1 auto; min-width: 0; margin: 0; }
.ik-app__search-row--actions > .ik-app__actions { margin-left: auto; }
.ik-app--collapsed .ik-app__search-row--actions { flex-direction: column; margin: -6px auto 10px; }
.ik-app--collapsed .ik-app__search-row--actions > .ik-app__search { flex: none; margin: 0; }
.ik-app--collapsed .ik-app__search-row--actions > .ik-app__actions { margin: 0; }

.ik-app__search-proxy {
  position: fixed;
  top: 0;
  left: 0;
  width: 1px;
  height: 1px;
  padding: 0;
  border: 0;
  opacity: 0;
  font-size: 16px;
  pointer-events: none;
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

/* The credits 20px in, the collapse button 6px from the edge (its glyph
   12px), 4px between them: the kit's credits hold one line beside it. */
.ik-app__footer {
  display: flex;
  flex: none;
  align-items: center;
  gap: 4px;
  padding: 4px 6px 12px 20px;
  color: var(--ik-app-footer-color);
}

/* The instance's notice: a short line of small, muted type above the
   account, as far in as the nav's entries. */
.ik-app__notice:empty {
  display: none;
}

.ik-app__notice {
  flex: none;
  padding: 6px 12px 2px 20px;
  /* Meant to be read: the muted text (at least 4.5:1 on the chrome), not the
     version line's quieter grey. */
  color: var(--color-text-muted);
  font-size: 12px;
  line-height: 16px;
}

.ik-app__credits {
  flex: 1 1 auto;
  min-width: 0;
}

.ik-app__credits > .ik-brand-footer {
  white-space: nowrap;
}

.ik-app__footer .ik-brand-footer {
  color: inherit;
  text-align: left;
}

.ik-app__footer .ik-brand-footer__version {
  font-family: var(--ik-font-mono, 'JetBrains Mono', ui-monospace, Menlo, monospace);
}

/* The collapse button: a 28px square at the credits' right end, centred on
   them, the « 16px in the credits' colour (the version line's), as quiet as
   they are, collapsed too; under the pointer it lights as a quiet control.
   A deliberate choice (1.51.3), knowing the cost: #555 on the chrome is 2.55:1,
   under WCAG's 3:1 for a control's only glyph (#636363 would be the
   quietest grey at 3:1); hovered it is well over, and focused the ring
   identifies it. */
.ik-app__collapse {
  appearance: none;
  display: inline-flex;
  flex: none;
  align-items: center;
  justify-content: center;
  width: 28px;
  height: 28px;
  margin: 0;
  padding: 0;
  border: 0;
  border-radius: 6px;
  background: transparent;
  color: var(--ik-app-footer-color);
  cursor: pointer;
  outline: none;
  transition: background-color .15s ease, color .15s ease;
  -webkit-tap-highlight-color: transparent;
}

.ik-app__collapse > svg {
  width: 16px;
  height: 16px;
}

.ik-app__collapse:hover {
  background: rgba(255, 255, 255, .06);
  color: var(--color-text-strong);
}

.ik-app__collapse:focus-visible {
  outline: 2px solid var(--color-brand, var(--color-text-muted));
  outline-offset: -2px;
}

/* Collapsed: the » alone, centred under the account, no credits. */
.ik-app--collapsed .ik-app__footer {
  justify-content: center;
  padding: 4px 0 12px;
}

.ik-app--collapsed .ik-app__collapse > svg {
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

/* The phone. Its pane is `--ik-app-phone-inset` in, the PageShell's gutter
   inside that: the bar's content keeps the same edges. */
.ik-app--phone {
  --ik-app-phone-inset: 16px;
}

.ik-app__bar {
  display: flex;
  flex: none;
  align-items: center;
  gap: 12px;
  padding: 10px calc(var(--ik-app-phone-inset, 16px) + var(--ik-page-gutter, 12px));
  border-bottom: 1px solid var(--color-border);
  background: var(--ik-app-chrome);
}

/* The bar's buttons look: styles/bar-button.css (the bell beside them too). */

/* A button at the bar's end: its glyph on the page's edge, the rest of its
   36px hit area out in the padding (7px round the 22px icon, 4px round the
   28px avatar). */
.ik-app__bar > .ik-app__burger {
  --ik-app-bar-bleed: 7px;
}

.ik-app__bar > .ik-app__account-button {
  --ik-app-bar-bleed: 4px;
}

.ik-app__bar > .ik-app__burger:first-child {
  margin-inline-start: calc(-1 * var(--ik-app-bar-bleed));
}

.ik-app__bar > .ik-app__burger:last-child {
  margin-inline-end: calc(-1 * var(--ik-app-bar-bleed));
}

/* Pressed 6px above and below its line, which is 22px in some apps; the bar
   is no taller for it. */
.ik-app__home--bar {
  flex: 1 1 auto;
  margin-block: -6px;
  padding: 6px 0;
  text-align: left;
}

.ik-app--phone .ik-app__scroll {
  flex: 1 1 auto;
  padding: var(--ik-app-phone-inset);
}

.ik-app--phone.ik-app--surface .ik-app__scroll {
  padding: 0;
}

/* The floating tab bar stands over the pane: the pane runs on to the frame's
   foot, and its last row clears the bar (`--ik-app-tabs-height` is how far
   the bar reaches up from the foot). A surface page's canvas runs under it. */
.ik-app--tabs-floating {
  position: relative;
}

.ik-app--tabs-floating:not(.ik-app--surface) .ik-app__scroll {
  padding-bottom: calc(16px + var(--ik-app-tabs-height, 0px));
}

/* A page whose table is fitted to the pane (DataTable's `stickyHeader`)
   keeps one card gap under it itself (PageShell): the pane adds none below,
   only the floating tab bar's height. */
.ik-app .ik-app__scroll:has(.ik-data-table--fitted) {
  padding-bottom: 0;
}

.ik-app--tabs-floating:not(.ik-app--surface) .ik-app__scroll:has(.ik-data-table--fitted) {
  padding-bottom: var(--ik-app-tabs-height, 0px);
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

.ik-app__footer--drawer {
  padding-right: 12px;
  padding-bottom: max(12px, env(safe-area-inset-bottom, 0px));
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

/* The frame (and the pull to refresh around it) draws no box of its own in
   focus mode: the page is the pane's own flex item. */
.ik-app__focus .ik-app__frame {
  display: contents;
}

.ik-app__focus .ik-app__frame > * {
  flex: 1 1 auto;
  min-width: 0;
  min-height: 0;
}

/* The public branch and the notice of an unconfirmed sign-out over it. The
   branch is the pane its page scrolls in, as the frame's `ik-app__scroll` is:
   the kit's body neither scrolls nor grows past the window (base.css), so a
   shared page or a sign-in form taller than the window scrolls here, by a
   finger and by the wheel, and never sideways. */
.ik-app-public {
  box-sizing: border-box;
  height: var(--ik-app-height, 100dvh);
  overflow-x: hidden;
  overflow-y: auto;
  overscroll-behavior-y: contain;
}

.ik-app-public__notice {
  position: fixed;
  top: max(12px, env(safe-area-inset-top, 0px));
  left: 50%;
  z-index: 3000;
  width: min(560px, calc(100vw - 24px));
  transform: translateX(-50%);
}

@media (prefers-reduced-motion: reduce) {
  .ik-app--desktop,
  .ik-app__collapse,
  .ik-app__drawer::backdrop,
  .ik-app__drawer-panel {
    transition: none;
  }
}
</style>
