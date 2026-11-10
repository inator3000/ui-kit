<template>
  <ul class="ik-app-nav" :class="{ 'ik-app-nav--collapsed': collapsed }" :style="{ '--ik-app-nav-depth': depth }">
    <template v-for="entry in entries" :key="entry.key">
      <li v-if="entry.type === 'divider'" class="ik-app-nav__divider" role="separator" />
      <li v-else class="ik-app-nav__entry">
        <a
          v-if="isLink(entry)"
          class="ik-app-nav__row"
          :class="{ 'ik-app-nav__row--current': entry.key === current }"
          :href="hrefOf(entry.key)"
          :aria-current="entry.key === current ? 'page' : undefined"
          :title="collapsed ? entry.label : undefined"
          @click="onLink(entry, $event)"
        >
          <span v-if="entry.icon" class="ik-app-nav__icon">
            <component :is="entry.icon" />
            <span v-if="collapsed && badgeOf(entry)" class="ik-app-nav__dot" />
          </span>
          <span class="ik-app-nav__label">{{ entry.label }}</span>
          <span v-if="badgeOf(entry)" class="ik-app-nav__badge">{{ badgeOf(entry) }}</span>
        </a>
        <button
          v-else
          type="button"
          class="ik-app-nav__row"
          :class="{ 'ik-app-nav__row--holds-current': entry.children && holdsCurrent(entry) }"
          :aria-expanded="entry.children ? isOpen(entry) : undefined"
          :title="collapsed ? entry.label : undefined"
          @click="onButton(entry)"
        >
          <span v-if="entry.icon" class="ik-app-nav__icon">
            <component :is="entry.icon" />
            <span v-if="collapsed && badgeOf(entry)" class="ik-app-nav__dot" />
          </span>
          <span class="ik-app-nav__label">{{ entry.label }}</span>
          <span v-if="badgeOf(entry)" class="ik-app-nav__badge">{{ badgeOf(entry) }}</span>
          <span v-if="entry.children" class="ik-app-nav__chevron" :class="{ 'ik-app-nav__chevron--open': isOpen(entry) }">
            <ChevronDownOutline />
          </span>
        </button>
        <AppNav
          v-if="entry.children && isOpen(entry) && !collapsed"
          :entries="entry.children"
          :current="current"
          :expanded="expanded"
          :collapsed="false"
          :depth="depth + 1"
          @navigate="(item, event) => emit('navigate', item, event)"
          @action="item => emit('action', item)"
          @toggle="item => emit('toggle', item)"
        />
      </li>
    </template>
  </ul>
</template>

<script setup lang="ts">
// The entries of the scaffold's nav, in the sidebar and in the phone's
// drawer alike: a `<ul>` of rows 42px tall and 6px apart, the icon (22px,
// the glyph 20px) 32px in and the label 8px after it, 14px on a 24.5px line,
// a badge at the row's end 18px in, in the monospace and the brand colour.
// A route key is a link (`<a href>`): a plain click is the router's (`navigate`),
// a Ctrl, Cmd, Shift or middle click the browser's, which opens the page
// elsewhere; the current page's link is `aria-current="page"`, on a pill of
// the brand's tint 8px in from the row's ends, its text and icon in the brand
// colour. Any other key is a button: an action (`action`) or a group's header
// (`toggle`; `aria-expanded`, a chevron that turns), whose entries are a list
// of their own under it, 32px further in. Collapsed (the sidebar at 64px),
// the rows are their icons, centred, named by the label (out of sight) and
// titled with it; a badge is a dot on the icon, and a group's entries are
// not shown (its header opens the sidebar first: the scaffold's doing).
import { toValue } from 'vue'
import { useRouter } from 'vue-router'
import type { NavEntry, NavItem } from '../shell/nav'
import { ChevronDownOutline } from '../shell/navGlyphs'

const props = withDefaults(defineProps<{
  entries: readonly NavEntry[]
  current?: string
  /** The keys of the open groups. */
  expanded: readonly string[]
  collapsed?: boolean
  depth?: number
}>(), {
  current: undefined,
  collapsed: false,
  depth: 0,
})

const emit = defineEmits<{
  navigate: [item: NavItem, event: MouseEvent]
  action: [item: NavItem]
  toggle: [item: NavItem]
}>()

// Optional: a nav outside an application's router still renders.
const router = useRouter() as ReturnType<typeof useRouter> | undefined

function isLink(entry: NavItem) {
  return entry.key.startsWith('/') && !entry.children
}

function hrefOf(key: string) {
  try {
    return router ? router.resolve(key).href : key
  } catch {
    return key
  }
}

function badgeOf(entry: NavItem) {
  if (entry.badge === undefined) return ''
  const value = toValue(entry.badge)
  return typeof value === 'string' ? value.trim() : ''
}

function isOpen(entry: NavItem) {
  return props.expanded.includes(entry.key)
}

function holdsCurrent(entry: NavItem): boolean {
  return (entry.children ?? []).some(child => child.type !== 'divider'
    && (child.key === props.current || holdsCurrent(child)))
}

function isPlainClick(event: MouseEvent) {
  // Alt counts as plain, as on the root's menu.
  return event.button === 0 && !event.metaKey && !event.ctrlKey && !event.shiftKey
}

function onLink(entry: NavItem, event: MouseEvent) {
  // Anything else is the browser's: a new tab or window, this page stays.
  if (!isPlainClick(event)) return
  event.preventDefault()
  emit('navigate', entry, event)
}

function onButton(entry: NavItem) {
  if (entry.children) emit('toggle', entry)
  else emit('action', entry)
}
</script>

<style>
.ik-app-nav {
  margin: 0;
  padding: 0;
  list-style: none;
}

.ik-app-nav__entry {
  display: block;
}

.ik-app-nav__row {
  appearance: none;
  position: relative;
  /* The pill behind the row's text, not behind the sidebar. */
  isolation: isolate;
  box-sizing: border-box;
  display: flex;
  align-items: center;
  width: 100%;
  min-width: 0;
  height: 42px;
  margin: 6px 0 0;
  padding: 0 18px 0 calc(32px + var(--ik-app-nav-depth, 0) * 32px);
  border: 0;
  background: transparent;
  color: var(--color-text);
  font: inherit;
  font-size: 14px;
  line-height: 24.5px;
  text-align: left;
  text-decoration: none;
  cursor: pointer;
  outline: none;
  -webkit-tap-highlight-color: transparent;
}

/* The pill: hover, the current page, the keyboard's ring. */
.ik-app-nav__row::before {
  content: '';
  position: absolute;
  inset: 0 8px;
  z-index: -1;
  border-radius: 6px;
  background: transparent;
  transition: background-color .15s ease;
}

.ik-app-nav__row:hover::before {
  background: rgba(255, 255, 255, .06);
}

.ik-app-nav__row--current,
.ik-app-nav__row--holds-current {
  color: var(--color-brand, var(--color-text-strong));
}

.ik-app-nav__row--current::before,
.ik-app-nav__row--current:hover::before {
  background: color-mix(in srgb, var(--color-brand, var(--color-text-muted)) 15%, transparent);
}

.ik-app-nav__row:focus-visible::before {
  outline: 2px solid var(--color-brand, var(--color-text-muted));
  outline-offset: -2px;
}

.ik-app-nav__icon {
  position: relative;
  display: inline-flex;
  flex: none;
  align-items: center;
  justify-content: center;
  width: 22px;
  height: 22px;
  margin-right: 8px;
  color: var(--color-text-strong);
}

.ik-app-nav__row--current .ik-app-nav__icon,
.ik-app-nav__row--holds-current .ik-app-nav__icon {
  color: inherit;
}

.ik-app-nav__icon > svg {
  width: 20px;
  height: 20px;
}

.ik-app-nav__label {
  flex: 1 1 auto;
  min-width: 0;
  overflow: hidden;
  white-space: nowrap;
  text-overflow: ellipsis;
}

.ik-app-nav__badge {
  flex: none;
  margin-left: 8px;
  color: var(--color-brand, var(--color-text-muted));
  font-family: var(--ik-font-mono, 'JetBrains Mono', ui-monospace, Menlo, monospace);
  font-size: 12px;
  font-weight: 500;
  font-variant-numeric: tabular-nums;
}

.ik-app-nav__chevron {
  display: inline-flex;
  flex: none;
  width: 16px;
  height: 16px;
  margin-left: 8px;
  color: var(--color-text-muted);
  transition: transform .2s ease;
}

.ik-app-nav__chevron > svg {
  width: 16px;
  height: 16px;
}

.ik-app-nav__chevron--open {
  transform: rotate(180deg);
}

.ik-app-nav__dot {
  position: absolute;
  top: -2px;
  right: -3px;
  width: 8px;
  height: 8px;
  border-radius: 50%;
  background: var(--color-brand, var(--color-text-muted));
  box-shadow: 0 0 0 2px var(--ik-app-chrome);
}

.ik-app-nav__divider {
  height: 1px;
  margin: 6px 18px 0;
  background: var(--color-border);
}

.ik-app-nav--collapsed .ik-app-nav__row {
  justify-content: center;
  padding: 0;
}

.ik-app-nav--collapsed .ik-app-nav__icon {
  width: 22px;
  height: 22px;
  margin: 0;
}

.ik-app-nav--collapsed .ik-app-nav__icon > svg {
  width: 22px;
  height: 22px;
}

/* The label still names the row; the badge is the dot; the chevron goes. */
.ik-app-nav--collapsed :is(.ik-app-nav__label, .ik-app-nav__badge) {
  position: absolute;
  width: 1px;
  height: 1px;
  overflow: hidden;
  clip-path: inset(50%);
  white-space: nowrap;
}

.ik-app-nav--collapsed .ik-app-nav__chevron {
  display: none;
}

.ik-app-nav--collapsed .ik-app-nav__divider {
  margin-inline: 12px;
}

@media (prefers-reduced-motion: reduce) {
  .ik-app-nav__row::before,
  .ik-app-nav__chevron {
    transition: none;
  }
}
</style>
