<script setup lang="ts">
import { computed, readonly, ref } from 'vue'
import { PushDeviceList, PushNotificationsRow, SegmentedPicker, SettingsGroup, type PushDevice, type PushNotifications, type PushSupport } from '@inator/ui-kit/v2'

// The row on a stand-in for usePushNotifications, so each state can be seen
// without a backend: an application passes `usePushNotifications({ api, devices: true })`.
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
const DAY = 86_400_000
const THIS_DEVICE = 'this-device'
const ago = (ms: number) => new Date(Date.now() - ms).toISOString()
// The user's other devices; this one joins the list while its switch is on.
const others = ref<PushDevice[]>([
  { id: 'laptop', name: 'Firefox · Linux', created_at: ago(40 * DAY), last_sent_at: ago(2 * DAY), endpoint_sha256: 'laptop' },
  { id: 'tablet', name: 'Kitchen tablet', created_at: ago(9 * DAY), last_sent_at: null, endpoint_sha256: 'tablet' },
])
const here: PushDevice = { id: THIS_DEVICE, name: 'Chrome · Android', created_at: ago(3 * DAY), last_sent_at: ago(5 * 60_000), endpoint_sha256: THIS_DEVICE }
const deviceHash = computed(() => (subscribed.value ? THIS_DEVICE : null))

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
    devices: true,
    deviceHash: readonly(deviceHash),
    async listDevices() { return [...(subscribed.value ? [here] : []), ...others.value] },
    async renameDevice(id, name) {
      await wait()
      const device = id === THIS_DEVICE ? here : others.value.find(item => item.id === id)!
      device.name = name
      return { ...device }
    },
    async removeDevice(device) {
      if (device.id === THIS_DEVICE) return this.disable()
      await wait()
      others.value = others.value.filter(item => item.id !== device.id)
      return true
    },
    async sendTestTo() { await wait(); return { delivered: 1, failed: 0 } },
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
    <SettingsGroup title="This device">
      <PushNotificationsRow :key="state" :push="push" test />
    </SettingsGroup>
    <PushDeviceList :key="`devices-${state}`" :push="push" />
  </div>
</template>

<style>
.ex-push {
  display: grid;
  gap: 14px;
}
</style>
