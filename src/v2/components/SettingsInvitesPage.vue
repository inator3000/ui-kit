<template>
  <section class="ik-settings-list ik-settings-invites" :class="{ 'ik-settings-list--select': selecting, 'ik-settings-list--empty': !l.found.value.length }" :style="{ '--ik-settings-invites-code-chars': String(codeChars) }" :aria-label="title" @keydown.esc="onEscape">
    <SettingsHeadParts :title="title">
      <template v-if="mayCreate" #actions><SettingsGroupAction @click="manager.openCreate()">+ New invite</SettingsGroupAction></template>
      <template #description>One-time codes that let someone sign up.</template>
    </SettingsHeadParts>

    <div class="ik-settings-list__tools">
      <div class="ik-settings-list__tools-row" role="toolbar" aria-label="Search, filter and select">
        <SearchInput v-model="l.query.value" class="ik-settings-list__search" size="small" placeholder="Search note, user or code" aria-label="Search note, user or code" clearable />
        <SettingsListTools ref="selectTools" :selecting="selecting" :count="l.sel.pickedItems.value.length" :empty="!l.sel.pickable.value.length" @toggle="toggleSelecting" @clear="l.sel.pickAll(false)">
          <SegmentedPicker v-model="l.segment.value" class="ik-settings-list__status" :options="l.segments.value" :count-digits="l.digits.value" size="small" fit="content" aria-label="Status" />
          <template #bulk>
            <Button size="small" variant="primary" tone="danger" :disabled="!bulk.count" @click="removePicked"><span class="ik-settings-list__twin" data-label="Remove 888">{{ bulk.count ? bulk.label : 'Revoke 0' }}</span></Button>
          </template>
        </SettingsListTools>
      </div>
    </div>

    <div class="ik-settings-list__scroll">
      <InlineNotice v-if="manager.loadError.value" class="ik-settings-list__notice" tone="error" :message="manager.loadError.value">
        <template #actions><Button size="small" :loading="manager.loading.value" @click="manager.load()">Try again</Button></template>
      </InlineNotice>
      <table class="ik-settings-list-table ik-settings-invites-table">
        <caption class="ik-settings-list__sr">Invites, newest first</caption>
        <colgroup>
          <col v-if="selecting" class="ik-settings-list-table__c-check">
          <col>
          <col v-if="!phone" class="ik-settings-invites-table__c-code">
          <col class="ik-settings-invites-table__c-state">
          <col class="ik-settings-list-table__c-menu">
        </colgroup>
        <thead>
          <tr>
            <th v-if="selecting" scope="col" class="ik-settings-list-table__check">
              <Checkbox :model-value="l.sel.allPicked.value" :indeterminate="l.sel.somePicked.value" :disabled="!l.sel.pickable.value.length" aria-label="Select all found" @update:model-value="l.sel.pickAll($event)" />
            </th>
            <th scope="col">Note</th>
            <th v-if="!phone" scope="col">Code</th>
            <th scope="col">Status</th>
            <th scope="col"><span class="ik-settings-list__sr">Actions</span></th>
          </tr>
        </thead>
        <tbody @focusin="l.onFocusRow">
          <template v-for="row in l.shown.value" :key="row.id">
            <tr
              class="ik-settings-list-table__row"
              :class="{ 'ik-settings-list-table__row--on': l.sel.picked.value.has(row.id), 'ik-settings-list-table__row--open': open === row.id }"
              :data-row-id="row.id"
              tabindex="0"
              :aria-expanded="selecting ? undefined : open === row.id"
              :aria-controls="open === row.id ? detailId(row) : undefined"
              @mousedown="$event.shiftKey && $event.preventDefault()"
              @click="onRow($event, row)"
              @keydown.enter.space.self.prevent="onRowKey(row)"
              @pointerdown="press(row, $event)"
              @pointerup="unpress"
              @pointerleave="unpress"
              @pointercancel="unpress"
            >
              <td v-if="selecting" class="ik-settings-list-table__check" @click.capture="shift = $event.shiftKey">
                <Checkbox
                  :model-value="l.sel.picked.value.has(row.id)"
                  :disabled="!l.sel.canPick(row)"
                  :aria-label="l.sel.canPick(row) ? `Select ${noteOf(row.invite)}` : `${noteOf(row.invite)}: used, nothing to do`"
                  :title="l.sel.canPick(row) ? undefined : 'Used: nothing to revoke or delete'"
                  @update:model-value="l.sel.pick(row, $event, shift)"
                />
              </td>
              <td class="ik-settings-list-table__name" :class="{ 'ik-settings-invites-table__name--quiet': !row.invite.note }">
                <span class="ik-settings-list-status" :class="`ik-settings-list-status--${look(row.invite)}`" role="img" :aria-label="statusTitle(row.invite)" :title="statusTitle(row.invite)">
                  <svg viewBox="0 0 10 10" aria-hidden="true">
                    <path v-if="row.invite.status === 'redeemed'" d="M2 5.3l2 2 4-4.3" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round" />
                    <circle v-else cx="5" cy="5" r="4" fill="currentColor" />
                  </svg>
                </span><span class="ik-settings-list-table__label" :title="noteOf(row.invite)">{{ noteOf(row.invite) }}</span>
                <span v-if="phone" class="ik-settings-list-table__sub">{{ maskedOf(row.invite) }}</span>
              </td>
              <td v-if="!phone" class="ik-settings-list-table__id">{{ maskedOf(row.invite) }}</td>
              <td class="ik-settings-list-table__date ik-settings-invites-table__state" :title="statusTitle(row.invite)">{{ state(row.invite) }}</td>
              <td class="ik-settings-list-table__menu" @click.stop>
                <ActionMenu v-if="menuOf(row).length" class="ik-row-action" :options="menuOf(row)" variant="quiet" size="small" aria-label="Invite actions" />
              </td>
            </tr>
            <tr v-if="open === row.id" :id="detailId(row)" class="ik-settings-list-detail">
              <td :colspan="(phone ? 3 : 4) + (selecting ? 1 : 0)">
                <div class="ik-settings-list-detail__info">
                  <p class="ik-settings-list-detail__name">{{ noteOf(row.invite) }}</p>
                  <p class="ik-settings-list-detail__meta">
                    <span class="ik-settings-invites-detail__code">{{ maskedOf(row.invite) }}</span><span>created {{ fullDate(row.invite.created) }}<template v-if="row.invite.created_by"> by {{ row.invite.created_by }}</template></span>
                    <span v-if="row.invite.status === 'unused'">expires {{ fullDate(row.invite.expires) }}</span>
                    <span v-else-if="row.invite.status === 'expired'">expired {{ fullDate(row.invite.expires) }}<template v-if="removedAfterDays">, removed {{ fullDate(removedOn(row.invite)) }}</template></span>
                    <span v-else-if="row.invite.status === 'revoked'">revoked<template v-if="row.invite.revoked_at"> {{ fullDate(row.invite.revoked_at) }}</template></span>
                    <span v-if="row.invite.status === 'redeemed'">redeemed as {{ row.invite.redeemed_as || 'someone' }} {{ fullDate(row.invite.redeemed_at) }} ({{ ago(row.invite.redeemed_at) }})</span>
                  </p>
                </div>
              </td>
            </tr>
          </template>
        </tbody>
      </table>
      <Loading v-if="manager.loading.value && !manager.invites.value.length" class="ik-settings-list__empty" compact label="Loading invites" />
      <EmptyState v-else-if="!l.found.value.length && !manager.loadError.value" class="ik-settings-list__empty" compact :title="l.query.value.trim() ? `No invites match '${l.query.value.trim()}'` : `No ${l.segment.value === 'all' ? '' : `${l.segment.value} `}invites`" />
      <AutoLoadMore class="ik-settings-list__more" :pager="l.pager" :ahead-px="120" label="Load more" />
    </div>
    <footer class="ik-settings-list__foot"><span class="ik-settings-list__order">Newest first</span><Loading v-if="l.pager.loadingMore" class="ik-settings-list__loading" compact aria-hidden="true" /></footer>

    <GenerateInviteModal v-if="mayCreate && manager.createOpen.value" :loading="manager.creating.value" :error="manager.createError.value ?? ''" @close="manager.closeCreate()" @submit="payload => void manager.create(payload)" />
    <InviteRevealModal v-if="manager.reveal.value" :code="manager.reveal.value.code" :meta="revealMeta(manager.reveal.value)" :base-url="baseUrl" :shown-once="Boolean(codePrefix)" @close="manager.closeReveal()" />
  </section>
</template>

<script setup lang="ts">
// Settings → Account → Invites over an `InviteManager` (`useInviteManager`,
// the application's routes). The settings list: search a note, who made or
// redeemed it, or the code's last four; Active (unused, not expired) /
// Expired (unused, past it) / Used (redeemed) / All, each counting what the
// search finds; newest first. The code whole, or, when the server keeps
// only its hash (`codePrefix`, the row's `hint`), its whole shape with the
// last four: `THING-••••-••••-M2QD`, never cut (`maskCode` for an older
// shape). Status says when it runs out, who used it, or since when it is
// expired; a click opens its details. The ⋮: Revoke an active one, Delete an
// expired one; a used one has none and cannot be picked. Select → Revoke N,
// Delete N, Remove N for a mix, after one question. "+ New invite" opens the
// kit's dialog and shows the code once. What fails is said where it failed,
// from the manager's errors: a list that could not load in a notice with Try
// again (not an empty list), a create in the dialog, which stays open, a
// revoke in a toast.
//
// `settings` (backend-kit's `GET /invites/settings`, `createKitRoutes`'
// `inviteSettings`) is read as the page opens and again each time "+ New
// invite" opens the dialog: whether this account may create invites. The
// dialog asks for no lifetime (the server's INVITE_TTL_DAYS); the reveal
// says when the new code expires. A revoked invite reads "revoked" (in
// All); one deleted after it expired leaves the list (`revoked_at` from
// backend-kit 1.12 tells the two apart), never "expired today".
import { computed, onMounted, ref, useTemplateRef, watch } from 'vue'
import type { KitInviteSettings } from '../credentials/admin'
import type { InviteManager } from '../composables/useCredentialManager'
import { useConfirmAction } from '../confirm'
import { useMediaQuery } from '../composables/useMediaQuery'
import type { CredentialExpiryPreset, InviteListItem, InviteRevealMeta } from '../credentials/types'
import { useSelectionMode } from '../settings/useSelectionMode'
import { useSettingsList } from '../settings/useSettingsList'
import { ago, fullDate, shortDay } from '../settings/when'
import { useToast } from '../toast'
import ActionMenu from './ActionMenu.vue'
import type { ActionMenuOption } from './actionMenu'
import AutoLoadMore from './AutoLoadMore.vue'
import Button from './Button.vue'
import Checkbox from './Checkbox.vue'
import EmptyState from './EmptyState.vue'
import GenerateInviteModal from './GenerateInviteModal.vue'
import InlineNotice from './InlineNotice.vue'
import InviteRevealModal from './InviteRevealModal.vue'
import Loading from './Loading.vue'
import SearchInput from './SearchInput.vue'
import SegmentedPicker from './SegmentedPicker.vue'
import SettingsGroupAction from './SettingsGroupAction.vue'
import SettingsHeadParts from './SettingsHeadParts.vue'
import SettingsListTools from './SettingsListTools.vue'
import '../styles/settings-list.css'

const props = withDefaults(defineProps<{
  manager: InviteManager
  /** The sign-up page's origin: a revealed code's link. */
  baseUrl?: string
  /** The codes' prefix when the server keeps only their hash (`THING`): rows show `THING-••••-••••-<hint>`. */
  codePrefix?: string
  /** A code's masked shape when the application's differ (an older kit's `WI-••Q2-M4`). */
  maskCode?: (invite: InviteListItem) => string | null
  /** Days an expired invite stays before it goes by itself (its details say when); 0 for none. */
  removedAfterDays?: number
  canCreate?: boolean
  /** @deprecated Ignored: the server's INVITE_TTL_DAYS is the lifetime. Removed in 2.0. */
  presetExpiries?: readonly CredentialExpiryPreset[]
  /** @deprecated Ignored: the server's INVITE_TTL_DAYS is the lifetime. Removed in 2.0. */
  defaultExpiry?: string
  title?: string
  /** backend-kit's `GET /invites/settings`: may this account create invites. */
  settings?: () => Promise<KitInviteSettings>
}>(), { baseUrl: '', codePrefix: '', maskCode: undefined, removedAfterDays: 30, canCreate: true, presetExpiries: undefined, defaultExpiry: undefined, title: 'Invites', settings: undefined })

// The admin's word, read as the page opens and as the dialog opens.
const serverSettings = ref<KitInviteSettings | null>(null)
async function readSettings() {
  if (!props.settings) return
  try {
    serverSettings.value = await props.settings()
  } catch {
    // The page's own props stand; the server refuses what it does not allow.
  }
}
onMounted(() => { void readSettings() })
watch(() => props.manager.createOpen.value, (opened) => { if (opened) void readSettings() })
const mayCreate = computed(() => props.canCreate && serverSettings.value?.can_create !== false)
// The reveal says when the code stops working: the created invite's own
// `expires` (the server's lifetime), when the adapter's meta does not.
function revealMeta(reveal: { code: string, meta: InviteRevealMeta }): InviteRevealMeta {
  if (reveal.meta.expires !== undefined) return reveal.meta
  const created = props.manager.invites.value.find(invite => invite.code === reveal.code)
  return created?.expires === undefined ? reveal.meta : { ...reveal.meta, expires: created.expires }
}

const phone = useMediaQuery('(max-width: 767px)')
const toast = useToast()
const confirm = useConfirmAction()
onMounted(() => { if (!props.manager.invites.value.length) void props.manager.load() })

const DAY = 86_400_000
// A row: the invite under an id (its own, or its code).
// Deleted, not revoked: an expired invite whose Delete came after it expired. It leaves the list.
const deleted = (invite: InviteListItem) => invite.status === 'revoked' && !!invite.revoked_at && !!invite.expires && Date.parse(invite.revoked_at) >= Date.parse(invite.expires)
const rows = computed(() => props.manager.invites.value.filter(invite => !deleted(invite)).map(invite => ({ id: invite.id ?? invite.code, invite })))
type Row = (typeof rows.value)[number]
const noteOf = (invite: InviteListItem) => invite.note || 'No note'
const maskedOf = (invite: InviteListItem) => props.maskCode?.(invite) ?? (invite.code || `${props.codePrefix || 'INVITE'}-••••-••••-${invite.hint ?? '????'}`)
// The Code column as wide as the whole masked code (the prefix and 15), never cut.
const codeChars = computed(() => Math.max((props.codePrefix || 'INVITE').length + 15, ...props.manager.invites.value.map(invite => (invite.code || '').length)))
const look = (invite: InviteListItem) => (invite.status === 'unused' ? 'active' : invite.status === 'redeemed' ? 'used' : invite.status === 'revoked' ? 'revoked' : 'expired')
const removedOn = (invite: InviteListItem) => new Date(Date.parse(invite.expires ?? '') + props.removedAfterDays * DAY).toISOString()
function statusTitle(invite: InviteListItem) {
  if (invite.status === 'unused') return `Active · expires ${shortDay(invite.expires)}`
  if (invite.status === 'redeemed') return `Used${invite.redeemed_as ? ` by ${invite.redeemed_as}` : ''} ${shortDay(invite.redeemed_at)}`
  if (invite.status === 'revoked') return invite.revoked_at ? `Revoked ${shortDay(invite.revoked_at)}` : 'Revoked'
  return `Expired ${shortDay(invite.expires)}${props.removedAfterDays ? ` · removed automatically ${props.removedAfterDays} days after expiry` : ''}`
}
function state(invite: InviteListItem) {
  if (invite.status === 'unused') {
    const days = Math.max(0, Math.ceil((Date.parse(invite.expires ?? '') - Date.now()) / DAY))
    return days <= 1 ? 'expires today' : `expires in ${days} d`
  }
  if (invite.status === 'redeemed') return `${invite.redeemed_as ? `by ${invite.redeemed_as} · ` : ''}${ago(invite.redeemed_at)}`
  if (invite.status === 'revoked') return invite.revoked_at ? `revoked ${ago(invite.revoked_at)}` : 'revoked'
  return `expired ${ago(invite.expires)}`
}

const SEGMENTS = [['active', 'Active', 'unused'], ['expired', 'Expired', 'expired'], ['used', 'Used', 'redeemed']] as const
const l = useSettingsList<Row, string>({
  all: rows,
  text: row => [row.invite.note, row.invite.redeemed_as ?? '', row.invite.created_by ?? '', row.invite.hint ?? '', row.invite.code],
  segments: [
    ...SEGMENTS.map(([value, label, status]) => ({ value, label, test: (row: Row) => row.invite.status === status })),
    { value: 'all', label: 'All', test: () => true },
  ],
  segment: 'active',
  sorts: {},
  created: row => row.invite.created ?? '',
  canPick: row => row.invite.status === 'unused' || row.invite.status === 'expired',
  first: Number.MAX_SAFE_INTEGER,
})

const live = (row: Row) => row.invite.status === 'unused'
const bulk = computed(() => {
  const items = l.sel.pickedItems.value
  const alive = items.filter(live).length, dead = items.length - alive
  return { live: alive, dead, count: items.length, label: dead === 0 ? `Revoke ${alive}` : alive === 0 ? `Delete ${dead}` : `Remove ${items.length}` }
})
const n = (count: number, what = '') => `${count} ${what}${count === 1 ? 'invite' : 'invites'}`

// backend-kit revokes an invite by setting `revoked_at` (the row stays, so a
// deleted expired one can leave the list); an expired one's Delete is the same route.
async function revokeOne(row: Row) {
  if (!props.manager.openRevoke(row.invite)) return false
  const result = await props.manager.revoke()
  if (result.status !== 'applied' && props.manager.revokeError.value) toast.error(props.manager.revokeError.value)
  return result.status === 'applied'
}
// An invite in a question: by its note ("invite for rei"), else by its masked code.
const named = (invite: InviteListItem) => (invite.note ? `invite for ${invite.note}` : `invite ${maskedOf(invite)}`)
async function drop(row: Row, how: 'revoke' | 'delete') {
  const ok = await confirm(how === 'revoke'
    ? { title: `Revoke ${named(row.invite)}?`, content: 'The code no longer signs anyone up.', confirmLabel: 'Revoke', tone: 'danger' }
    : { title: `Delete ${named(row.invite)}?`, content: 'It leaves the list now, before it would go by itself.', confirmLabel: 'Delete', tone: 'danger' })
  if (!ok) return
  if (await revokeOne(row)) toast.success(how === 'revoke' ? 'Invite revoked' : 'Invite deleted')
  if (open.value === row.id) open.value = null
}
async function removePicked() {
  const items = l.sel.pickedItems.value
  const { live: alive, dead, label } = bulk.value
  if (!items.length) return
  const ok = await confirm({
    title: dead === 0 ? `Revoke ${n(alive)}?` : alive === 0 ? `Delete ${n(dead, 'expired ')}?` : `Remove ${n(items.length)}?`,
    content: dead === 0 ? `The ${alive === 1 ? 'code' : 'codes'} no longer sign${alive === 1 ? 's' : ''} anyone up.`
      : alive === 0 ? `${dead === 1 ? 'It leaves' : 'They leave'} the list for good.`
        : `This revokes ${n(alive, 'active ')} (${alive === 1 ? 'its code no longer signs' : 'their codes no longer sign'} anyone up) and deletes ${n(dead, 'expired ')}.`,
    confirmLabel: label,
    tone: 'danger',
  })
  if (!ok) return
  for (const row of items) await revokeOne(row)
  l.sel.pickAll(false)
  toast.success(dead === 0 ? `${n(alive)} revoked` : alive === 0 ? `${n(dead)} deleted` : `${n(items.length)} removed`)
}
function menuOf(row: Row): ActionMenuOption[] {
  if (row.invite.status === 'unused') return [{ key: 'revoke', label: 'Revoke', tone: 'danger', onSelect: () => void drop(row, 'revoke') }]
  if (row.invite.status === 'expired') return [{ key: 'delete', label: 'Delete', tone: 'danger', onSelect: () => void drop(row, 'delete') }]
  return []
}

const open = ref<string | null>(null)
const detailId = (row: Row) => `ik-settings-invites-detail-${row.id}`
watch([l.segment, l.query], () => { open.value = null })
const { selecting, shift, toggleSelecting, onRow, onRowKey, press, unpress } = useSelectionMode(l.sel, phone, row => { open.value = open.value === row.id ? null : row.id })
const selectTools = useTemplateRef<{ focus: () => void }>('selectTools')
function onEscape(event: KeyboardEvent) {
  if (event.defaultPrevented) return
  if ((event.target as Element).closest('dialog, [role="dialog"], [role="menu"], .ik-action-menu')) return
  if (selecting.value) {
    event.preventDefault()
    toggleSelecting()
    selectTools.value?.focus()
  } else if (open.value) {
    event.preventDefault()
    const id = open.value
    open.value = null
    document.querySelector<HTMLElement>(`.ik-settings-invites .ik-settings-list-table__row[data-row-id="${CSS.escape(id)}"]`)?.focus()
  }
}
</script>
