<script setup lang="ts">
import { computed, readonly, ref } from 'vue'
import { PushNotificationsRow, SegmentedPicker, type PushNotifications, type PushSupport } from '@inator/ui-kit/v2'

// The row on a stand-in for usePushNotifications, so each state can be seen
// without a backend: an application passes `usePushNotifications({ api })`.
const state = ref<'off' | 'on' | 'denied' | 'iphone' | 'unsupported'>('off')
const states = [
  { value: 'off', label: 'Off' },
  { value: 'on', label: 'On' },
  { value: 'denied', label: 'Blocked' },
  { value: 'iphone', label: 'iPhone tab' },
  { value: 'unsupported', label: 'No push' },
]
const subscribed = ref(false)
const busy = ref(false)
const permission = computed(() => (state.value === 'denied' ? 'denied' : subscribed.value ? 'granted' : 'default'))
const wait = () => new Promise(resolve => setTimeout(resolve, 600))

const push = computed<PushNotifications>(() => {
  const support: PushSupport = state.value === 'iphone' ? 'needs-home-screen' : state.value === 'unsupported' ? 'unsupported' : 'supported'
  return {
    support,
    permission: readonly(permission),
    subscribed: readonly(subscribed),
    busy: readonly(busy),
    error: readonly(ref(null)),
    async enable() { busy.value = true; await wait(); busy.value = false; subscribed.value = true; state.value = 'on'; return true },
    async disable() { busy.value = true; await wait(); busy.value = false; subscribed.value = false; state.value = 'off'; return true },
    async sync() {},
    async sendTest() { await wait(); return { delivered: 1, failed: 0 } },
  }
})

function pick(value: string) {
  state.value = value as typeof state.value
  subscribed.value = value === 'on'
}
</script>

<template>
  <div class="ex-push">
    <SegmentedPicker :model-value="state" :options="states" aria-label="State" @update:model-value="pick" />
    <PushNotificationsRow :key="state" :push="push" test />
  </div>
</template>

<style>
.ex-push {
  display: grid;
  gap: 14px;
}
</style>
