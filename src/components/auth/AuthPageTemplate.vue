<!--
  AuthPageTemplate.vue — full login/register page shell for inator apps.

  This is the canonical auth page composition: viewport stage, centered
  AuthCard, InatorLogo, and pinned BrandFooter. Apps only provide form logic.
-->
<script setup lang="ts">
import AuthCard from './AuthCard.vue'
import BrandFooter from '../BrandFooter.vue'
import InatorLogo from '../InatorLogo.vue'

withDefaults(defineProps<{
  logoName: string
  logoSize?: number
  logoColor?: string
  eyebrow?: string
  headline?: string
  tagline?: string
  versionDisplay?: 'full' | 'semver-count'
}>(), {
  logoSize: 22,
  logoColor: undefined,
  eyebrow: undefined,
  headline: undefined,
  tagline: undefined,
  versionDisplay: 'full',
})
</script>

<template>
  <div class="stage">
    <div class="card-wrap">
      <AuthCard :eyebrow="eyebrow" :headline="headline" :tagline="tagline">
        <template #brand>
          <slot name="brand">
            <InatorLogo :name="logoName" :size="logoSize" :color="logoColor" />
          </slot>
        </template>

        <slot />

        <template v-if="$slots.footer" #footer>
          <slot name="footer" />
        </template>
      </AuthCard>
    </div>

    <footer class="brand-footer-wrap">
      <BrandFooter :version-display="versionDisplay" />
    </footer>
  </div>
</template>

<style scoped>
.stage {
  position: relative;
  min-height: 100vh;
  width: 100%;
  overflow: hidden;
  background: var(--color-bg, #18181c);
}

.card-wrap {
  position: relative;
  display: grid;
  place-items: center;
  box-sizing: border-box;
  min-height: 100vh;
  padding: 32px;
}

.card-wrap :deep(.ak-card) {
  box-sizing: border-box;
  width: 340px;
  max-width: calc(100vw - 64px);
}

.card-wrap :deep(.inator-logo) {
  max-width: 100%;
}

.brand-footer-wrap {
  position: absolute;
  bottom: 24px;
  left: 0;
  right: 0;
  text-align: center;
}

/* Keep the footer in normal flow when the viewport is too short to fit the
   centered card and the pinned footer without overlap. */
@media (max-height: 700px) {
  .stage {
    overflow-y: auto;
  }

  .card-wrap {
    min-height: auto;
    padding: 24px 32px 16px;
  }

  .brand-footer-wrap {
    position: static;
    padding: 0 24px 16px;
  }
}
</style>
