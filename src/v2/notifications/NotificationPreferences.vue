<template>
  <InlineNotice v-if="failed" tone="error">
    {{ labels.loadFailed }}
    <template #actions>
      <Button size="small" @click="load">{{ labels.retry }}</Button>
    </template>
  </InlineNotice>
  <Loading v-else-if="!prefs" :label="labels.loading" />
  <template v-else>
    <SettingsGroup :title="labels.events">
      <SettingsRow
        v-for="event in prefs.events"
        :key="`${event.key}:${revision}`"
        :label="event.label"
        :description="event.description"
      >
        <span class="ik-notification-prefs__channels" role="group" :aria-label="event.label">
          <Checkbox
            v-for="channel in channels"
            :key="channel.key"
            :model-value="event.channels[channel.key] ?? false"
            :disabled="saving"
            @update:model-value="(on: boolean) => setChannel(event.key, channel.key, on)"
          >
            {{ channel.label }}
          </Checkbox>
        </span>
      </SettingsRow>
    </SettingsGroup>
    <SettingsGroup :title="labels.quietHours">
      <SettingsRow :label="labels.quietHours" :description="quietNote" :control-id="quietId">
        <Toggle :id="quietId" :key="revision" :model-value="quietOn" :disabled="saving" @update:model-value="toggleQuiet" />
      </SettingsRow>
      <SettingsRow v-if="quietOn" :label="labels.between">
        <span class="ik-notification-prefs__window">
          <Select
            class="ik-notification-prefs__time"
            :model-value="clock(prefs.quiet_hours.from)"
            :options="times"
            :disabled="saving"
            :aria-label="labels.from"
            @update:model-value="(value: string | null) => value && setQuiet({ from: value })"
          />
          <span aria-hidden="true">–</span>
          <Select
            class="ik-notification-prefs__time"
            :model-value="clock(prefs.quiet_hours.to)"
            :options="times"
            :disabled="saving"
            :aria-label="labels.to"
            @update:model-value="(value: string | null) => value && setQuiet({ to: value })"
          />
        </span>
      </SettingsRow>
    </SettingsGroup>
    <SettingsGroup v-if="prefs.ntfy" :title="labels.ntfy" class="ik-notification-prefs__ntfy">
      <SettingsRow :label="labels.ntfyTopic" :description="labels.ntfyHow">
        <span class="ik-notification-prefs__topic">
          <code class="ik-notification-prefs__topic-name">{{ prefs.ntfy.topic }}</code>
          <span class="ik-notification-prefs__server">{{ serverHost }}</span>
        </span>
      </SettingsRow>
      <SettingsRow :label="labels.ntfyCheck" :description="ntfyNote" aria-live="polite">
        <span class="ik-notification-prefs__ntfy-actions">
          <Button size="small" :loading="copying" @click="copyTopic">{{ copied ? labels.copied : labels.copy }}</Button>
          <Button size="small" :href="prefs.ntfy.subscribe_url" new-tab>{{ labels.open }}</Button>
          <Button size="small" :loading="testing" @click="sendTest">{{ labels.sendTest }}</Button>
        </span>
      </SettingsRow>
    </SettingsGroup>
  </template>
</template>

<script setup lang="ts">
// Settings → Notifications, the account's part: per event type a checkbox
// per channel this server delivers (In app, Push; a channel it lacks is not
// offered), and quiet hours on the browser's zone, in which only the in-app
// list is told anything. Every change saves at once, as the kit's other
// switches; a refused save puts the old value back and says so. When the
// server has ntfy (backend-kit `NTFY_URL`), the ntfy group shows the
// caller's own topic to subscribe to in the ntfy app, a link to it and
// Send test (`POST {basePath}/ntfy/test`), which says whether it went.
import { computed, onMounted, ref, useId } from 'vue'
import Button from '../components/Button.vue'
import Checkbox from '../components/Checkbox.vue'
import InlineNotice from '../components/InlineNotice.vue'
import Loading from '../components/Loading.vue'
import Select from '../components/Select.vue'
import SettingsGroup from '../components/SettingsGroup.vue'
import SettingsRow from '../components/SettingsRow.vue'
import Toggle from '../components/Toggle.vue'
import { useToast } from '../toast'
import type { NotificationInboxApi } from './inbox'

export interface NotificationPreferencesApi extends NotificationInboxApi {
  put<T>(path: string, json?: unknown): Promise<T>
}

export interface NotificationPrefs {
  events: { key: string, label: string, description: string, channels: Record<string, boolean> }[]
  channels: { key: string, label: string, available: boolean }[]
  quiet_hours: { from: string | null, to: string | null, time_zone: string }
  /** The caller's own ntfy topic; `null` (or absent) when the server has no ntfy. */
  ntfy?: { server: string, topic: string, subscribe_url: string } | null
}

const props = withDefaults(defineProps<{
  api: NotificationPreferencesApi
  basePath?: string
  labels?: Partial<typeof DEFAULT_LABELS>
}>(), {
  basePath: '/notifications',
  labels: () => ({}),
})

const DEFAULT_LABELS = {
  events: 'What you are told about',
  quietHours: 'Quiet hours',
  quietOff: 'Notifications reach your devices at any time.',
  quietOn: 'Push waits until they end; the in-app list is never held.',
  between: 'Between',
  from: 'Quiet from',
  to: 'Quiet until',
  loading: 'Loading the notification settings',
  loadFailed: 'The notification settings could not be loaded.',
  saveFailed: 'The notification settings could not be saved',
  retry: 'Try again',
  ntfy: 'ntfy app',
  ntfyTopic: 'Your topic',
  ntfyHow: 'In the ntfy app, subscribe to this topic on this server. Then tick ntfy above for what it should get.',
  ntfyCheck: 'Check it',
  ntfyIdle: 'Send a test to see it arrive.',
  ntfySent: 'Sent. It should show in the ntfy app now.',
  ntfyFailed: 'ntfy did not take it. Check the subscription, or try again later.',
  copy: 'Copy topic',
  copyFailed: 'The topic could not be copied',
  copied: 'Copied',
  open: 'Open',
  sendTest: 'Send test',
}

const emit = defineEmits<{ saved: [prefs: NotificationPrefs] }>()

const labels = computed(() => ({ ...DEFAULT_LABELS, ...props.labels }))
const toast = useToast()
const prefs = ref<NotificationPrefs | null>(null)
const failed = ref(false)
const saving = ref(false)
const quietId = useId()
// A refused save leaves `prefs` as it was, so Vue would not touch the native
// inputs the click changed: a new revision draws them again from `prefs`.
const revision = ref(0)
const testing = ref(false)
const tested = ref<'sent' | 'failed' | null>(null)
const copying = ref(false)
const copied = ref(false)

const channels = computed(() => prefs.value?.channels.filter(channel => channel.available) ?? [])
const quietOn = computed(() => prefs.value?.quiet_hours.from != null)
const quietNote = computed(() => quietOn.value ? labels.value.quietOn : labels.value.quietOff)
const times = Array.from({ length: 48 }, (_, index) => {
  const value = `${String(Math.floor(index / 2)).padStart(2, '0')}:${index % 2 ? '30' : '00'}`
  return { value, label: value }
})

const serverHost = computed(() => {
  const server = prefs.value?.ntfy?.server ?? ''
  try {
    return new URL(server).host
  } catch {
    return server
  }
})
const ntfyNote = computed(() => {
  if (tested.value === 'sent') return labels.value.ntfySent
  if (tested.value === 'failed') return labels.value.ntfyFailed
  return labels.value.ntfyIdle
})

async function sendTest() {
  testing.value = true
  try {
    const answer = await props.api.post<{ sent: boolean }>(`${props.basePath}/ntfy/test`)
    tested.value = answer?.sent ? 'sent' : 'failed'
  } catch {
    tested.value = 'failed'
  } finally {
    testing.value = false
  }
}

async function copyTopic() {
  const topic = prefs.value?.ntfy?.topic
  if (!topic) return
  copying.value = true
  try {
    await navigator.clipboard.writeText(topic)
    copied.value = true
    setTimeout(() => { copied.value = false }, 2000)
  } catch {
    toast.error(labels.value.copyFailed)
  } finally {
    copying.value = false
  }
}

function clock(value: string | null): string | null {
  return value ? value.slice(0, 5) : null
}

function browserZone(fallback: string): string {
  try {
    return Intl.DateTimeFormat().resolvedOptions().timeZone || fallback
  } catch {
    return fallback
  }
}

async function load() {
  failed.value = false
  try {
    prefs.value = await props.api.get<NotificationPrefs>(`${props.basePath}/preferences`)
  } catch {
    failed.value = true
  }
}
onMounted(load)

async function save(body: Record<string, unknown>) {
  saving.value = true
  try {
    prefs.value = await props.api.put<NotificationPrefs>(`${props.basePath}/preferences`, body)
    emit('saved', prefs.value)
  } catch {
    revision.value += 1
    toast.error(labels.value.saveFailed)
  } finally {
    saving.value = false
  }
}

function setChannel(event: string, channel: string, on: boolean) {
  void save({ events: { [event]: { [channel]: on } } })
}

function toggleQuiet(on: boolean) {
  const zone = prefs.value?.quiet_hours.time_zone ?? 'UTC'
  void save({
    quiet_hours: on
      ? { from: '22:00', to: '07:00', time_zone: browserZone(zone) }
      : { from: null, to: null, time_zone: zone },
  })
}

function setQuiet(change: { from?: string, to?: string }) {
  const quiet = prefs.value?.quiet_hours
  if (!quiet) return
  void save({
    quiet_hours: {
      from: change.from ?? clock(quiet.from),
      to: change.to ?? clock(quiet.to),
      time_zone: quiet.time_zone,
    },
  })
}
</script>

<style scoped>
.ik-notification-prefs__channels {
  display: inline-flex;
  flex-wrap: wrap;
  justify-content: flex-end;
  gap: 4px 16px;
}

.ik-notification-prefs__window {
  display: inline-flex;
  align-items: center;
  gap: 8px;
}

.ik-notification-prefs__topic {
  display: inline-flex;
  flex-direction: column;
  align-items: flex-end;
  gap: 2px;
  min-width: 0;
  max-width: 100%;
}

/* The topic is one long word: it breaks anywhere rather than overflow a phone. */
.ik-notification-prefs__topic-name {
  font-family: var(--ik-font-mono);
  font-size: 13px;
  overflow-wrap: anywhere;
  text-align: end;
}

.ik-notification-prefs__server {
  color: var(--color-text-muted);
  font-size: 12px;
}

.ik-notification-prefs__ntfy-actions {
  display: inline-flex;
  flex-wrap: wrap;
  justify-content: flex-end;
  gap: 8px;
}

/* A time is five characters: the two fields stay side by side on a phone. */
.ik-notification-prefs__time {
  width: 104px;
  flex: none;
}
</style>
