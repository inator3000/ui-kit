<template>
  <component
    :is="as"
    class="inator-page-card"
    :class="{
      'inator-page-card--flush': flush,
      'inator-page-card--interactive': interactive,
    }"
    :style="padding === undefined ? undefined : { '--inator-page-card-padding': `${padding}px` }"
  >
    <slot />
  </component>
</template>

<script setup lang="ts">
withDefaults(defineProps<{
  as?: string
  padding?: number
  flush?: boolean
  interactive?: boolean
}>(), {
  as: 'section',
  padding: undefined,
  flush: false,
  interactive: false,
})
</script>

<style scoped>
.inator-page-card {
  min-width: 0;
  padding: var(--inator-page-card-padding, 14px);
  overflow: hidden;
  border: 1px solid var(--inator-page-card-border);
  border-radius: var(--inator-page-card-radius);
  background: var(--inator-page-card-background);
}

.inator-page-card--flush {
  padding: 0;
}

.inator-page-card--interactive {
  transition: border-color .15s ease, background .15s ease, transform .15s ease;
}
</style>
