<script setup lang="ts">
import { ref, onMounted } from 'vue'

const props = withDefaults(defineProps<{
  display?: 'full' | 'semver-count'
}>(), {
  display: 'full',
})

const versionInfo = ref('')
const versionFull = ref('')

onMounted(async () => {
  try {
    const res = await fetch('/api/version')
    const v = await res.json()
    if (props.display === 'semver-count') {
      const rawTag = String(v.tag || v.version || 'dev').replace(/^v(?=\d)/, '')
      const tag = rawTag === 'dev' ? rawTag : `v${rawTag}`
      const commits = Number(v.commits_since_tag || 0)
      versionInfo.value = commits > 0 ? `${tag}-${commits}` : tag
      versionFull.value = v.commit && v.commit !== 'unknown' && v.commit !== 'dev' ? String(v.commit) : ''
    } else {
      versionInfo.value = v.full
      versionFull.value = `${v.tag} (${v.commit}) +${v.commits_since_tag} commits`
    }
  } catch {}
})
</script>

<template>
  <div v-if="versionInfo" class="inator-version-footer" :title="versionFull">{{ versionInfo }}</div>
</template>

<style scoped>
.inator-version-footer {
  color: var(--inator-brand-footer-color, #555);
  cursor: default;
  font-size: var(--inator-brand-footer-font-size, 11px);
  line-height: 1.6;
}
</style>
