<template>
  <div ref="root" class="ik-push-devices">
    <SettingsGroup :title="text.title" :count="devices?.length || undefined" :aria-busy="loading || undefined">
      <template v-if="ordered.length" #default>
        <SettingsRow
          v-for="device in ordered"
          :key="device.id"
          class="ik-push-devices__row"
          :label="nameOf(device)"
          :layout="narrow || editing === device.id ? 'stacked' : 'inline'"
          :data-device-id="device.id"
        >
          <template #label>
            <span class="ik-push-devices__name">
              <span class="ik-push-devices__name-text">{{ nameOf(device) }}</span>
              <ToneChip v-if="isThisDevice(device)" compact tone="brand">{{ text.thisDevice }}</ToneChip>
            </span>
          </template>
          <template #description>
            <span :title="exactTimes(device)">{{ meta(device) }}</span>
            <span v-if="statusOf[device.id]" class="ik-push-devices__status" role="status">{{ statusOf[device.id] }}</span>
          </template>
          <template #control>
            <form
              v-if="editing === device.id"
              class="ik-push-devices__rename"
              @submit.prevent="saveName(device)"
              @keydown.esc.stop.prevent="cancelRename"
            >
              <TextInput
                ref="nameInput"
                v-model="draft"
                size="small"
                :aria-label="text.nameLabel"
                :maxlength="MAX_NAME_LENGTH"
                autocomplete="off"
                :disabled="busy === device.id"
              />
              <Button size="small" variant="soft" type="submit" :loading="busy === device.id">{{ text.save }}</Button>
              <Button size="small" variant="quiet" :disabled="busy === device.id" @click="cancelRename">{{ text.cancel }}</Button>
            </form>
            <span v-else class="ik-push-devices__actions">
              <Button
                size="small"
                variant="quiet"
                icon-only
                :aria-label="fill(text.renameLabel, nameOf(device))"
                :title="text.rename"
                :disabled="busy !== null"
                @click="startRename(device)"
              >
                <template #icon><Icon name="edit" /></template>
              </Button>
              <Button
                v-if="test"
                size="small"
                variant="quiet"
                :loading="busy === `test:${device.id}`"
                :disabled="busy !== null"
                @click="sendTest(device)"
              >
                {{ text.test }}
              </Button>
              <Button
                size="small"
                variant="quiet"
                tone="danger"
                :loading="busy === `remove:${device.id}`"
                :disabled="busy !== null"
                @click="remove(device)"
              >
                {{ text.remove }}
              </Button>
            </span>
          </template>
        </SettingsRow>
      </template>
      <template v-if="!ordered.length" #empty>
        <span role="status">{{ !push.devices ? text.unavailable : loadError || (loading ? text.loading : text.empty) }}</span>
        <Button v-if="loadError" class="ik-push-devices__retry" size="small" variant="quiet" @click="refresh">{{ text.retry }}</Button>
      </template>
    </SettingsGroup>
    <InlineNotice v-if="actionError" class="ik-push-devices__error" tone="error">{{ actionError }}</InlineNotice>
  </div>
</template>

<script setup lang="ts">
// The user's devices that get notifications, under `PushNotificationsRow`:
// a `SettingsGroup` with a row per push subscription, named by what the
// browser called itself when it subscribed ("Chrome · Android") until the
// user renames it (the pencil), with when it was added and last sent to,
// and "This device" on the browser the page is open in. Each row has Send
// test (to that device alone; `test`, on by default) and Remove, quiet and
// in the danger tone. Remove on another device asks first and stops sending
// to it whether or not it is online (its page does not subscribe it again
// on its next visit); on this device it turns notifications off, as the
// switch does. A device the push service reports gone is pruned by the
// backend and leaves the list. Texts are English unless `labels` overrides
// them; `{name}` and `{when}` are filled in. The `push` it is given is made
// with `usePushNotifications({ devices: true })` (backend-kit 2.9.0+), so the
// devices are named and a removed one stays off.
import { computed, nextTick, onBeforeUnmount, onMounted, ref, watch } from 'vue'
import { confirmAction } from '../confirm'
import { formatDateTime, formatRelative, todayKey } from '../datetime/format'
import { preferredTimeZone } from '../datetime/preferences'
import { requestFailureMessage } from '../api/errors'
import type { PushDevice, PushNotifications } from '../composables/usePushNotifications'
import Button from './Button.vue'
import Icon from './Icon.vue'
import InlineNotice from './InlineNotice.vue'
import SettingsGroup from './SettingsGroup.vue'
import SettingsRow from './SettingsRow.vue'
import TextInput from './TextInput.vue'
import ToneChip from './ToneChip.vue'

export interface PushDeviceListLabels {
  title: string
  thisDevice: string
  unnamed: string
  added: string
  lastSent: string
  neverSent: string
  test: string
  testSent: string
  testNotDelivered: string
  rename: string
  renameLabel: string
  nameLabel: string
  save: string
  cancel: string
  remove: string
  removeTitle: string
  removeContent: string
  loading: string
  empty: string
  retry: string
  failed: string
  unavailable: string
}

const DEFAULT_LABELS: PushDeviceListLabels = {
  title: 'Devices',
  thisDevice: 'This device',
  unnamed: 'Unknown browser',
  added: 'Added {when}',
  lastSent: 'last sent {when}',
  neverSent: 'nothing sent yet',
  test: 'Send test',
  testSent: 'Sent.',
  testNotDelivered: 'The push service did not take it.',
  rename: 'Rename',
  renameLabel: 'Rename {name}',
  nameLabel: 'Device name',
  save: 'Save',
  cancel: 'Cancel',
  remove: 'Remove',
  removeTitle: 'Remove {name}?',
  removeContent: 'It stops getting notifications, even if it is offline now. Turning notifications on there adds it again.',
  loading: 'Loading the devices…',
  empty: 'No device gets notifications yet.',
  retry: 'Try again',
  failed: 'The devices could not be changed.',
  unavailable: 'The device list is not available here.',
}
// backend-kit's MAX_DEVICE_NAME_LENGTH.
const MAX_NAME_LENGTH = 64
// Below this width of the list the buttons go under the name: three of
// them beside it would squeeze the name to a word a line.
const STACK_BELOW_PX = 520

const props = withDefaults(defineProps<{
  push: PushNotifications
  labels?: Partial<PushDeviceListLabels>
  test?: boolean
  /** The language of "3 days ago". Default `en`, as the labels. */
  locale?: string
}>(), {
  labels: () => ({}),
  test: true,
  locale: 'en',
})

const text = computed(() => ({ ...DEFAULT_LABELS, ...props.labels }))
const root = ref<HTMLElement | null>(null)
const narrow = ref(false)
let resizing: ResizeObserver | null = null
const devices = ref<PushDevice[] | null>(null)
const loading = ref(false)
const loadError = ref('')
const actionError = ref('')
const busy = ref<string | null>(null)
const editing = ref<string | null>(null)
const draft = ref('')
const nameInput = ref<{ focus(): void, select(): void }[] | null>(null)
const statusOf = ref<Record<string, string>>({})
let loads = 0

const fill = (template: string, name: string, when = '') => template.replace('{name}', name).replace('{when}', when)
const nameOf = (device: PushDevice) => device.name || text.value.unnamed
const isThisDevice = (device: PushDevice) => Boolean(props.push.deviceHash.value) && device.endpoint_sha256 === props.push.deviceHash.value

// This device first, then the newest.
const ordered = computed(() => [...(devices.value ?? [])].sort((a, b) => Number(isThisDevice(b)) - Number(isThisDevice(a))))

function day(value: string): string {
  // A calendar day on the page's clock: "today", "yesterday", "3 days ago".
  return formatRelative(todayKey(new Date(value), preferredTimeZone()), { locale: props.locale })
}

function meta(device: PushDevice): string {
  const added = fill(text.value.added, '', day(device.created_at))
  const sent = device.last_sent_at ? fill(text.value.lastSent, '', day(device.last_sent_at)) : text.value.neverSent
  return `${added} · ${sent}`
}

function exactTimes(device: PushDevice): string {
  return [device.created_at, device.last_sent_at].filter((value): value is string => Boolean(value)).map(value => formatDateTime(value)).join(' · ')
}

function failure(error: unknown): string {
  return requestFailureMessage(error, text.value.failed)
}

async function refresh() {
  // Without `devices` a removed device's page would subscribe it again on
  // its next visit (no `resume`): a Remove that undoes itself. No list then.
  if (!props.push.devices) return
  const load = ++loads
  loading.value = true
  loadError.value = ''
  try {
    const listed = await props.push.listDevices()
    if (load === loads) devices.value = listed
  } catch (error) {
    if (load === loads) loadError.value = failure(error)
  } finally {
    if (load === loads) loading.value = false
  }
}

async function act(key: string, work: () => Promise<void>) {
  busy.value = key
  actionError.value = ''
  try {
    await work()
  } catch (error) {
    actionError.value = failure(error)
  } finally {
    busy.value = null
  }
}

async function startRename(device: PushDevice) {
  editing.value = device.id
  draft.value = device.name ?? ''
  actionError.value = ''
  await nextTick()
  nameInput.value?.[0]?.focus()
  nameInput.value?.[0]?.select()
}

function cancelRename() {
  editing.value = null
}

function saveName(device: PushDevice) {
  const name = draft.value.trim()
  if (!name || name === device.name) {
    editing.value = null
    return
  }
  return act(device.id, async () => {
    const renamed = await props.push.renameDevice(device.id, name)
    devices.value = (devices.value ?? []).map(item => (item.id === renamed.id ? renamed : item))
    editing.value = null
  })
}

function sendTest(device: PushDevice) {
  statusOf.value = { ...statusOf.value, [device.id]: '' }
  return act(`test:${device.id}`, async () => {
    const report = await props.push.sendTestTo(device.id)
    statusOf.value = { ...statusOf.value, [device.id]: report.delivered > 0 ? text.value.testSent : text.value.testNotDelivered }
    await refresh()
  })
}

async function remove(device: PushDevice) {
  const own = isThisDevice(device)
  if (!own) {
    const name = nameOf(device)
    const confirmed = await confirmAction({
      title: fill(text.value.removeTitle, name),
      content: text.value.removeContent,
      confirmLabel: text.value.remove,
      tone: 'danger',
    })
    if (!confirmed) return
  }
  await act(`remove:${device.id}`, async () => {
    // This device goes off as the switch turns it off; its error is the switch's note.
    if (!(await props.push.removeDevice(device))) return
    devices.value = (devices.value ?? []).filter(item => item.id !== device.id)
    if (!own) await refresh()
  })
}

onMounted(() => {
  if (!props.push.devices) console.warn('PushDeviceList needs usePushNotifications({ devices: true }) (backend-kit 2.9.0+)')
  void refresh()
  const element = root.value
  if (!element) return
  narrow.value = element.clientWidth > 0 && element.clientWidth < STACK_BELOW_PX
  if (typeof ResizeObserver === 'undefined') return
  resizing = new ResizeObserver(([entry]) => { narrow.value = entry.contentRect.width < STACK_BELOW_PX })
  resizing.observe(element)
})
onBeforeUnmount(() => resizing?.disconnect())
// The switch turned this device on or off, or the page found its subscription.
watch(() => [props.push.subscribed.value, props.push.deviceHash.value], () => { void refresh() })

defineExpose({ refresh })
</script>

<style>
.ik-push-devices__name {
  display: inline-flex;
  align-items: center;
  flex-wrap: wrap;
  gap: 6px 8px;
  min-width: 0;
}

.ik-push-devices__name-text {
  min-width: 0;
  overflow-wrap: anywhere;
}

.ik-push-devices__status {
  margin-left: 8px;
  color: var(--color-text-dim);
}

.ik-push-devices__actions,
.ik-push-devices__rename {
  display: flex;
  align-items: center;
  flex-wrap: wrap;
  gap: 4px;
}

.ik-push-devices__rename .ik-input {
  flex: 1 1 180px;
  min-width: 0;
}

.ik-push-devices__retry {
  margin-left: 8px;
}

.ik-push-devices__error {
  margin-top: 8px;
}
</style>
