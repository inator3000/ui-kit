<script setup lang="ts">
import { computed, ref, watchEffect } from 'vue'
import { NConfigProvider, darkTheme } from 'naive-ui'
import { createInatorTheme, inatorBrandCssVars } from '@inator/ui-kit'
import { ConfirmHost } from '@inator/ui-kit/v2'
import { brands } from './brands'
import Overview from './pages/Overview.vue'
import PagePage from './pages/PagePage.vue'
import CardPage from './pages/CardPage.vue'
import RowsPage from './pages/RowsPage.vue'
import ActionsPage from './pages/ActionsPage.vue'
import ModalPage from './pages/ModalPage.vue'
import FormPage from './pages/FormPage.vue'
import FormSectionPage from './pages/FormSectionPage.vue'
import FeedbackPage from './pages/FeedbackPage.vue'
import NoticePage from './pages/NoticePage.vue'
import MenuPage from './pages/MenuPage.vue'
import MetricsPage from './pages/MetricsPage.vue'
import FiltersPage from './pages/FiltersPage.vue'
import PhotosPage from './pages/PhotosPage.vue'
import PushPage from './pages/PushPage.vue'
import EquipmentPage from './pages/EquipmentPage.vue'
import SettingsPage from './pages/SettingsPage.vue'
import AuthPage from './pages/AuthPage.vue'
import ShellPage from './pages/ShellPage.vue'
import StatusPage from './pages/StatusPage.vue'
import PhoneTabsPage from './pages/PhoneTabsPage.vue'
import PhoneTabsExample from './examples/PhoneTabsExample.vue'

// The shell: a brand switch (every Inator's colours), the pages, and the
// page from the hash so a link lands on a component. One `ConfirmHost` at
// the root, as `AppScaffold` has, so every example's `useConfirmAction`
// question is the kit's dialog, not the browser's `confirm()`.
const pages = [
  { id: 'overview', title: 'v2 overview', component: Overview, group: '' },
  { id: 'page', title: 'Page frame', component: PagePage, group: 'v2 components' },
  { id: 'card', title: 'Card', component: CardPage, group: 'v2 components' },
  { id: 'rows', title: 'Rows', component: RowsPage, group: 'v2 components' },
  { id: 'actions', title: 'CardAction, CardEmpty', component: ActionsPage, group: 'v2 components' },
  { id: 'modal', title: 'Modal, ConfirmDialog', component: ModalPage, group: 'v2 components' },
  { id: 'form', title: 'Button, Field, Form', component: FormPage, group: 'v2 components' },
  { id: 'sections', title: 'FormSection, pickers', component: FormSectionPage, group: 'v2 components' },
  { id: 'feedback', title: 'Toast, Progress, Icon', component: FeedbackPage, group: 'v2 components' },
  { id: 'notice', title: 'Notice, Chip, EmptyState', component: NoticePage, group: 'v2 components' },
  { id: 'menu', title: 'ActionMenu', component: MenuPage, group: 'v2 components' },
  { id: 'metrics', title: 'Metrics, RankedBarRow', component: MetricsPage, group: 'v2 components' },
  { id: 'filters', title: 'Filters, SelectChip, InfoTip', component: FiltersPage, group: 'v2 components' },
  { id: 'photos', title: 'Photos, Dropzone, Avatar', component: PhotosPage, group: 'v2 components' },
  { id: 'push', title: 'Push notifications', component: PushPage, group: 'v2 components' },
  { id: 'equipment', title: 'Equipment', component: EquipmentPage, group: 'v2 components' },
  { id: 'settings', title: 'Settings', component: SettingsPage, group: 'v2 components' },
  { id: 'auth', title: 'Auth', component: AuthPage, group: 'v2 components' },
  { id: 'shell', title: 'AppScaffold, NotFoundPage', component: ShellPage, group: 'v2 components' },
  { id: 'phone-tabs', title: 'Phone tab bar', component: PhoneTabsPage, group: 'v2 components' },
  { id: 'status', title: 'Migration status', component: StatusPage, group: 'Root (legacy)' },
]
const current = ref(location.hash.slice(1) || 'overview')
// On a phone the nav folds into a bar; a chosen page closes it.
const menuOpen = ref(false)
window.addEventListener('hashchange', () => { current.value = location.hash.slice(1) || 'overview'; menuOpen.value = false })
const page = computed(() => pages.find(p => p.id === current.value) ?? pages[0])
// `#phone-tabs/full`: the phone tab bar's scaffold on the whole screen, without
// the docs' frame, so a phone sees it as an application would.
const fullScreen = computed(() => current.value.split('?')[0] === 'phone-tabs/full')

const brandId = ref(localStorage.getItem('inator-docs-brand') ?? 'thinginator')
const brand = computed(() => brands.find(b => b.id === brandId.value) ?? brands[0])
const theme = computed(() => createInatorTheme({ primary: brand.value.primary, primaryHover: brand.value.primaryHover, primaryPressed: brand.value.primaryPressed }))
watchEffect(() => {
  localStorage.setItem('inator-docs-brand', brandId.value)
  for (const [name, value] of Object.entries(inatorBrandCssVars(theme.value))) document.documentElement.style.setProperty(name, value)
})
const groups = computed(() => {
  const seen = new Map<string, typeof pages>()
  for (const p of pages) seen.set(p.group, [...(seen.get(p.group) ?? []), p])
  return [...seen]
})
</script>

<template>
  <n-config-provider :theme="darkTheme" :theme-overrides="theme">
    <PhoneTabsExample v-if="fullScreen" />
    <div v-else class="docs" :class="{ 'docs--menu-open': menuOpen }">
      <aside class="docs__nav">
        <div class="docs__brand">
          <span class="docs__logo">Inator</span><span class="docs__logo-sup">ui-kit</span>
          <button
            type="button"
            class="docs__burger"
            :aria-expanded="menuOpen"
            aria-controls="docs-menu"
            aria-label="Menu"
            @click="menuOpen = !menuOpen"
          >{{ menuOpen ? '✕' : '☰' }}</button>
        </div>
        <div id="docs-menu" class="docs__menu">
          <label class="docs__theme">
            <span>Brand</span>
            <select v-model="brandId">
              <option v-for="b in brands" :key="b.id" :value="b.id">{{ b.name }}</option>
            </select>
            <span class="docs__swatch" :style="{ background: brand.primary }" />
          </label>
          <nav>
            <template v-for="[group, items] in groups" :key="group">
              <div v-if="group" class="docs__group">{{ group }}</div>
              <a
                v-for="p in items"
                :key="p.id"
                :href="`#${p.id}`"
                class="docs__link"
                :class="{ 'docs__link--active': p.id === page.id }"
                >{{ p.title }}</a
              >
            </template>
          </nav>
        </div>
      </aside>
      <main class="docs__main" @click="menuOpen = false">
        <div class="docs__page">
          <component :is="page.component" />
        </div>
      </main>
    </div>
    <ConfirmHost />
  </n-config-provider>
</template>

<style>
/* The page scrolls inside its main pane, not the document: it is shown in
   an iframe (a portal) as often as in a tab, and an iframe may not scroll. */
html, body { margin: 0; overflow: hidden; background: var(--color-surface-0); color: var(--color-text); font-family: Inter, system-ui, sans-serif; }
/* The viewport's height outright: naive's config provider wraps the app in
   a div of its own, so a percentage would resolve against nothing. */
/* Type set here, not inherited from body: naive-ui writes its own
   `body { font-size; line-height }` the moment one of its components mounts
   (a page with a CardAction), and a page without one would be set 1.4px
   per line differently. */
/* `dvh` where it exists: an in-app browser's toolbar would otherwise hide
   the bottom of a `100vh` pane. */
.docs { display: grid; grid-template-columns: 220px minmax(0, 1fr); grid-template-rows: minmax(0, 1fr); height: 100vh; height: 100dvh; font-size: 14px; line-height: 1.5; }
.docs__nav { min-height: 0; padding: 20px 14px; border-right: 1px solid var(--color-border); box-sizing: border-box; overflow: auto; }
.docs__brand { display: flex; align-items: baseline; margin: 0 6px 18px; font-size: 20px; font-weight: 800; letter-spacing: -.02em; }
.docs__logo { color: var(--color-text-strong); }
.docs__logo-sup { margin-left: 6px; color: var(--color-brand); font-family: var(--ik-font-mono); font-size: 12px; font-weight: 600; }
.docs__burger { display: none; margin-left: auto; width: 36px; height: 36px; border: 1px solid var(--color-border); border-radius: 8px; background: var(--color-surface-2); color: var(--color-text); font-size: 18px; line-height: 1; align-self: center; }
.docs__theme { display: flex; align-items: center; gap: 8px; margin: 0 6px 18px; font-size: 12px; color: var(--color-text-muted); }
.docs__theme select { flex: 1; min-width: 0; padding: 4px 6px; border: 1px solid var(--color-border); border-radius: 6px; background: var(--color-surface-2); color: var(--color-text); font: inherit; }
.docs__swatch { width: 14px; height: 14px; border-radius: 50%; flex: none; }
.docs__group { margin: 14px 6px 4px; color: var(--color-text-dim); font-size: 11px; font-weight: 600; letter-spacing: .06em; text-transform: uppercase; }
.docs__link { display: block; padding: 6px 8px; border-radius: 6px; color: var(--color-text); font-size: 14px; text-decoration: none; }
.docs__link:hover { background: var(--color-surface-2); }
.docs__link--active { background: color-mix(in srgb, var(--color-brand) 14%, transparent); color: var(--color-brand); }
/* The scrollbar's gutter is always reserved: a short page (the overview)
   and a long one would otherwise differ by its width, and the text would
   shift between them. */
.docs__main { min-height: 0; overflow: auto; scrollbar-gutter: stable; padding: 32px 40px 80px; box-sizing: border-box; }
/* The reading column sits in the middle of the pane, as in every docs site. */
.docs__page { max-width: 900px; margin: 0 auto; }
/* The page's own prose only (direct children of the pane): a rule like
   `.docs h2` would reach into the examples and restyle a CardHeader's title. */
.docs__page > h1 { margin: 0 0 6px; font-size: 26px; letter-spacing: -.02em; color: var(--color-text-strong); }
.docs__page > h2 { margin: 36px 0 8px; font-size: 18px; color: var(--color-text-strong); }
.docs__page > p, .ex__desc { max-width: 70ch; line-height: 1.55; }
.docs__page > .lead { color: var(--color-text-muted); font-size: 15px; }
.docs__page > p code, .docs__page > table code { font-family: var(--ik-font-mono); font-size: .92em; padding: 1px 5px; border-radius: 4px; background: var(--color-surface-2); }
.docs__page > table { border-collapse: collapse; font-size: 14px; }
.docs__page > table th, .docs__page > table td { padding: 8px 12px; border-bottom: 1px solid var(--color-border); text-align: left; vertical-align: top; }
.docs__page > table th { color: var(--color-text-muted); font-weight: 600; font-size: 12px; }
@media (max-width: 767px) {
  /* A bar across the top, the page below it; the links drop over the page
     from the ☰, so a phone keeps the page and not a screen of nav. */
  .docs { grid-template-columns: 1fr; grid-template-rows: auto minmax(0, 1fr); position: relative; }
  .docs__nav { height: auto; padding: 10px 14px; border-right: 0; border-bottom: 1px solid var(--color-border); overflow: visible; position: relative; z-index: 2; background: var(--color-surface-0); }
  .docs__brand { margin: 0 2px; }
  .docs__burger { display: inline-flex; align-items: center; justify-content: center; }
  .docs__menu { display: none; position: absolute; left: 0; right: 0; top: 100%; max-height: calc(100vh - 100%); max-height: calc(100dvh - 100%); overflow: auto; padding: 14px; border-bottom: 1px solid var(--color-border); background: var(--color-surface-0); box-shadow: 0 12px 32px rgba(0, 0, 0, .45); }
  .docs--menu-open .docs__menu { display: block; }
  .docs__theme { margin: 0 6px 14px; }
  .docs__main { padding: 20px 16px 60px; }
  /* A props table is wider than a phone: it scrolls inside itself, so the
     pane keeps the phone's width and no example is pushed sideways. */
  .docs__page > table { display: block; max-width: 100%; overflow-x: auto; }
}
</style>
