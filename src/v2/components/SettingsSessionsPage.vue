<template>
  <div class="ik-settings-general ik-settings-sessions">
    <SettingsHeadParts :title="title">
      <template #description>Where your account is signed in. Signing a session out ends it at once: that browser has to sign in again.</template>
    </SettingsHeadParts>

    <InlineNotice v-if="loadError && !sessions" class="ik-settings-sessions__notice" tone="error" :message="loadError">
      <template #actions><Button size="small" :loading="loading" @click="load()">Try again</Button></template>
    </InlineNotice>
    <Loading v-else-if="!sessions" class="ik-settings-sessions__loading" compact label="Loading sessions" />
    <SettingsGroup v-else title="Signed in" :count="sessions.length" :description="others.length ? undefined : 'No other sessions: your account is signed in only on this device.'">
      <template #actions>
        <Button size="small" variant="quiet" tone="danger" :disabled="!others.length || pendingAll" :loading="pendingAll" @click="signOutOthers">Sign out all other sessions</Button>
      </template>
      <SettingsRow v-for="session in sessions" :key="session.id" :label="deviceLabel(session)" :class="{ 'ik-settings-sessions__row--current': session.current }">
        <template #icon><component :is="deviceIcon(session)" /></template>
        <template #label>
          <span v-cut-title class="ik-settings-sessions__label">{{ deviceLabel(session) }}</span>
        </template>
        <template v-if="session.current || signIn(session)" #description>
          <span class="ik-settings-sessions__chips">
            <ToneChip v-if="session.current" class="ik-settings-sessions__this" tone="brand" compact>This device</ToneChip>
            <ToneChip v-if="signIn(session)" class="ik-settings-sessions__method" compact :title="signIn(session)!.title">{{ signIn(session)!.label }}</ToneChip>
          </span>
        </template>
        <template #meta>
          <span v-cut-title class="ik-settings-sessions__seen"><template v-if="session.ip_address">{{ session.ip_address }} · </template><span :title="exact(session.last_active_at)">{{ activeLabel(session) }}</span></span>
          <span class="ik-settings-sessions__since" :title="exact(session.created_at)">Signed in {{ fullDate(session.created_at) }}</span>
        </template>
        <Button size="small" variant="quiet" tone="danger" :loading="pending.has(session.id)" :disabled="pending.has(session.id) || pendingAll" :aria-label="`Sign out ${deviceLabel(session)}${session.current ? ' (this device)' : ''}`" @click="signOut(session)">Sign out</Button>
      </SettingsRow>
    </SettingsGroup>
  </div>
</template>

<script setup lang="ts">
// Settings → Security → Sessions over backend-kit's `/auth/sessions`
// (2.10.0+; `createKitRoutes().sessions`): where the account is signed in.
// One row per live session, this device first with its chip, then by last
// activity. Every row has the same four lines at every width, whatever its
// text: the device's name (cut with an ellipsis), its chips ("This device",
// then how it signed in; no line when it has neither), "address · last
// active", then "Signed in <date>"; Sign out in a column at the row's end.
// The lines say: the browser and system ("Firefox on Linux", "Unknown device" for
// a session the server could not describe), the address, when it was last
// active ("Active now" within the access token's ten minutes) and when it
// signed in, with how it signed in as a chip under the device's name ("Password", or
// the single sign-on provider's name: backend-kit 2.11+; none when the server
// does not say). Sign out on a row ends that session at once; on this device's
// row it asks first, then emits `signedOut` (the application forgets its
// tokens and goes to its sign-in page: the server already expired the
// cookie). "Sign out all other sessions" asks first, naming how many. What
// fails is said where it failed: a list that could not load in a notice with
// Try again (never "no sessions"), a sign-out in a toast, the row kept.
import { computed, onMounted, ref, shallowRef } from 'vue'
import type { KitBrowserSession, KitSessionRoutes } from '../credentials/sessions'
import { requestFailureMessage } from '../api/errors'
import { useConfirmAction } from '../confirm'
import { vCutTitle } from '../cutTitle'
import { icons, navIcons } from '../icons/icons'
import { ago, exact, fullDate } from '../settings/when'
import { useToast } from '../toast'
import Button from './Button.vue'
import InlineNotice from './InlineNotice.vue'
import Loading from './Loading.vue'
import SettingsGroup from './SettingsGroup.vue'
import SettingsHeadParts from './SettingsHeadParts.vue'
import SettingsRow from './SettingsRow.vue'
import ToneChip from './ToneChip.vue'

const props = withDefaults(defineProps<{
  routes: KitSessionRoutes
  title?: string
}>(), { title: 'Sessions' })
const emit = defineEmits<{ signedOut: [] }>()

const confirm = useConfirmAction()
const toast = useToast()
const sessions = shallowRef<KitBrowserSession[] | null>(null)
const loading = ref(false)
const loadError = ref('')
const pending = ref(new Set<string>())
const pendingAll = ref(false)

const others = computed(() => (sessions.value ?? []).filter(session => !session.current))

const MINUTE = 60_000
// A session refreshes its access token every ten minutes while it is in use.
const ACTIVE_NOW = 15 * MINUTE

function ordered(list: readonly KitBrowserSession[]): KitBrowserSession[] {
  return [...list].sort((a, b) => Number(b.current) - Number(a.current) || Date.parse(b.last_active_at) - Date.parse(a.last_active_at))
}

async function load() {
  loading.value = true
  loadError.value = ''
  try {
    sessions.value = ordered(await props.routes.list())
  } catch (error) {
    loadError.value = requestFailureMessage(error, 'Couldn’t load your sessions')
  } finally {
    loading.value = false
  }
}
onMounted(load)

function deviceLabel(session: KitBrowserSession): string {
  if (session.browser && session.os) return `${session.browser} on ${session.os}`
  return session.browser || session.os || 'Unknown device'
}

// How the session signed in, when the server recorded it; anything else
// (an older session, a server without it, a method this page does not know)
// shows nothing rather than "Unknown".
function signIn(session: KitBrowserSession): { label: string, title: string } | null {
  if (session.auth_method === 'password') return { label: 'Password', title: 'Signed in with a password' }
  if (session.auth_method === 'sso') {
    // backend-kit's default login button label is "SSO" itself: no name.
    const provider = session.auth_provider?.trim()
    return provider && provider.toLowerCase() !== 'sso'
      ? { label: provider, title: `Signed in with single sign-on (${provider})` }
      : { label: 'SSO', title: 'Signed in with single sign-on' }
  }
  return null
}

function deviceIcon(session: KitBrowserSession) {
  if (session.device === 'mobile' || session.device === 'tablet') return icons.phone
  if (session.device === 'desktop') return icons.monitor
  return navIcons.sessions
}

function activeLabel(session: KitBrowserSession, now = Date.now()): string {
  const since = now - Date.parse(session.last_active_at)
  if (!(since >= 0) || since < ACTIVE_NOW) return 'Active now'
  if (since < 60 * MINUTE) return `Active ${Math.floor(since / MINUTE)} min ago`
  if (since < 24 * 60 * MINUTE) return `Active ${Math.floor(since / (60 * MINUTE))} h ago`
  return `Active ${ago(session.last_active_at, now)}`
}

function setPending(id: string, on: boolean) {
  const next = new Set(pending.value)
  if (on) next.add(id)
  else next.delete(id)
  pending.value = next
}

async function signOut(session: KitBrowserSession) {
  if (session.current) {
    const sure = await confirm({
      title: 'Sign out of this device?',
      content: 'This browser is signed out at once and has to sign in again.',
      confirmLabel: 'Sign out',
      tone: 'warning',
    })
    if (!sure) return
  }
  setPending(session.id, true)
  try {
    await props.routes.revoke(session)
  } catch (error) {
    toast.error(requestFailureMessage(error, 'Couldn’t sign that session out'))
    return
  } finally {
    setPending(session.id, false)
  }
  sessions.value = (sessions.value ?? []).filter(one => one.id !== session.id)
  if (session.current) emit('signedOut')
  else toast.success(`${deviceLabel(session)} signed out`)
}

async function signOutOthers() {
  const count = others.value.length
  if (!count) return
  const sure = await confirm({
    title: 'Sign out all other sessions?',
    content: `${count === 1 ? '1 other session is' : `${count} other sessions are`} signed out at once and ${count === 1 ? 'has' : 'have'} to sign in again. This device stays signed in.`,
    confirmLabel: 'Sign out all',
    tone: 'danger',
  })
  if (!sure) return
  pendingAll.value = true
  try {
    const { revoked } = await props.routes.revokeOthers()
    sessions.value = (sessions.value ?? []).filter(one => one.current)
    toast.success(revoked === 1 ? '1 session signed out' : `${revoked} sessions signed out`)
  } catch (error) {
    toast.error(requestFailureMessage(error, 'Couldn’t sign the other sessions out'))
  } finally {
    pendingAll.value = false
  }
}
</script>

<style>
/* The fixed shape of a row: one line each, never wrapping into the next. */
.ik-settings-sessions__label {
  display: block;
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
}

.ik-settings-sessions .ik-settings-row__description {
  max-width: none;
  margin-top: 5px;
}

.ik-settings-sessions__chips {
  display: flex;
  align-items: center;
  gap: 6px;
  min-width: 0;
}

.ik-settings-sessions__this {
  flex: none;
}

/* A provider's name can be long: cut short, the chips stay on their line. */
.ik-settings-sessions__method {
  min-width: 0;
  max-inline-size: 20ch;
}

.ik-settings-sessions .ik-settings-row__meta {
  display: grid;
  gap: 2px;
  margin-top: 5px;
}

.ik-settings-sessions__seen,
.ik-settings-sessions__since {
  min-width: 0;
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
}

/* "Sign out all other sessions" stays whole: on a narrow screen it goes under
   the title, still at the head's end. */
.ik-settings-sessions .ik-settings-group__head {
  flex-wrap: wrap;
  row-gap: 6px;
}

.ik-settings-sessions__notice,
.ik-settings-sessions__loading {
  margin-block: 12px;
}
</style>
