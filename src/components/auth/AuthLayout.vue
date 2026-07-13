<!--
  AuthLayout.vue — shared full-page auth stage.

  Keeps login/register pages visually identical across *inator3000 apps:
  neutral app background, centered AuthCard slot, BrandFooter pinned at bottom.
-->
<template>
  <div class="stage">
    <div class="card-wrap">
      <slot />
      <footer class="brand-footer-wrap">
        <BrandFooter />
      </footer>
    </div>
  </div>
</template>

<script setup lang="ts">
import BrandFooter from '../BrandFooter.vue'
</script>

<style scoped>
.stage {
  position: relative;
  min-height: 100vh;
  width: 100%;
  background: var(--color-bg, #18181c);
  overflow: hidden;
}
.card-wrap {
  position: relative;
  display: grid;
  place-items: center;
  min-height: 100vh;
  padding: 32px;
}
.brand-footer-wrap {
  position: absolute;
  bottom: 24px;
  left: 0;
  right: 0;
  text-align: center;
}

@media (max-height: 700px) {
  .stage {
    overflow-y: auto;
  }

  .card-wrap {
    min-height: auto;
    padding: 24px 32px 16px;
  }

  .brand-footer-wrap {
    position: static;
    padding: 0 24px 16px;
  }
}
</style>
