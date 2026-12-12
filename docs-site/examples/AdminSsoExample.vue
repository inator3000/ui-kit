<script setup lang="ts">
import { onMounted, ref } from 'vue'
import { AdminSsoSettings } from '@inator3000/ui-kit/v2'
import { ssoServer, type SsoDemoState } from './ssoDemo'

// Settings → Registration → Single sign-on over a pretend backend-kit
// `/admin/sso`, in one of its states (`ssoDemo.ts`). `connected` and `hs256`
// press Test as the page opens, so the result is on the card.
const props = defineProps<{ state: SsoDemoState }>()
const routes = ssoServer(props.state)

const panel = ref<InstanceType<typeof AdminSsoSettings> | null>(null)
onMounted(() => {
  if (props.state === 'connected' || props.state === 'hs256') void panel.value?.test()
})
</script>

<template>
  <AdminSsoSettings ref="panel" :routes="routes" />
</template>
