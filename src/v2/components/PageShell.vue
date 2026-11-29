<template>
  <main class="ik-page" :class="{ 'ik-page--floating-action': floatingActions > 0 && !selecting }">
    <div class="ik-page__content">
      <slot />
    </div>
  </main>
</template>

<script setup lang="ts">
// The page: what stands between the application's frame (the scaffold's nav
// and bars) and the page's own header and cards. It owns the page's margins,
// so no page sets them and every page starts at the same height: 26px above
// the header and a 16px gutter at each side on a desktop, 18px and 12px on a
// phone (the Card's inset is 20px and 16px, so a card's text sits 36px and
// 28px from the pane's edge). Its children (a `PageHeader`, cards, a notice)
// stand one card step (16px; the root's 14px) apart in one column as wide
// as the pane. 48px under the last row, and a phone's safe area under
// that; while a `PageAction` floats over the page (a phone), 96px, so the
// last row scrolls out from under the button. With a `DataTable` fitted to
// the page (`stickyHeader`) the page has nothing left to scroll: one card
// step under the last row, and on a phone with a floating `PageAction` 48px
// at the end of the table's rows instead, so they scroll out from under the
// button inside the table. The root's `paddingBottom`, `maxWidth` and
// `contentClass` are not ported: the shell's geometry is its own.
import { computed, provide, ref } from 'vue'
import { PAGE_SHELL } from './pageShell'

const floatingActions = ref(0)
const selectionBars = ref(0)
const selecting = computed(() => selectionBars.value > 0)
provide(PAGE_SHELL, {
  registerFloatingAction() {
    floatingActions.value += 1
    return () => { floatingActions.value -= 1 }
  },
  registerSelectionBar() {
    selectionBars.value += 1
    return () => { selectionBars.value -= 1 }
  },
  selecting,
})

defineSlots<{
  /** The page: a `PageHeader` first, then its cards and notices. */
  default?(): unknown
}>()
</script>

<style>
/* A page arrives with a short fade (a crossfade where the old one leaves at
   once): enough to read as a change, too short to wait on. Opacity only,
   and only `backwards`: a transform, during the fade or kept after it,
   would make the content the containing block of every fixed bar inside it
   (a phone's Save bar). */
@keyframes ik-page-in {
  from { opacity: 0; }
}

.ik-page__content {
  animation: ik-page-in .16s cubic-bezier(.2, .7, .2, 1) backwards;
}

@media (prefers-reduced-motion: reduce) {
  .ik-page__content { animation: none; }
}
/* The page's tokens live on the root, as the Card's do, so a `PageAction`
   floating on the body keeps the page's gutter. */
:root {
  --ik-page-gutter: 16px;
  --ik-page-top: 26px;
  --ik-page-bottom: 48px;
  /* One card step between the rows, as a card's title is from its edge. */
  --ik-page-gap: var(--ik-card-step);
}

@media (max-width: 767px) {
  :root {
    --ik-page-gutter: 12px;
    --ik-page-top: 18px;
  }
}

.ik-page {
  box-sizing: border-box;
  min-width: 0;
  padding: var(--ik-page-top) var(--ik-page-gutter) var(--ik-page-bottom);
}

.ik-page__content {
  display: flex;
  flex-direction: column;
  gap: var(--ik-page-gap);
  width: 100%;
  min-width: 0;
}

@media (max-width: 767px) {
  .ik-page {
    padding-bottom: calc(var(--ik-page-bottom) + env(safe-area-inset-bottom, 0px));
  }

  .ik-page--floating-action {
    --ik-page-bottom: 96px;
  }
}

/* A table fitted to the page (DataTable's `stickyHeader`) leaves the page
   nothing to scroll: under its card only the gap between cards, not the
   page's bottom space (AppScaffold's pane drops its own padding below too).
   A phone's floating button stands over the table's foot instead, and the
   rows scroll out from under it inside the table; with the tab bar's
   centre "+" there is no floating button. */
.ik-page:has(.ik-data-table--fitted) {
  --ik-page-bottom: var(--ik-page-gap);
}

@media (max-width: 767px) {
  html:not([data-ik-tab-action]) .ik-page--floating-action .ik-data-table--fitted {
    padding-bottom: 48px;
  }
}
</style>
