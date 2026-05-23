<script setup lang="ts">
/**
 * InatorLogo — shared logo for all *inator3000 projects.
 *
 * Renders the project prefix + "inator" + a "3000" superscript in
 * JetBrains Mono Bold. The component self-hosts a 3 KB subset of JBM
 * (A-Z, a-z, 0-9) bundled in ui-kit — no external Google Fonts call,
 * no per-project index.html change needed.
 *
 * Props:
 *   name:  string — project prefix (e.g. "Steam", "Money", "Movie")
 *   color: string — CSS color for the name part (e.g. "#63e2b7", "#fbbf24")
 *   size:  number — font-size in px (default 18)
 *   sup:   string — superscript text (default "3000")
 *   supColor: string — superscript color (default "#f2c97d")
 */
import { onMounted } from 'vue'
// Vite resolves this to the final asset URL at build time.
import jbmBoldUrl from '../assets/fonts/JetBrainsMono-Bold-subset.woff2?url'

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

let loaded = false

/** Register the bundled JBM Bold subset with document.fonts once. */
function ensureJBMLoaded() {
  if (typeof document === 'undefined' || loaded) return
  loaded = true
  try {
    if ((document as any).fonts?.check?.("700 16px 'JetBrains Mono'")) return
  } catch { /* ignore */ }
  try {
    const face = new FontFace('JetBrains Mono', `url(${jbmBoldUrl})`, {
      weight: '700',
      style: 'normal',
      display: 'swap',
    } as FontFaceDescriptors)
    face.load()
      .then(f => (document as any).fonts?.add?.(f))
      .catch(() => { /* fall back silently to Courier New */ })
  } catch { /* old browsers: ignore */ }
}

onMounted(ensureJBMLoaded)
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
