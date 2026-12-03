<template>
  <InlineNotice v-if="failed" tone="error">
    {{ labels.loadFailed }}
    <template #actions>
      <Button size="small" @click="load">{{ labels.retry }}</Button>
    </template>
  </InlineNotice>
  <Loading v-else-if="!prefs" :label="labels.loading" />
  <template v-else>
    <SettingsGroup :title="labels.events" :description="pausedNote ?? undefined" class="ik-notification-prefs__events">
      <SettingsRow
        v-if="prefs.events.length && channels.length"
        :key="`all:${revision}`"
        class="ik-notification-prefs__head ik-notification-prefs__row"
        :label="labels.all"
      >
        <span class="ik-notification-prefs__heads" role="group" :aria-label="labels.all">
          <span v-for="channel in channels" :key="channel.key" class="ik-notification-prefs__column">
            <span class="ik-notification-prefs__name">
              <span>{{ channelName(channel) }}</span>
              <InfoTip v-if="channelHint(channel)" class="ik-notification-prefs__about" :aria-label="fill(labels.about, { channel: channelName(channel) })">
                <template #trigger><Icon name="info" :size="13" /></template>
                {{ channelHint(channel) }}
              </InfoTip>
            </span>
            <Checkbox
              :model-value="columnState(channel.key) === 'on'"
              :indeterminate="columnState(channel.key) === 'mixed'"
              :disabled="channelDisabled(channel.key)"
              :aria-label="fill(labels.allVia, { channel: channelName(channel) })"
              @update:model-value="(on: boolean) => setColumn(channel.key, on)"
            />
          </span>
        </span>
      </SettingsRow>
      <SettingsRow
        v-for="event in prefs.events"
        :key="`${event.key}:${revision}`"
        class="ik-notification-prefs__row"
        :label="event.label"
        :description="event.description"
      >
        <span class="ik-notification-prefs__channels" role="group" :aria-label="event.label">
          <span v-for="channel in channels" :key="channel.key" class="ik-notification-prefs__column">
            <Checkbox
              :model-value="event.channels[channel.key] ?? false"
              :disabled="channelDisabled(channel.key)"
              :aria-label="fill(labels.eventVia, { event: event.label, channel: channelName(channel) })"
              @update:model-value="(on: boolean) => setChannel(event.key, channel.key, on)"
            />
          </span>
        </span>
      </SettingsRow>
    </SettingsGroup>
    <SettingsGroup v-if="prefs.daily" :title="labels.daily" class="ik-notification-prefs__daily">
      <SettingsRow :label="labels.dailyTime" :control-id="dailyId">
        <template #description>
          <template v-if="labels.dailyDescription">{{ labels.dailyDescription }}</template>
          <span class="ik-notification-prefs__zone">
            {{ zoneText(prefs.daily.time_zone) }}<template v-if="zoneHref"> · <a :href="zoneHref" @click="followZone">{{ labels.zoneChange }}</a></template>
          </span>
        </template>
        <Select
          :id="dailyId"
          class="ik-notification-prefs__time"
          :model-value="dailyAt"
          :options="dailyTimes"
          :disabled="saving"
          :aria-label="labels.dailyTime"
          @update:model-value="pickDaily"
        />
      </SettingsRow>
    </SettingsGroup>
    <SettingsGroup :title="labels.quietHours">
      <SettingsRow :label="labels.quietHours" :control-id="quietId">
        <template #description>
          {{ quietNote }}
          <span class="ik-notification-prefs__zone">
            {{ zoneText(prefs.quiet_hours.time_zone) }}<template v-if="quietZoneHref"> · <a :href="quietZoneHref" @click="followZone">{{ labels.zoneChange }}</a></template>
          </span>
        </template>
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
      <SettingsRow :label="labels.ntfyTopic" :description="labels.ntfyHow" :control-id="topicId" layout="stacked">
        <span class="ik-notification-prefs__topic">
          <TextInput
            :id="topicId"
            v-model="topicDraft"
            class="ik-notification-prefs__topic-input"
            type="url"
            inputmode="url"
            autocomplete="off"
            mono
            :maxlength="NTFY_URL_MAX_LENGTH"
            :placeholder="labels.ntfyPlaceholder"
            :disabled="ntfyBusy"
          />
          <Button size="small" :disabled="ntfyBusy" @click="generateTopic">{{ labels.generate }}</Button>
        </span>
      </SettingsRow>
      <SettingsRow :label="labels.ntfyToken" :description="tokenNote" :control-id="tokenId" layout="stacked">
        <span class="ik-notification-prefs__topic">
          <TextInput
            :id="tokenId"
            v-model="tokenDraft"
            class="ik-notification-prefs__topic-input"
            type="password"
            autocomplete="new-password"
            mono
            :maxlength="NTFY_TOKEN_MAX_LENGTH"
            :placeholder="prefs.ntfy.token_set ? labels.tokenSet : labels.tokenOptional"
            :disabled="ntfyBusy || !topicDraft.trim()"
          />
          <Button v-if="prefs.ntfy.token_set" size="small" variant="quiet" tone="danger" :disabled="ntfyBusy" @click="removeToken">{{ labels.removeToken }}</Button>
        </span>
      </SettingsRow>
      <SettingsRow :label="labels.ntfyCheck" :description="ntfyNote" aria-live="polite">
        <span class="ik-notification-prefs__ntfy-actions">
          <Button size="small" variant="primary" :loading="ntfySaving" :disabled="!ntfyDirty || testing" @click="saveNtfy">{{ labels.save }}</Button>
          <Button v-if="ntfyUrl && !ntfyDirty" size="small" variant="quiet" :href="ntfyUrl" new-tab>{{ labels.open }}</Button>
          <Button size="small" variant="quiet" :loading="testing" :disabled="!topicDraft.trim() || ntfySaving" @click="sendTest">{{ labels.sendTest }}</Button>
        </span>
      </SettingsRow>
    </SettingsGroup>
  </template>
</template>

<script setup lang="ts">
// Settings → Notifications, the account's part: a table of the event types
// against the channels this server delivers (a channel it lacks is not
// offered), and quiet hours on the zone the server holds them by, in
// which only the in-app list is told anything. The table's first row heads its columns, App, Push
// and ntfy (`channelInbox`, `channelPush`, `channelNtfy`; another channel
// by the server's name), each with an ⓘ saying where it goes and an All box
// for the column: on when every event has the channel, off when none does,
// mixed (a dash, `aria-checked` "mixed") when some do. All on a mixed or
// empty column turns every event on, on a full one off, in one save. The
// rows' boxes are bare, each named "<event> via <channel>" (`eventVia`);
// the columns keep one width, so on a 360px phone they still fit beside
// the names. Every change saves at once, as the kit's other
// switches; a refused save puts the old value back and says so. Where the
// application has ntfy, the ntfy group takes the user's own topic URL
// (`https://ntfy.sh/…` or their server; Generate fills a random ntfy.sh
// topic) and an optional access token, which the server never answers: it
// shows only that one is set. Those two fields save with Save; Send test
// (`POST {basePath}/ntfy/test`) saves them first and says whether it went.
// Without a topic URL the ntfy boxes above are off.
//
// Inside quiet hours a line under the events' heading names the delivered
// channels ticked anywhere: "Push and ntfy: Paused until 07:00 · quiet
// hours" (the window's end on its zone, in `locale`); the in-app list is
// never held, so never named. The end and the next start are the server's
// (`quiet_hours.active_until` / `next_start`, the rule its delivery worker
// holds them by): at either the page asks for the preferences again.
//
// Where the application sends daily notices (the server answers `daily`,
// backend-kit ≥ 2.27), a "Time of the day's notices" row picks their time,
// 00:00 to 23:30 in half hours (a time saved off that grid stays listed),
// and saves it at once. Its description is the application's
// (`labels.dailyDescription`: what comes at that time). Under it, and under
// quiet hours, "Times in <zone> · change in Preferences": the zone the
// server says it uses (the account's Preferences zone), linked to the
// Preferences' Time zone (`settingsLink('preferences', 'time-zone')` under
// `settingsBasePath`; `zoneLink: null` leaves the link out). Quiet hours'
// line links there only from a server that holds them on that zone
// (backend-kit ≥ 2.27, which answers `daily`, null or not).
import { formatTime } from '../datetime/format'
import { knownTimeZone } from '../datetime/preferences'
import { computed, inject, onBeforeUnmount, onMounted, ref, useId, watch } from 'vue'
import { routerKey } from 'vue-router'
import { settingsLink } from '../components/settingsDialog'
import Button from '../components/Button.vue'
import Checkbox from '../components/Checkbox.vue'
import Icon from '../components/Icon.vue'
import InfoTip from '../components/InfoTip.vue'
import InlineNotice from '../components/InlineNotice.vue'
import Loading from '../components/Loading.vue'
import Select from '../components/Select.vue'
import SettingsGroup from '../components/SettingsGroup.vue'
import SettingsRow from '../components/SettingsRow.vue'
import TextInput from '../components/TextInput.vue'
import Toggle from '../components/Toggle.vue'
import { useToast } from '../toast'
import type { NotificationInboxApi } from './inbox'
import { NTFY_TOKEN_MAX_LENGTH, NTFY_URL_MAX_LENGTH, generateNtfyTopicUrl } from './ntfy'

export interface NotificationPreferencesApi extends NotificationInboxApi {
  put<T>(path: string, json?: unknown): Promise<T>
}

export interface NotificationPrefs {
  events: { key: string, label: string, description: string, channels: Record<string, boolean> }[]
  channels: { key: string, label: string, available: boolean }[]
  quiet_hours: {
    from: string | null
    to: string | null
    time_zone: string
    /** When the window push and ntfy now wait in ends (UTC ISO); `null` outside one. backend-kit ≥ 2.6. */
    active_until?: string | null
    /** When the next window begins (UTC ISO); `null` without quiet hours. backend-kit ≥ 2.6. */
    next_start?: string | null
  }
  /**
   * The caller's ntfy topic URL (`null`: none, so no ntfy for them) and
   * whether an access token is set; the token itself never comes back.
   * `null` (or absent) when the application has no ntfy.
   */
  ntfy?: { url: string | null, token_set: boolean } | null
  /**
   * The time of the day's notices (`HH:MM[:SS]`, on `time_zone`, the
   * account's Preferences zone). `null` (or absent): the application sends
   * none, and the row is not shown. backend-kit ≥ 2.27.
   */
  daily?: { send_at: string, time_zone: string } | null
}

const props = withDefaults(defineProps<{
  api: NotificationPreferencesApi
  basePath?: string
  labels?: Partial<typeof DEFAULT_LABELS>
  /** BCP 47 locale the quiet hours' end is written in. Default: the browser's. */
  locale?: string
  /** The settings' base path the zone line links under. */
  settingsBasePath?: string
  /** Where "change in Preferences" goes; `null` leaves the link out. Default: the Preferences' Time zone. */
  zoneLink?: string | null
}>(), {
  basePath: '/notifications',
  labels: () => ({}),
  settingsBasePath: '/settings',
  zoneLink: undefined,
})

const DEFAULT_LABELS = {
  events: 'What you are told about',
  /** The table's head row, with the All box of each column. */
  all: 'All events',
  /** A column's All box: `{channel}` its head ("All events via Push"). */
  allVia: 'All events via {channel}',
  /** A row's box: `{event}` the event's name, `{channel}` the column's head. */
  eventVia: '{event} via {channel}',
  /** A column head's ⓘ. */
  about: 'About {channel}',
  channelInbox: 'App',
  channelInboxHint: 'The bell in this app.',
  channelPush: 'Push',
  channelPushHint: 'The browsers and phones listed under Devices.',
  channelNtfy: 'ntfy',
  channelNtfyHint: 'Your own ntfy topic, set below.',
  /** The daily notices' group (only where the server answers `daily`). */
  daily: 'Daily notices',
  dailyTime: "Time of the day's notices",
  /** The application's words for what comes at that time. */
  dailyDescription: '',
  /** The zone line under the daily time and quiet hours: `{zone}` the server's zone. */
  zoneLine: 'Times in {zone}',
  zoneChange: 'change in Preferences',
  quietHours: 'Quiet hours',
  /** Quiet hours' line, off and on alike (so the row keeps its height): what they hold back. */
  quietOff: 'Push waits until they end; the in-app list is never held.',
  quietOn: 'Push waits until they end; the in-app list is never held.',
  /** Under the events' heading inside quiet hours: `{channels}` the held ones ticked ("Push and ntfy"), `{time}` when they end. */
  pausedUntil: '{channels}: Paused until {time} · quiet hours',
  between: 'Between',
  from: 'Quiet from',
  to: 'Quiet until',
  loading: 'Loading the notification settings',
  loadFailed: 'The notification settings could not be loaded.',
  saveFailed: 'The notification settings could not be saved',
  retry: 'Try again',
  ntfy: 'ntfy app',
  ntfyTopic: 'ntfy topic URL',
  ntfyHow: 'Subscribe to this topic in the ntfy app, then tick ntfy above for what it should get. No server of your own? Generate a topic on ntfy.sh.',
  ntfyPlaceholder: 'https://ntfy.sh/your-topic',
  generate: 'Generate topic',
  ntfyToken: 'Access token',
  tokenOptional: 'Optional',
  tokenSet: 'Set',
  tokenNoteEmpty: 'Only for a server with access control.',
  tokenNoteSet: 'Set. Type a new one to replace it.',
  removeToken: 'Remove token',
  ntfyCheck: 'Check it',
  ntfyIdle: 'Send a test to see it arrive.',
  ntfyUnsaved: 'Save to use this topic.',
  ntfySaved: 'Saved.',
  ntfySaveFailed: 'The ntfy settings could not be saved.',
  ntfySent: 'Sent. It should show in the ntfy app now.',
  ntfyFailed: 'ntfy did not take it. Check the topic and the token, or try again later.',
  save: 'Save',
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
const testError = ref<string | null>(null)
const topicId = useId()
const tokenId = useId()
const topicDraft = ref('')
const tokenDraft = ref('')
const ntfySaving = ref(false)
const ntfyStatus = ref<'saved' | 'refused' | null>(null)
const ntfyRefusal = ref('')

const channels = computed(() => prefs.value?.channels.filter(channel => channel.available) ?? [])
// The channels quiet hours hold; the in-app list is not one of them.
const DELIVERED = new Set(['push', 'ntfy'])
const now = ref(Date.now())
const pausedUntil = computed(() => {
  const at = instant(prefs.value?.quiet_hours.active_until)
  return at !== null && at > now.value ? at : null
})
// The held channels this server delivers that some event has ticked (ntfy
// only with a topic URL, as its boxes).
const pausedChannels = computed(() => channels.value
  .filter(channel => DELIVERED.has(channel.key) && (channel.key !== 'ntfy' || ntfyUrl.value))
  .filter(channel => prefs.value?.events.some(event => event.channels[channel.key]))
  .map(channelName))
const pausedNote = computed(() => {
  const at = pausedUntil.value
  if (at === null || !prefs.value || !pausedChannels.value.length) return null
  return labels.value.pausedUntil
    .replace('{channels}', listOf(pausedChannels.value))
    .replace('{time}', clockAt(at, prefs.value.quiet_hours.time_zone))
})
const quietOn = computed(() => prefs.value?.quiet_hours.from != null)
const quietNote = computed(() => quietOn.value ? labels.value.quietOn : labels.value.quietOff)
const times = Array.from({ length: 48 }, (_, index) => {
  const value = `${String(Math.floor(index / 2)).padStart(2, '0')}:${index % 2 ? '30' : '00'}`
  return { value, label: value }
})
const dailyId = useId()
const dailyAt = computed(() => clock(prefs.value?.daily?.send_at ?? null))
// The half hours, and a time saved off them (an older page's 07:15) in its place.
const dailyTimes = computed(() => {
  const at = dailyAt.value
  if (!at || times.some(time => time.value === at)) return times
  return [...times, { value: at, label: at }].sort((a, b) => a.value.localeCompare(b.value))
})
const router = inject(routerKey, null)
const zoneHref = computed(() => {
  if (props.zoneLink === null) return null
  const to = props.zoneLink ?? settingsLink('preferences', 'time-zone', props.settingsBasePath)
  return router ? router.resolve(to).href : to
})

// Quiet hours are held on the Preferences zone from backend-kit 2.27, the
// first to answer `daily` at all (null without daily notices); before it on
// the zone saved with them, which Preferences does not change: no link then.
const quietZoneHref = computed(() => (prefs.value && 'daily' in prefs.value ? zoneHref.value : null))

// "Times in America/New York": the zone's name as people write it.
function zoneText(zone: string): string {
  return labels.value.zoneLine.replace('{zone}', zone.replaceAll('_', ' '))
}

// In an application the link opens Preferences without a reload; modified
// and middle clicks are the browser's.
function followZone(event: MouseEvent) {
  if (!router || event.defaultPrevented || event.button !== 0 || event.metaKey || event.ctrlKey || event.shiftKey || event.altKey) return
  event.preventDefault()
  void router.push(props.zoneLink ?? settingsLink('preferences', 'time-zone', props.settingsBasePath))
}

function pickDaily(value: string | null) {
  if (value && value !== dailyAt.value) void save({ daily: { send_at: value } })
}

const ntfyUrl = computed(() => prefs.value?.ntfy?.url ?? null)
const ntfyDirty = computed(() => topicDraft.value.trim() !== (ntfyUrl.value ?? '') || tokenDraft.value !== '')
const ntfyBusy = computed(() => ntfySaving.value || testing.value)
const tokenNote = computed(() => prefs.value?.ntfy?.token_set ? labels.value.tokenNoteSet : labels.value.tokenNoteEmpty)
const ntfyNote = computed(() => {
  if (ntfyStatus.value === 'refused') return ntfyRefusal.value
  if (tested.value === 'sent') return labels.value.ntfySent
  if (tested.value === 'failed') {
    return testError.value ? `${labels.value.ntfyFailed} (${testError.value})` : labels.value.ntfyFailed
  }
  if (ntfyDirty.value) return labels.value.ntfyUnsaved
  if (ntfyStatus.value === 'saved') return labels.value.ntfySaved
  return labels.value.ntfyIdle
})

watch(ntfyUrl, url => { topicDraft.value = url ?? '' }, { immediate: true })
watch([topicDraft, tokenDraft], () => {
  if (ntfyStatus.value === 'refused') ntfyStatus.value = null
  tested.value = null
})

function generateTopic() {
  topicDraft.value = generateNtfyTopicUrl()
}

// The server's sentence for a refused URL or token (a 400 names the rule,
// never the value), else the kit's own.
function refusal(error: unknown): string {
  const failure = error as { status?: number, detail?: unknown } | null
  return failure?.status === 400 && typeof failure.detail === 'string' && failure.detail
    ? failure.detail
    : labels.value.ntfySaveFailed
}

async function writeNtfy(change: { url: string | null, token?: string | null }): Promise<boolean> {
  ntfySaving.value = true
  try {
    prefs.value = await putPreferences({ ntfy: change })
    tokenDraft.value = ''
    ntfyStatus.value = 'saved'
    emit('saved', prefs.value)
    return true
  } catch (error) {
    ntfyRefusal.value = refusal(error)
    ntfyStatus.value = 'refused'
    return false
  } finally {
    ntfySaving.value = false
  }
}

function saveNtfy(): Promise<boolean> {
  const url = topicDraft.value.trim() || null
  const change: { url: string | null, token?: string } = { url }
  if (url && tokenDraft.value) change.token = tokenDraft.value
  return writeNtfy(change)
}

function removeToken() {
  void writeNtfy({ url: ntfyUrl.value, token: null })
}

async function sendTest() {
  if (ntfyDirty.value && !(await saveNtfy())) return
  testing.value = true
  testError.value = null
  try {
    const answer = await props.api.post<{ sent: boolean, error?: string | null }>(`${props.basePath}/ntfy/test`)
    tested.value = answer?.sent ? 'sent' : 'failed'
    testError.value = answer?.sent ? null : answer?.error ?? null
  } catch {
    tested.value = 'failed'
  } finally {
    testing.value = false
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

// Every save of the page (and the read again at a quiet hours boundary)
// goes out after the one before it has answered:
// each answer replaces the whole of `prefs`, so an older one arriving last
// would put back what a later save changed (the ntfy URL above all).
let queue: Promise<unknown> = Promise.resolve()
function queued<T>(call: () => Promise<T>): Promise<T> {
  const next = queue.then(call)
  queue = next.catch(() => undefined)
  return next
}
function putPreferences(body: Record<string, unknown>): Promise<NotificationPrefs> {
  return queued(() => props.api.put<NotificationPrefs>(`${props.basePath}/preferences`, body))
}

function instant(iso: string | null | undefined): number | null {
  if (!iso) return null
  const at = Date.parse(iso)
  return Number.isFinite(at) ? at : null
}

function listOf(names: string[]): string {
  try {
    return new Intl.ListFormat(props.locale, { type: 'conjunction' }).format(names)
  } catch {
    return names.join(', ')
  }
}

// "07:00" / "7:00 AM": the end on the quiet hours' own zone, in the page's
// time preference (Settings → Account → Preferences).
function clockAt(at: number, zone: string): string {
  return formatTime(at, { locale: props.locale, timeZone: knownTimeZone(zone) ?? undefined })
}

// At the window's end or the next start the page asks again; the answer
// sets the next one. A boundary the server has not reached yet (its clock
// behind the browser's) is asked about again a little later.
const LONGEST_TIMER = 2 ** 31 - 1
let boundary: ReturnType<typeof setTimeout> | undefined
let unmounted = false
function planBoundary() {
  clearTimeout(boundary)
  boundary = undefined
  const quiet = prefs.value?.quiet_hours
  const ats = [instant(quiet?.active_until), instant(quiet?.next_start)].filter((at): at is number => at !== null)
  if (unmounted || !ats.length) return
  const wait = Math.min(...ats) - Date.now()
  boundary = setTimeout(atBoundary, wait > 0 ? Math.min(wait + 500, LONGEST_TIMER) : 30_000)
}
async function atBoundary() {
  boundary = undefined
  now.value = Date.now()
  try {
    // Behind any save on its way, so its answer is not put back.
    const answer = await queued(() => props.api.get<NotificationPrefs>(`${props.basePath}/preferences`))
    if (!unmounted) prefs.value = answer
  } catch {
    // The note still goes at the window's end; the page asks again when reopened.
  }
}
watch(prefs, () => {
  now.value = Date.now()
  planBoundary()
})
onBeforeUnmount(() => {
  unmounted = true
  clearTimeout(boundary)
})


async function save(body: Record<string, unknown>) {
  saving.value = true
  try {
    prefs.value = await putPreferences(body)
    emit('saved', prefs.value)
  } catch {
    revision.value += 1
    toast.error(labels.value.saveFailed)
  } finally {
    saving.value = false
  }
}

type Channel = NotificationPrefs['channels'][number]

// The column heads: the kit's short names for the channels it knows, the
// server's for another; an ⓘ only where the kit can say where it goes.
function channelName(channel: Channel): string {
  const names: Record<string, string> = { inbox: labels.value.channelInbox, push: labels.value.channelPush, ntfy: labels.value.channelNtfy }
  return names[channel.key] ?? channel.label
}

function channelHint(channel: Channel): string {
  const hints: Record<string, string> = { inbox: labels.value.channelInboxHint, push: labels.value.channelPushHint, ntfy: labels.value.channelNtfyHint }
  return hints[channel.key] ?? ''
}

function fill(template: string, values: Record<string, string>): string {
  return template.replace(/\{(\w+)\}/g, (whole, name: string) => values[name] ?? whole)
}

function channelDisabled(channel: string): boolean {
  return saving.value || (channel === 'ntfy' && !ntfyUrl.value)
}

function columnState(channel: string): 'on' | 'off' | 'mixed' {
  const events = prefs.value?.events ?? []
  const on = events.filter(event => event.channels[channel]).length
  return on === 0 ? 'off' : on === events.length ? 'on' : 'mixed'
}

function setChannel(event: string, channel: string, on: boolean) {
  void save({ events: { [event]: { [channel]: on } } })
}

// All: every event of the column, in one save. A click on a mixed box
// ticks it (the browser's own rule), so mixed turns the column on.
function setColumn(channel: string, on: boolean) {
  const events = prefs.value?.events ?? []
  void save({ events: Object.fromEntries(events.map(event => [event.key, { [channel]: on }])) })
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
/* The table's columns: one width in every row, so the rows' boxes stand
   under their head and its All box; narrow enough that three fit beside
   the names on a 360px phone. */
.ik-notification-prefs__events {
  --ik-notification-column: 52px;
}

.ik-notification-prefs__channels,
.ik-notification-prefs__heads {
  display: inline-flex;
  flex-wrap: nowrap;
  justify-content: flex-end;
  gap: 4px;
}

.ik-notification-prefs__column {
  display: flex;
  flex: none;
  flex-direction: column;
  align-items: center;
  gap: 6px;
  width: var(--ik-notification-column);
}

/* A bare box is hit on its whole cell, not its 16px square: the column's
   width, 24px tall, 44px on a touch screen (the kit's touch size). */
.ik-notification-prefs__column > .ik-check {
  align-self: stretch;
  min-height: 24px;
}

@media (pointer: coarse) {
  .ik-notification-prefs__column > .ik-check {
    min-height: 44px;
  }

  /* The ⓘ: hit 8px past its glyph at the sides and 10px above, 5px below,
     where the All box's cell begins (that cell comes later in the page, so
     it is drawn, and hit, over anything of the ⓘ that would reach it). */
  .ik-notification-prefs__about :deep(.ik-info-tip__trigger) {
    position: relative;
  }

  .ik-notification-prefs__about :deep(.ik-info-tip__trigger)::after {
    position: absolute;
    inset: -10px -8px -5px;
    content: '';
  }
}

/* A row of the table is lit, as a list row is (its underlay, the kit's
   row hover fill), under the pointer or while the keyboard is on one of
   its boxes, so the eye can follow it to its boxes. Only a real pointer
   hovers: a touch screen keeps `:hover` on the row a finger last pressed. */
@media (hover: hover) and (pointer: fine) {
  .ik-notification-prefs__row:hover::before {
    background: var(--ik-row-hover);
  }
}

.ik-notification-prefs__row:has(:focus-visible)::before {
  background: var(--ik-row-hover);
}

/* The head row: its name ("All events") on the line of the All boxes, under
   the column heads. */
.ik-notification-prefs__head :deep(.ik-row__main) {
  align-items: end;
}

.ik-notification-prefs__head :deep(.ik-settings-row__label) {
  color: var(--color-text-muted);
  font-size: 13px;
}

.ik-notification-prefs__name {
  display: inline-flex;
  align-items: center;
  gap: 2px;
  color: var(--color-text-muted);
  font-size: 12px;
  font-weight: 600;
  line-height: 1.2;
  white-space: nowrap;
}

.ik-notification-prefs__about {
  display: inline-flex;
  color: var(--color-text-dim);
}

@media (max-width: 480px) {
  .ik-notification-prefs__events {
    --ik-notification-column: 46px;
  }
}

.ik-notification-prefs__window {
  display: inline-flex;
  align-items: center;
  gap: 8px;
}

.ik-notification-prefs__topic {
  display: flex;
  align-items: center;
  gap: 8px;
  min-width: 0;
}

/* A topic URL is one long word: the field takes the row, the button keeps its words. */
.ik-notification-prefs__topic-input {
  flex: 1 1 auto;
  min-width: 0;
}

.ik-notification-prefs__topic > :deep(.ik-button) {
  flex: none;
}

.ik-notification-prefs__ntfy-actions {
  display: inline-flex;
  flex-wrap: wrap;
  justify-content: flex-end;
  gap: 8px;
}

/* The zone on a line of its own under the row's words. */
.ik-notification-prefs__zone {
  display: block;
}

/* A time is five characters: the two fields stay side by side on a phone. */
.ik-notification-prefs__time {
  width: 104px;
  flex: none;
}
</style>
