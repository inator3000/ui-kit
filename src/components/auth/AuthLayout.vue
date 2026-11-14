<!--
  AuthLayout.vue — shared full-page auth stage.

  Keeps login/register pages visually identical across *inator3000 apps:
  neutral app background, centered AuthCard slot, BrandFooter pinned at bottom.
-->
<template>
  <div class="stage">
    <div class="card-wrap">
      <slot />
    </div>
    <footer class="brand-footer-wrap">
      <BrandFooter />
    </footer>
  </div>
</template>

<script setup lang="ts">
import BrandFooter from '../BrandFooter.vue'
import { installInputModality } from '../../v2/modality'
import { installSubmitShortcut } from '../../v2/submitShortcut'

// The focus rings are the keyboard's, not a clicked element's (modality.ts).
installInputModality()
installSubmitShortcut()
</script>

<style scoped>
.stage {
  display: flex;
  flex-direction: column;
  min-height: 100vh;
  min-height: 100dvh;
  width: 100%;
  background: var(--color-bg, #18181c);
  overflow-y: auto;
}
.card-wrap {
  display: grid;
  place-items: center;
  flex: 1 0 auto;
  box-sizing: border-box;
  padding: 32px 32px 16px;
}
.brand-footer-wrap {
  flex: 0 0 auto;
  box-sizing: border-box;
  padding: 0 24px 24px;
  text-align: center;
}
</style>
