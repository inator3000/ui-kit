<template>
  <div class="ik-brand-footer">
    <div v-if="version" class="ik-brand-footer__version">{{ version }}</div>
    <div>
      built by
      <a href="https://t.me/misakaeth" target="_blank" rel="noopener" :style="{ color: misakaColor }">misaka</a>,
      <a href="https://t.me/openclaw_misakaeth_bot" target="_blank" rel="noopener" :style="{ color: asukaColor }">asuka</a>
      &amp;
      <a href="https://t.me/openclaw_rei_misakaeth_bot" target="_blank" rel="noopener" :style="{ color: reiColor }">rei</a>
    </div>
  </div>
</template>

<script setup lang="ts">
// The credits under a public page: the running version (from the
// application's `GET /api/version`, `{ version }`; nothing while it has not
// answered or when it fails) over "built by misaka, asuka & rei", each name
// a Telegram link in its colour (misaka the brand's). 11px muted text on a
// 1.6 line, centred. The root's `BrandFooter` with its `VersionFooter`.
import { onMounted, ref } from 'vue'

withDefaults(defineProps<{
  misakaColor?: string
  asukaColor?: string
  reiColor?: string
}>(), {
  misakaColor: 'var(--color-brand, var(--color-text-muted))',
  asukaColor: '#ff6b6b',
  reiColor: '#6cb6ff',
})

const version = ref('')

onMounted(async () => {
  try {
    const response = await fetch('/api/version')
    if (!response.ok) return
    const payload: unknown = await response.json()
    if (typeof payload === 'object' && payload !== null && 'version' in payload && typeof payload.version === 'string') {
      version.value = payload.version
    }
  } catch {}
})
</script>

<style>
.ik-brand-footer {
  color: var(--color-text-dim, #555);
  font-size: 11px;
  line-height: 1.6;
  text-align: center;
}

.ik-brand-footer a { text-decoration: none; }
.ik-brand-footer a:focus-visible {
  outline: 2px solid color-mix(in srgb, currentColor 45%, transparent);
  outline-offset: 2px;
  border-radius: 3px;
}
</style>
