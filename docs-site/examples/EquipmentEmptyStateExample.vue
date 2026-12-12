<script setup lang="ts">
import { ref } from 'vue'
import { EquipmentEmptyState } from '@inator3000/ui-kit/v2'
import { providers } from './equipmentDemo'

// The empty state on its own: the kinds are the installed providers'
// labels, the button emits `add` (the page opens the wizard). Its two
// columns need 540px; narrower than 560px of its own width the glyph goes
// above the words, whatever the viewport.
const pressed = ref(0)
</script>

<template>
  <EquipmentEmptyState :kinds="providers.map(item => item.label)" @add="pressed++" />
  <p v-if="pressed" class="ex-eqempty__out" role="status">add emitted {{ pressed }}×</p>
</template>

<style scoped>
.ex-eqempty__out { margin: 10px 0 0; color: var(--color-text-muted); font-family: var(--ik-font-mono); font-size: 12px; }
</style>
