<template>
  <main
    class="inator-page-shell"
    :style="{
      '--inator-page-padding-bottom': `${paddingBottom}px`,
      '--inator-page-content-max-width': maxWidth ? `${maxWidth}px` : 'none',
    }"
  >
    <div class="inator-page-shell__content" :class="contentClass">
      <slot />
    </div>
  </main>
</template>

<script setup lang="ts">
withDefaults(defineProps<{
  paddingBottom?: number
  maxWidth?: number
  contentClass?: string
}>(), {
  paddingBottom: 84,
  maxWidth: undefined,
  contentClass: '',
})
</script>

<style scoped>
.inator-page-shell {
  min-width: 0;
  padding: var(--inator-page-padding-top) var(--inator-page-gutter) var(--inator-page-padding-bottom);
}

.inator-page-shell__content {
  display: flex;
  width: 100%;
  max-width: var(--inator-page-content-max-width);
  min-width: 0;
  flex-direction: column;
  gap: var(--inator-page-section-gap);
  margin: 0 auto;
}

@media (max-width: 767px) {
  .inator-page-shell {
    padding-bottom: calc(var(--inator-page-padding-bottom) + env(safe-area-inset-bottom));
  }
}
</style>
