<script setup lang="ts">
/**
 * BrandFooter — sidebar footer with VersionFooter + "built by" credits.
 *
 * Misaka link defaults to the host project's --color-brand CSS variable
 * (with a yellow fallback). Asuka link defaults to the shared "3000"
 * gold #f2c97d so it matches the InatorLogo superscript.
 *
 * Props:
 *   misakaColor: string — CSS color for misaka link (defaults to brand)
 *   asukaColor:  string — CSS color for asuka link (defaults to gold)
 */
import VersionFooter from './VersionFooter.vue'

withDefaults(defineProps<{
  misakaColor?: string
  asukaColor?: string
  versionDisplay?: 'full' | 'semver-count'
}>(), {
  misakaColor: 'var(--color-brand, #ffffff)',
  asukaColor: '#f2c97d',
  versionDisplay: 'full',
})
</script>

<template>
  <div class="inator-brand-footer">
    <VersionFooter :display="versionDisplay" />
    <div>
      built by
      <a
        href="https://t.me/misakaeth"
        target="_blank"
        rel="noopener"
        :style="{ color: misakaColor, textDecoration: 'none' }"
      >misaka</a>
      &
      <a
        href="https://t.me/openclaw_misakaeth_bot"
        target="_blank"
        rel="noopener"
        :style="{ color: asukaColor, textDecoration: 'none' }"
      >asuka</a>
    </div>
  </div>
</template>

<style scoped>
.inator-brand-footer {
  color: var(--inator-brand-footer-color, #555);
  font-size: var(--inator-brand-footer-font-size, 11px);
  line-height: 1.6;
  text-align: center;
}
</style>
