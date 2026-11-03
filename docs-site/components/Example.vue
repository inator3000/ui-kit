<script setup lang="ts">
import { ref } from 'vue'

// One example: its live preview at a card's width (the side column of a
// Thing page, 340px, or the full width), and its source behind a tab.
defineProps<{
  title: string
  description?: string
  /** The example's source (`import … from './X.vue?raw'`). */
  code: string
  /** `narrow`: a 340px column, as a page's side column; `full`: the page's width. */
  width?: 'narrow' | 'full'
}>()
const tab = ref<'preview' | 'code'>('preview')
</script>

<template>
  <section class="ex">
    <div class="ex__head">
      <div>
        <h3 class="ex__title">{{ title }}</h3>
        <p v-if="description" class="ex__desc">{{ description }}</p>
      </div>
      <div class="ex__tabs" role="tablist">
        <button type="button" role="tab" :aria-selected="tab === 'preview'" :class="{ 'ex__tab--on': tab === 'preview' }" class="ex__tab" @click="tab = 'preview'">Preview</button>
        <button type="button" role="tab" :aria-selected="tab === 'code'" :class="{ 'ex__tab--on': tab === 'code' }" class="ex__tab" @click="tab = 'code'">Code</button>
      </div>
    </div>
    <div v-show="tab === 'preview'" class="ex__stage">
      <div class="ex__frame" :class="`ex__frame--${width ?? 'narrow'}`">
        <slot />
      </div>
    </div>
    <pre v-show="tab === 'code'" class="ex__code"><code>{{ code.trim() }}</code></pre>
  </section>
</template>

<style>
.ex { margin: 22px 0 30px; }
.ex__head { display: flex; align-items: flex-end; justify-content: space-between; gap: 16px; margin-bottom: 10px; }
.ex__title { margin: 0; font-size: 15px; font-weight: 600; color: var(--color-text-strong); }
.ex__desc { margin: 4px 0 0; max-width: 60ch; color: var(--color-text-muted); font-size: 13.5px; line-height: 1.5; }
.ex__tabs { display: flex; gap: 2px; padding: 2px; border: 1px solid var(--color-border); border-radius: 8px; background: var(--color-surface-2); }
.ex__tab { padding: 4px 10px; border: 0; border-radius: 6px; background: none; color: var(--color-text-muted); font: inherit; font-size: 12.5px; cursor: pointer; }
.ex__tab--on { background: var(--color-surface-0); color: var(--color-text-strong); }
.ex__stage { display: grid; justify-items: center; padding: 28px; border: 1px solid var(--color-border); border-radius: 12px; background: var(--color-surface-0); background-image: radial-gradient(var(--color-border) 1px, transparent 1px); background-size: 16px 16px; }
.ex__frame--narrow { width: 340px; max-width: 100%; }
.ex__frame--full { width: 100%; }
.ex__code { margin: 0; padding: 16px 18px; overflow: auto; border: 1px solid var(--color-border); border-radius: 12px; background: var(--color-surface-inset); color: var(--color-text); font-family: var(--ik-font-mono); font-size: 12.5px; line-height: 1.55; }
</style>
