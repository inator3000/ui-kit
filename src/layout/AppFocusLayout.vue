<script setup lang="ts">
import { viewportHeightStyle } from './useAppContentLayout'
</script>

<template>
  <!-- MOBILE immersive route content -->
  <main class="ak-app-mobile-focus" :style="viewportHeightStyle">
    <div class="ak-app-mobile-focus__content">
      <slot />
    </div>
  </main>
</template>
