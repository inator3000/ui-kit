<script setup lang="ts">
/**
 * BrandFooter — sidebar footer with VersionFooter + "built by" credits:
 * "built by misaka, asuka & rei", each name a Telegram link.
 *
 * Misaka link defaults to the host project's --color-brand CSS variable
 * (with a muted-text fallback). Asuka link defaults to red #ff6b6b and
 * rei link to blue #6cb6ff.
 *
 * Props:
 *   misakaColor: string — CSS color for misaka link (defaults to brand)
 *   asukaColor:  string — CSS color for asuka link (defaults to red)
 *   reiColor:    string — CSS color for rei link (defaults to blue)
 */
import VersionFooter from './VersionFooter.vue'

withDefaults(defineProps<{
  misakaColor?: string
  asukaColor?: string
  reiColor?: string
}>(), {
  misakaColor: 'var(--color-brand, var(--inator-color-text-muted))',
  asukaColor: '#ff6b6b',
  reiColor: '#6cb6ff',
})
</script>

<template>
  <div class="inator-brand-footer">
    <VersionFooter />
    <div>
      built by
      <a
        href="https://t.me/misakaeth"
        target="_blank"
        rel="noopener"
        :style="{ color: misakaColor, textDecoration: 'none' }"
      >misaka</a>,
      <a
        href="https://t.me/openclaw_misakaeth_bot"
        target="_blank"
        rel="noopener"
        :style="{ color: asukaColor, textDecoration: 'none' }"
      >asuka</a>
      &
      <a
        href="https://t.me/openclaw_rei_misakaeth_bot"
        target="_blank"
        rel="noopener"
        :style="{ color: reiColor, textDecoration: 'none' }"
      >rei</a>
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
