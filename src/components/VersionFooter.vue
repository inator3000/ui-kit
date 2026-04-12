<script setup lang="ts">
import { ref, onMounted } from 'vue'

const versionInfo = ref('')
const versionFull = ref('')

onMounted(async () => {
  try {
    const res = await fetch('/api/version')
    const v = await res.json()
    versionInfo.value = v.full
    versionFull.value = `${v.tag} (${v.commit}) +${v.commits_since_tag} commits`
  } catch {}
})
</script>

<template>
  <div v-if="versionInfo" :title="versionFull" style="cursor: default">{{ versionInfo }}</div>
</template>
