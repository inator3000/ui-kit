<script setup lang="ts">
/**
 * InatorLogo — shared logo for all *inator3000 projects.
 *
 * Renders the project prefix + "inator" + a "3000" superscript in
 * JetBrains Mono Bold. If the host page hasn't already loaded
 * JetBrains Mono via Google Fonts, the component injects a <link>
 * tag once on first mount — no per-project index.html change needed.
 *
 * Props:
 *   name:  string — project prefix (e.g. "Steam", "Money", "Movie")
 *   color: string — CSS color for the name part (e.g. "#63e2b7", "#fbbf24")
 *   size:  number — font-size in px (default 18)
 *   sup:   string — superscript text (default "3000")
 *   supColor: string — superscript color (default "#f2c97d")
 */
import { onMounted } from 'vue'

const props = withDefaults(defineProps<{
  name: string
  color: string
  size?: number
  sup?: string
  supColor?: string
}>(), {
  size: 18,
  sup: '3000',
  supColor: '#f2c97d',
})

const supSize = Math.max(9, Math.round(props.size * 0.55))

/** Lazy-load JetBrains Mono once across the whole app. Idempotent — safe
 *  even if the host's index.html already includes a Google Fonts link. */
function ensureJetBrainsMonoLoaded() {
  if (typeof document === 'undefined') return
  const id = 'misaka-ui-kit-jbm'
  if (document.getElementById(id)) return
  // Bail if the page already has any JBM stylesheet — checking for the
  // font name in document.fonts is the most reliable signal.
  try {
    if ((document as any).fonts?.check?.("700 16px 'JetBrains Mono'")) return
  } catch { /* ignore */ }
  const link = document.createElement('link')
  link.id = id
  link.rel = 'stylesheet'
  link.href = 'https://fonts.googleapis.com/css2?family=JetBrains+Mono:wght@700&display=swap'
  document.head.appendChild(link)
}

onMounted(ensureJetBrainsMonoLoaded)
</script>

<template>
  <span
    class="inator-logo"
    :style="{
      fontFamily: `'JetBrains Mono', 'Courier New', Courier, ui-monospace, monospace`,
      fontWeight: 700,
      fontSize: size + 'px',
      letterSpacing: '-0.5px',
      lineHeight: 1.1,
      display: 'inline-flex',
      alignItems: 'flex-start',
      gap: 0,
    }"
  >
    <span :style="{ color }">{{ name }}</span><span style="color: #e2e3e5">inator</span><sup
      :style="{
        fontSize: supSize + 'px',
        color: supColor,
        marginLeft: '2px',
        marginTop: '1px',
      }"
    >{{ sup }}</sup>
  </span>
</template>
