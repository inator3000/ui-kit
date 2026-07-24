<script setup lang="ts">
import { onMounted, ref } from 'vue'

const version = ref('')

onMounted(async () => {
  try {
    const response = await fetch('/api/version')
    if (!response.ok) return

    const payload: unknown = await response.json()
    if (
      typeof payload === 'object'
      && payload !== null
      && 'version' in payload
      && typeof payload.version === 'string'
    ) {
      version.value = payload.version
    }
  } catch {}
})
</script>

<template>
  <div v-if="version" class="inator-version-footer">{{ version }}</div>
</template>

<style scoped>
.inator-version-footer {
  color: var(--inator-brand-footer-color, #898992);
  cursor: default;
  font-size: var(--inator-brand-footer-font-size, 11px);
  line-height: 1.6;
}
</style>
