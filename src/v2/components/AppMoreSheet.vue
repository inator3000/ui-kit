<template>
  <!-- A profile row that opens the workspaces, one grouped list, Sign out apart. -->
  <div class="ik-more">
    <!-- The instance's notice (AppScaffold `notice`), above the account. -->
    <div v-if="$slots.notice" class="ik-more__notice"><slot name="notice" /></div>
    <div class="ik-more__card">
      <button
        v-if="account"
        type="button"
        class="ik-more__profile"
        :aria-expanded="profileOpen"
        :aria-controls="foldId"
        @click="profileOpen = !profileOpen"
      >
        <span class="ik-app-account__avatar ik-more__avatar" aria-hidden="true">{{ initialOf(account.name) }}</span>
        <span class="ik-more__who">
          <span class="ik-more__name">{{ account.name }}</span>
          <span v-if="activeName" class="ik-more__sub">{{ activeName }}</span>
        </span>
        <span class="ik-more__toggle" :class="{ 'ik-more__toggle--open': profileOpen }" aria-hidden="true"><component :is="icons.expand" /></span>
      </button>
      <div :id="foldId" class="ik-more__fold" :class="{ 'ik-more__fold--open': profileOpen }" :inert="profileOpen ? undefined : true">
        <div class="ik-more__fold-inner">
          <div v-if="listsWorkspaces" ref="wsList" class="ik-more__group" :class="{ 'ik-more__long': workspaces.length > 3 }" role="radiogroup" :aria-label="workspacesLabel">
            <button
              v-for="one in workspaces"
              :key="one.id"
              type="button"
              role="radio"
              class="ik-more__row ik-more__row--ws"
              :aria-checked="isActive(one)"
              @click="pick(one)"
            >
              <span class="ik-app-account__badge ik-more__badge" aria-hidden="true">{{ initialOf(one.name) }}<WorkspaceAvatar v-if="one.avatar" class="ik-app-account__picture" :name="initialOf(one.name)" tone="brand" :url="one.avatar" :size="MORE_BADGE" /></span>
              <span class="ik-more__label">{{ one.name }}</span>
              <span v-if="isActive(one)" class="ik-more__check"><component :is="icons.done" /></span>
            </button>
          </div>
          <button
            v-for="item in workspaceNav"
            :key="item.key"
            type="button"
            class="ik-more__row ik-more__row--manage"
            :class="{ 'ik-more__row--current': item.key === current }"
            :aria-current="item.key === current ? 'page' : undefined"
            @click="go(item)"
          >
            <span v-if="item.icon" class="ik-more__icon"><component :is="item.icon" /></span>
            <span class="ik-more__label">{{ item.label }}</span>
            <span class="ik-more__chev"><component :is="icons.forward" /></span>
          </button>
        </div>
      </div>
    </div>
    <div v-if="pages.length" ref="pageList" class="ik-more__card ik-more__card--pages" :class="{ 'ik-more__long': pageRows > 3 }">
      <template v-for="(item, index) in pages" :key="item.key">
        <!-- A group: a row that folds its pages out under it, as the profile does the workspaces. -->
        <template v-if="item.children">
          <button
            type="button"
            class="ik-more__row ik-more__row--group"
            :class="{ 'ik-more__row--holds-current': holdsCurrent(item) }"
            :aria-expanded="isOpen(item)"
            :aria-controls="`${foldId}-${index}`"
            @click="emit('toggle', item)"
          >
            <span v-if="item.icon" class="ik-more__icon"><component :is="item.icon" /></span>
            <span class="ik-more__label">{{ item.label }}</span>
            <span class="ik-more__toggle" :class="{ 'ik-more__toggle--open': isOpen(item) }" aria-hidden="true"><component :is="icons.expand" /></span>
          </button>
          <div :id="`${foldId}-${index}`" class="ik-more__fold" :class="{ 'ik-more__fold--open': isOpen(item) }" :inert="isOpen(item) ? undefined : true">
            <div class="ik-more__fold-inner">
              <button
                v-for="child in leaves(item.children)"
                :key="child.key"
                type="button"
                class="ik-more__row ik-more__row--child"
                :class="{ 'ik-more__row--current': child.key === current }"
                :aria-current="child.key === current ? 'page' : undefined"
                @click="go(child)"
              >
                <span class="ik-more__icon"><component :is="child.icon" v-if="child.icon" /></span>
                <span class="ik-more__label">{{ child.label }}</span>
                <span class="ik-more__chev"><component :is="icons.forward" /></span>
              </button>
            </div>
          </div>
        </template>
        <button
          v-else
          type="button"
          class="ik-more__row"
          :class="{ 'ik-more__row--current': item.key === current }"
          :aria-current="item.key === current ? 'page' : undefined"
          @click="go(item)"
        >
          <span v-if="item.icon" class="ik-more__icon"><component :is="item.icon" /></span>
          <span class="ik-more__label">{{ item.label }}</span>
          <span class="ik-more__chev"><component :is="icons.forward" /></span>
        </button>
      </template>
    </div>
    <!-- Settings with Sign out, under any number of pages: always in view. -->
    <div v-if="plain.length || signOut" class="ik-more__card">
      <button
        v-for="item in plain"
        :key="item.key"
        type="button"
        class="ik-more__row"
        :class="{ 'ik-more__row--current': item.key === current }"
        :aria-current="item.key === current ? 'page' : undefined"
        @click="go(item)"
      >
        <span v-if="item.icon" class="ik-more__icon"><component :is="item.icon" /></span>
        <span class="ik-more__label">{{ item.label }}</span>
        <span class="ik-more__chev"><component :is="icons.forward" /></span>
      </button>
      <button v-if="signOut" type="button" class="ik-more__row ik-more__row--danger" @click="go(signOut)">
        <span v-if="signOut.icon" class="ik-more__icon"><component :is="signOut.icon" /></span>
        <span class="ik-more__label">{{ signOut.label }}</span>
      </button>
    </div>
  </div>
</template>

<script setup lang="ts">
// The phone's More sheet (AppTabBar), as Telegram's settings: the user on
// top, a row that folds the workspaces and `workspaceNav` out under it; the
// pages that got no tab in a card of their own, scrolling inside it when
// there are many; `bottomNav` (Settings, Sign out) last, always in view.
// A group among the pages folds its own out the same way, one step in
// (deeper groups' pages listed flat in it); open and closed through
// `expanded` and `toggle`, the scaffold's, and opened as the sheet opens
// when it holds the page you are on.
import { computed, nextTick, onMounted, ref, useId, watch } from 'vue'
import { icons } from '../icons/icons'
import { initialOf, type AppAccount, type AppWorkspace } from '../shell/account'
import WorkspaceAvatar from '../avatars/WorkspaceAvatar.vue'
import type { NavEntry, NavItem } from '../shell/nav'

// A workspace's picture fills its badge: the same 24 px as `--ik-more-badge`
// below (change both together).
const MORE_BADGE = 24

const props = defineProps<{
  overflow: readonly NavEntry[]
  workspaceNav: readonly NavEntry[]
  bottomNav: readonly NavEntry[]
  account?: AppAccount
  workspaces: readonly AppWorkspace[]
  activeWorkspace?: string | number
  workspacesLabel: string
  current?: string
  /** The keys of the open groups. */
  expanded: readonly string[]
  /** The sheet is open. */
  open: boolean
}>()

const emit = defineEmits<{
  choose: [kind: 'navigate' | 'action', item: NavItem]
  pick: [id: string | number]
  toggle: [item: NavItem]
}>()

const foldId = useId()
const profileOpen = ref(false)
const wsList = ref<HTMLElement>()
const pageList = ref<HTMLElement>()

// The current page is brought into the pages' scrolled view, as the current
// workspace is into its list.
function showCurrentPage() {
  nextTick(() => pageList.value?.querySelector<HTMLElement>('[aria-current="page"]')
    ?.scrollIntoView({ block: 'nearest' }))
}
watch(() => props.current, showCurrentPage)
onMounted(showCurrentPage)

// Opening the list brings the current workspace into its scrolled view.
watch(profileOpen, open => {
  if (!open) return
  nextTick(() => wsList.value?.querySelector<HTMLElement>('[aria-checked="true"]')
    ?.scrollIntoView({ block: 'nearest' }))
})

function items(entries: readonly NavEntry[]): NavItem[] {
  return entries.filter((entry): entry is NavItem => entry.type !== 'divider')
}

// A group's pages, a deeper group's in its place.
function leaves(entries: readonly NavEntry[]): NavItem[] {
  return items(entries).flatMap(item => item.children ? leaves(item.children) : [item])
}

function holdsCurrent(group: NavItem) {
  return !!props.current && leaves(group.children ?? []).some(item => item.key === props.current)
}

function isOpen(group: NavItem) {
  return props.expanded.includes(group.key)
}


const SIGN_OUT_KEY = '__logout'
const pages = computed(() => items(props.overflow))
// A group's pages count, open or not, so opening one does not change the lists' heights.
const pageRows = computed(() => pages.value
  .reduce((rows, item) => rows + 1 + (item.children ? leaves(item.children).length : 0), 0))

// The group of the page you are on is open as the sheet opens: before the
// dialog shows, so it is drawn open rather than folding out.
watch(() => props.open, open => {
  if (!open) return
  for (const group of pages.value) {
    if (group.children && !isOpen(group) && holdsCurrent(group)) emit('toggle', group)
  }
}, { flush: 'sync' })
const workspaceNav = computed(() => items(props.workspaceNav))
// The workspaces are listed when there is a choice, or, as in the desktop
// menu, when Manage workspaces is there too: one, then, marked as in use.
const listsWorkspaces = computed(() => props.workspaces.length > 1
  || (props.workspaces.length > 0 && workspaceNav.value.length > 0))
const plain = computed(() => items(props.bottomNav).filter(item => item.key !== SIGN_OUT_KEY))
const signOut = computed(() => items(props.bottomNav).find(item => item.key === SIGN_OUT_KEY))
const activeName = computed(() => props.workspaces
  .find(one => String(one.id) === String(props.activeWorkspace))?.name)

function isActive(one: AppWorkspace) {
  return String(one.id) === String(props.activeWorkspace)
}

// The one in use is no choice: nothing to report, as in the desktop menu.
function pick(one: AppWorkspace) {
  if (!isActive(one)) emit('pick', one.id)
}

function go(item: NavItem) {
  emit('choose', item.key.startsWith('/') ? 'navigate' : 'action', item)
}
</script>

<style>
.ik-more__notice:empty {
  display: none;
}

.ik-more__notice {
  /* At most three short lines: its height is counted in the reserve below,
     so Settings and Sign out stay in view under it. */
  /* No padding at its foot: the clip falls on a line's edge, not through
     the fourth line (the card gap under it is the space). */
  max-height: var(--ik-more-notice-max);
  overflow: hidden;
  padding: 0 16px;
  color: var(--color-text-muted);
  font-size: 12px;
  line-height: 16px;
}

.ik-more:has(> .ik-more__notice:not(:empty)) {
  --ik-more-notice: calc(var(--ik-more-notice-max) + var(--ik-more-card-gap));
  /* The notice's room comes off the workspaces beside a long list of pages:
     a row fewer, the half row still saying they scroll. */
  --ik-more-ws-rows: 2.5;
}

.ik-more {
  /* The sheet's measures, which the long lists' heights are worked out from. */
  --ik-more-row: 44px;
  --ik-more-profile-row: 56px;
  --ik-more-card-gap: 10px;
  --ik-more-padding: 2px;
  /* The notice (AppScaffold #notice): none, or its most and the gap under it. */
  --ik-more-notice-max: 48px; /* three 16px lines */
  --ik-more-notice: 0px;
  /* A row's inset and its lead: a page's icon, a workspace's badge. */
  --ik-more-row-inset: 14px;
  --ik-more-row-gap: 12px;
  --ik-more-icon: 20px;
  /* MORE_BADGE in the script: a workspace's picture is drawn at this size. */
  --ik-more-badge: 24px;
  /* The workspaces' rows beside a long list of pages. */
  --ik-more-ws-rows: 3.5;
  /* Concentric corners: a card's radius, and its pills' (the press wash, the
     current page, the keyboard ring) that much in on that much less. The
     floating panel works the card's out from its own (AppTabBar). */
  --ik-more-card-radius: 16px;
  --ik-more-pill-inset: 3px;
  --ik-more-pill-radius: calc(var(--ik-more-card-radius) - var(--ik-more-pill-inset));
  /* Its colours: a card (a form's ToggleField box's, solid), the line
     between rows, the wash under a finger, and the current page's pill (the
     tab bar's: the brand over the wash). */
  --ik-more-card-fill: var(--color-surface-raised-card, #242427);
  --ik-more-hairline: rgba(255, 255, 255, .07);
  --ik-more-press: rgba(255, 255, 255, .07);
  --ik-more-current: color-mix(in srgb, var(--color-brand, #888) 20%, var(--ik-more-press));
  display: flex;
  flex-direction: column;
  gap: var(--ik-more-card-gap);
  padding: var(--ik-more-padding);
  color: var(--color-text);
  font-size: 15px;
}

/* In the floating panel: its radius less the edge, its padding and the list's. */
html[data-ik-tabs-floating] .ik-more {
  --ik-more-card-radius: calc(var(--ik-app-sheet-radius, 24px) - var(--ik-app-sheet-border, 1px) - var(--ik-app-sheet-pad-x, 6px) - var(--ik-more-padding));
}

.ik-more button {
  appearance: none;
  margin: 0;
  border: 0;
  background: transparent;
  color: inherit;
  font: inherit;
  text-align: left;
  cursor: pointer;
  -webkit-tap-highlight-color: transparent;
}

/* The keyboard ring sits inside the row with the card's rounding, so the
   card's clipped corners never cut it. */
.ik-more button { position: relative; }
.ik-more button:focus-visible { outline: none; }

.ik-more button:focus-visible::after {
  position: absolute;
  inset: var(--ik-more-pill-inset);
  border: 2px solid var(--color-brand, var(--color-text-muted));
  border-radius: var(--ik-more-pill-radius);
  content: '';
  pointer-events: none;
}

/* The page you are on, in the tab bar's colours: the same brand tint as its
   sliding pill, the label and icon in the brand. */
.ik-more .ik-more__row--current {
  color: var(--color-brand, var(--color-text-strong));
  font-weight: 600;
}

/* Both the current page's tint and the press wash are an inset pill with the
   focus ring's shape, not the row's square edge-to-edge band. */
.ik-more__row::before {
  position: absolute;
  inset: var(--ik-more-pill-inset);
  z-index: -1;
  border-radius: var(--ik-more-pill-radius);
  background: transparent;
  content: '';
  pointer-events: none;
  transition: background-color .15s ease;
}

.ik-more__row { isolation: isolate; }
.ik-more__row:active::before { background: var(--ik-more-press); transition-duration: 0s; }

.ik-more__row--current::before,
.ik-more__row--current:active::before {
  background: var(--ik-more-current);
}

.ik-more__row--current .ik-more__icon,
.ik-more__row--current .ik-more__chev { color: inherit; }
.ik-more__row--current .ik-more__chev { opacity: .7; }

.ik-more__card {
  display: flex;
  flex-direction: column;
  overflow: hidden;
  border-radius: var(--ik-more-card-radius);
  background: var(--ik-more-card-fill);
}

.ik-more__row {
  display: flex;
  align-items: center;
  gap: var(--ik-more-row-gap);
  min-height: var(--ik-more-row);
  padding: 0 var(--ik-more-row-inset);
}

/* A hairline between the rows of a card, from the label on, as iOS's. */
.ik-more__card > * + .ik-more__row,
.ik-more__group > .ik-more__row + .ik-more__row {
  box-shadow: inset 0 1px 0 var(--ik-more-hairline);
}

/* No hairline against the current row's pill: it would run into its ends. */
.ik-more .ik-more__card > .ik-more__row--current,
.ik-more .ik-more__card > .ik-more__row--current + .ik-more__row,
.ik-more .ik-more__fold-inner > .ik-more__row--current,
.ik-more .ik-more__fold-inner > .ik-more__row--current + .ik-more__row {
  box-shadow: none;
}

.ik-more__icon {
  display: grid;
  flex: none;
  place-items: center;
  width: var(--ik-more-icon);
  height: var(--ik-more-icon);
  color: var(--color-text-muted);
}

.ik-more__icon > svg { width: 19px; height: 19px; }

.ik-more__label {
  flex: 1 1 auto;
  min-width: 0;
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
}

.ik-more__chev {
  display: grid;
  flex: none;
  place-items: center;
  width: 16px;
  height: 16px;
  opacity: .45;
}

.ik-more__chev > svg { width: 16px; height: 16px; }

.ik-more__check {
  display: grid;
  flex: none;
  place-items: center;
  width: 18px;
  height: 18px;
  color: var(--color-brand, var(--color-text-strong));
}

.ik-more__check > svg { width: 17px; height: 17px; stroke-width: 2.4; }

.ik-more__badge {
  width: var(--ik-more-badge);
  height: var(--ik-more-badge);
  font-size: 11px;
}

.ik-more__row--ws[aria-checked='true'] .ik-more__label {
  color: var(--color-text-strong);
  font-weight: 600;
}

.ik-more .ik-more__row--danger {
  color: var(--color-danger, #ff5c5c);
}

.ik-more__row--danger .ik-more__icon { color: inherit; }

.ik-more__who {
  display: flex;
  flex: 1 1 auto;
  flex-direction: column;
  min-width: 0;
}

.ik-more__name {
  overflow: hidden;
  color: var(--color-text-strong);
  font-weight: 600;
  text-overflow: ellipsis;
  white-space: nowrap;
}

.ik-more__sub {
  overflow: hidden;
  color: var(--color-text-muted);
  font-size: 13px;
  text-overflow: ellipsis;
  white-space: nowrap;
}

.ik-more__avatar { width: 36px; height: 36px; font-size: 15px; }

.ik-more__profile {
  display: flex;
  align-items: center;
  gap: 12px;
  min-height: var(--ik-more-profile-row);
  padding: 0 14px 0 10px;
}

/* One column for every row's label: the badge, wider than an icon, starts
   that much further out (under the avatar's edge) and ends where the icons do. */
.ik-more .ik-more__row--ws { padding-left: calc(var(--ik-more-row-inset) - (var(--ik-more-badge) - var(--ik-more-icon))); }

/* A group's pages one step in: their icons under the group's label, their
   labels in one column whether they have an icon or not. */
.ik-more .ik-more__row--child { padding-left: calc(var(--ik-more-row-inset) + var(--ik-more-icon) + var(--ik-more-row-gap)); }

/* A closed group says it holds the page you are on, as the sidebar's does. */
.ik-more__row--holds-current .ik-more__icon { color: var(--color-brand, var(--color-text-strong)); }

/* Both lists long: their heights are fixed when the sheet opens, from the
   screen's height, never resized after (no jump). The workspaces keep three
   and a half rows; the pages get what is left, rounded down to n + ½ rows
   (2.5 to 5.5) so the cut row says there is more. What is left: the
   panel's height (`--ik-app-sheet-max-height`) less its frame (AppTabBar's
   `--ik-app-sheet-*`), the sheet's padding, the profile row, Manage
   workspaces, Settings and Sign out, the gaps between the three cards and
   the workspaces' rows; less half a row and a pixel spare, so the pages'
   n + ½ rows always fit. */
.ik-more:has(.ik-more__card--pages.ik-more__long) .ik-more__group.ik-more__long {
  max-height: calc(var(--ik-more-row) * var(--ik-more-ws-rows));
}
.ik-more:has(.ik-more__fold--open .ik-more__group.ik-more__long) .ik-more__card--pages.ik-more__long {
  max-height: calc(var(--ik-more-row) * 2.5);
}
@supports (height: round(down, 100px, 44px)) {
  .ik-more:has(.ik-more__fold--open .ik-more__group.ik-more__long) .ik-more__card--pages.ik-more__long {
    --ik-more-frame: calc(var(--ik-app-sheet-pad-top, 0px) + var(--ik-app-sheet-pad-bottom, 0px)
      + 2 * var(--ik-app-sheet-border, 0px) + var(--ik-app-sheet-grip, 0px));
    --ik-more-reserve: calc(var(--ik-more-frame) + 2 * var(--ik-more-padding) + var(--ik-more-profile-row)
      + 3 * var(--ik-more-row) + 2 * var(--ik-more-card-gap) + var(--ik-more-ws-rows) * var(--ik-more-row)
      + var(--ik-more-notice));
    max-height: clamp(
      calc(var(--ik-more-row) * 2.5),
      calc(round(down, var(--ik-app-sheet-max-height, 85dvh) - var(--ik-more-reserve) - var(--ik-more-row) / 2 - 1px, var(--ik-more-row)) + var(--ik-more-row) / 2),
      calc(var(--ik-more-row) * 5.5)
    );
  }
}

/* No scrollbar in the lists: a straight bar runs past the card's rounded
   corner, and the half row already says the list scrolls. */
.ik-more__fold-inner .ik-more__group::-webkit-scrollbar,
.ik-more__card--pages::-webkit-scrollbar { display: none; }

/* Many pages in More scroll inside their card, as the workspaces do, so
   Sign out stays in view. Five and a half rows: the cut row says there is
   more. */
.ik-more__card--pages {
  flex: none;
  /* The pages give way to the workspaces, and take their room back, at the
     fold's own pace and curve: the sheet only grows opening, only shrinks
     closing. */
  transition: max-height .28s cubic-bezier(.2, .8, .2, 1);
  max-height: calc(var(--ik-more-row) * 5.5);
  overflow-y: auto;
  overscroll-behavior: contain;
  scrollbar-width: none;
}

/* A round chevron that turns: "this opens", not "this goes somewhere". */
.ik-more__toggle {
  display: grid;
  flex: none;
  place-items: center;
  width: 20px;
  height: 20px;
  color: var(--color-text-muted);
  transition: transform .26s cubic-bezier(.2, .8, .2, 1);
}

.ik-more__toggle > svg { width: 18px; height: 18px; }
.ik-more__toggle--open { transform: rotate(180deg); }

/* The workspaces fold out under the profile: rows grow from 0, then fade in. */
.ik-more__fold {
  display: grid;
  grid-template-rows: 0fr;
  transition: grid-template-rows .28s cubic-bezier(.2, .8, .2, 1);
}

.ik-more__fold--open {
  grid-template-rows: 1fr;
  box-shadow: inset 0 1px 0 var(--ik-more-hairline);
}

.ik-more__fold-inner {
  display: flex;
  flex-direction: column;
  min-height: 0;
  overflow: hidden;
  opacity: 0;
  transform: translateY(-6px);
  transition: opacity .18s ease, transform .28s cubic-bezier(.2, .8, .2, 1);
}

.ik-more__fold--open .ik-more__fold-inner {
  opacity: 1;
  transform: none;
  transition-delay: .06s;
}

/* A long workspace list scrolls on its own, so the pages, Settings and
   Sign out below always stay in view. Five and a half rows: the cut row
   says there is more. */
.ik-more__fold-inner .ik-more__group {
  display: flex;
  flex-direction: column;
  max-height: calc(var(--ik-more-row) * 5.5);
  overflow-y: auto;
  overscroll-behavior: contain;
  scrollbar-width: none;
}

.ik-more__fold-inner > .ik-more__row--child + .ik-more__row--child,
.ik-more__fold-inner > .ik-more__row--manage {
  box-shadow: inset 0 1px 0 var(--ik-more-hairline);
}

@media (prefers-reduced-motion: reduce) {
  .ik-more__fold,
  .ik-more__fold-inner,
  .ik-more__card--pages,
  .ik-more__toggle { transition: none; }
}
</style>
