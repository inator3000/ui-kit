<template>
  <SettingsRow class="ik-push-row" :label="text.label" :control-id="inputId">
    <template #description>
      <span :id="descriptionId">{{ note }}</span>
      <span v-if="test && push.subscribed.value" class="ik-push-row__test">
        <Button size="small" variant="quiet" :loading="testing" :disabled="push.busy.value" @click="sendTest">
          {{ text.test }}
        </Button>
        <span v-if="tested" class="ik-push-row__tested" role="status">{{ tested }}</span>
      </span>
    </template>
    <Toggle
      :id="inputId"
      :model-value="push.subscribed.value"
      :disabled="locked"
      :aria-describedby="descriptionId"
      @update:model-value="change"
    />
  </SettingsRow>
</template>

<script setup lang="ts">
// The settings row that turns a device's notifications on and off: a
// `SettingsRow` whose switch is driven by `usePushNotifications`, so in a
// `SettingsGroup` it is one of the rows, on their inset, with no surface of
// its own. The note says why the switch cannot move where it cannot (no Web
// Push here, an iPhone tab that must be added to the Home Screen first, a
// permission the browser blocked) and shows the last failure; it describes
// the switch. Texts are English unless `labels` overrides them. A test
// notification belongs to `PushDeviceList`, whose rows each have Send test,
// this device's too; the deprecated `test` still adds the old button under
// the note until 3.0.
import { computed, ref, useId } from 'vue'
import Button from './Button.vue'
import SettingsRow from './SettingsRow.vue'
import Toggle from './Toggle.vue'
import type { PushNotifications } from '../composables/usePushNotifications'

export interface PushNotificationsRowLabels {
  label: string
  on: string
  off: string
  unsupported: string
  needsHomeScreen: string
  denied: string
  /** @deprecated since 2.33.0, with `test`: `PushDeviceList` sends tests. Removed in 3.0. */
  test: string
  /** @deprecated since 2.33.0, with `test`. Removed in 3.0. */
  testSent: string
  /** @deprecated since 2.33.0, with `test`. Removed in 3.0. */
  testNotDelivered: string
}

const DEFAULT_LABELS: PushNotificationsRowLabels = {
  label: 'Notifications on this device',
  on: 'Each browser and phone you use is turned on separately.',
  off: 'Each browser and phone you use is turned on separately.',
  unsupported: 'This browser cannot receive notifications.',
  needsHomeScreen: 'On iPhone and iPad, add the app to the Home Screen (Share → Add to Home Screen) and open it from there.',
  denied: 'Notifications are blocked for this site. Allow them in the browser or system settings.',
  test: 'Send a test',
  testSent: 'Sent. It should arrive in a moment.',
  testNotDelivered: 'The push service did not take the test notification.',
}

const props = withDefaults(defineProps<{
  push: PushNotifications
  labels?: Partial<PushNotificationsRowLabels>
  /**
   * @deprecated since 2.33.0: `PushDeviceList` has Send test in every row,
   * this device's included, so the row offers none. Still works; removed in 3.0.
   */
  test?: boolean
}>(), {
  labels: () => ({}),
  test: false,
})

const text = computed(() => ({ ...DEFAULT_LABELS, ...props.labels }))
const inputId = useId()
const descriptionId = useId()
const testing = ref(false)
const tested = ref('')

const locked = computed(() => props.push.busy.value
  || props.push.support !== 'supported'
  || props.push.permission.value === 'denied')

const note = computed(() => {
  const push = props.push
  if (push.support === 'needs-home-screen') return text.value.needsHomeScreen
  if (push.support === 'unsupported') return text.value.unsupported
  if (push.permission.value === 'denied') return text.value.denied
  if (push.error.value) return push.error.value
  return push.subscribed.value ? text.value.on : text.value.off
})

async function change(on: boolean) {
  tested.value = ''
  if (on) await props.push.enable()
  else await props.push.disable()
}

async function sendTest() {
  testing.value = true
  tested.value = ''
  try {
    const report = await props.push.sendTest()
    if (report) tested.value = report.delivered > 0 ? text.value.testSent : text.value.testNotDelivered
  } finally {
    testing.value = false
  }
}
</script>

<style>
.ik-push-row__test {
  display: flex;
  align-items: center;
  gap: 10px;
  min-width: 0;
  margin-top: 8px;
}

.ik-push-row__tested {
  color: var(--color-text-dim);
  font-size: 11px;
  line-height: 1.4;
}
</style>
