<!--
  AuthPageTemplate.vue — full login/register page shell for inator apps.

  This is the canonical auth page composition: viewport stage, centered
  AuthCard, InatorLogo, and pinned BrandFooter. Apps only provide form logic.
-->
<script setup lang="ts">
import { computed } from 'vue'
import AuthCard from './AuthCard.vue'
import AuthBackdrop, { type AuthBackdropVariant } from './AuthBackdrop.vue'
import BrandFooter from '../BrandFooter.vue'
import InatorLogo from '../InatorLogo.vue'

const props = withDefaults(defineProps<{
  logoName: string
  logoSize?: number
  logoColor?: string
  mode?: 'login' | 'register'
  eyebrow?: string
  headline?: string
  tagline?: string
  versionDisplay?: 'full' | 'semver-count'
  backdrop?: AuthBackdropVariant
}>(), {
  logoSize: 22,
  logoColor: undefined,
  mode: undefined,
  eyebrow: undefined,
  headline: undefined,
  tagline: undefined,
  versionDisplay: 'full',
  backdrop: undefined,
})

const effectiveEyebrow = computed(() => props.eyebrow ?? (props.mode === 'register' ? 'create account' : props.mode === 'login' ? 'sign in' : undefined))
const effectiveHeadline = computed(() => props.headline ?? (props.mode === 'register' ? 'Create your account' : props.mode === 'login' ? 'Welcome back' : undefined))
</script>

<template>
  <div class="stage">
    <slot name="background">
      <AuthBackdrop v-if="backdrop" :variant="backdrop" />
    </slot>

    <div class="card-wrap">
      <AuthCard :eyebrow="effectiveEyebrow" :headline="effectiveHeadline" :tagline="tagline">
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
  display: flex;
  flex-direction: column;
  min-height: 100vh;
  min-height: 100dvh;
  width: 100%;
  overflow-y: auto;
  background: var(--color-bg, #18181c);
}

.card-wrap {
  position: relative;
  z-index: 1;
  display: grid;
  place-items: center;
  flex: 1 0 auto;
  box-sizing: border-box;
  padding: 32px 32px 16px;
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
  position: relative;
  z-index: 1;
  flex: 0 0 auto;
  box-sizing: border-box;
  padding: 0 24px 24px;
  text-align: center;
}
</style>
