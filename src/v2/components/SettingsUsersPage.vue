<template>
  <section class="ik-settings-list ik-settings-people ik-settings-users" :class="{ 'ik-settings-list--select': selecting, 'ik-settings-list--empty': !l.found.value.length, 'ik-settings-people--narrow': !wide }" :aria-label="title" @keydown.esc="onEscape">
    <SettingsHeadParts :title="title">
      <template #description>Everyone with an account on this instance.</template>
    </SettingsHeadParts>

    <div class="ik-settings-list__tools">
      <div class="ik-settings-list__tools-row" role="toolbar" aria-label="Search, filter and select">
        <SearchInput v-model="l.query.value" class="ik-settings-list__search" size="small" placeholder="Search users" aria-label="Search users" clearable />
        <SettingsListTools ref="selectTools" :selecting="selecting" :count="l.sel.pickedItems.value.length" :empty="!l.sel.pickable.value.length" @toggle="toggleSelecting" @clear="l.sel.pickAll(false)">
          <SegmentedPicker v-model="l.segment.value" class="ik-settings-list__status" :options="segments" :count-digits="l.digits.value" size="small" fit="content" aria-label="Role and status" />
          <template #bulk>
            <Button size="small" variant="soft" :disabled="!toDisable.length" @click="bulk('disable')"><span class="ik-settings-list__twin" data-label="Disable 888">Disable {{ toDisable.length }}</span></Button>
            <Button v-if="canDelete" size="small" variant="primary" tone="danger" :disabled="!toDelete.length" @click="bulk('delete')"><span class="ik-settings-list__twin" data-label="Delete 888">Delete {{ toDelete.length }}</span></Button>
          </template>
        </SettingsListTools>
      </div>
    </div>

    <div ref="scroll" class="ik-settings-list__scroll">
      <InlineNotice v-if="loadError" class="ik-settings-list__notice" tone="error" :message="loadError">
        <template #actions><Button size="small" :loading="loading" @click="load">Try again</Button></template>
      </InlineNotice>
      <table class="ik-settings-list-table ik-settings-people-table">
        <caption class="ik-settings-list__sr">Users, {{ l.sortKey.value ? `by ${columns.find(c => c.sort === l.sortKey.value)?.label.toLowerCase()}` : 'newest first' }}</caption>
        <colgroup>
          <col v-if="selecting" class="ik-settings-list-table__c-check">
          <col>
          <col v-if="!phone" class="ik-settings-people-table__c-role">
          <col v-if="!phone && wide" class="ik-settings-people-table__c-date">
          <col class="ik-settings-people-table__c-seen">
          <col class="ik-settings-list-table__c-menu">
        </colgroup>
        <thead>
          <tr>
            <th v-if="selecting" scope="col" class="ik-settings-list-table__check">
              <Checkbox :model-value="l.sel.allPicked.value" :indeterminate="l.sel.somePicked.value" :disabled="!l.sel.pickable.value.length" aria-label="Select all found" @update:model-value="l.sel.pickAll($event)" />
            </th>
            <th v-for="column in columns" :key="column.key" scope="col" :aria-sort="column.sort ? l.ariaSort(column.sort) : undefined">
              <button v-if="column.sort" type="button" class="ik-settings-list-table__sort" @click="l.sortBy(column.sort)">{{ column.label }}<span class="ik-settings-list-table__arrow" aria-hidden="true">{{ l.arrow(column.sort) }}</span></button>
              <span v-else :class="{ 'ik-settings-list__sr': column.key === 'menu' }">{{ column.label }}</span>
            </th>
          </tr>
        </thead>
        <tbody ref="rowsBody" @focusin="l.onFocusRow">
          <template v-for="item in l.shown.value" :key="item.id">
            <tr
              class="ik-settings-list-table__row"
              :class="{ 'ik-settings-list-table__row--on': l.sel.picked.value.has(item.id), 'ik-settings-list-table__row--open': open === item.id }"
              :data-row-id="item.id"
              tabindex="0"
              :aria-description="selecting ? undefined : rowDetailsNote(open === item.id)"
              :aria-controls="open === item.id ? detailId(item) : undefined"
              @mousedown="$event.shiftKey && $event.preventDefault()"
              @click="onRow($event, item)"
              @keydown.enter.space.self.prevent="onRowKey(item)"
              @pointerdown="press(item, $event)"
              @pointerup="unpress"
              @pointerleave="unpress"
              @pointercancel="unpress"
            >
              <td v-if="selecting" class="ik-settings-list-table__check" @click.capture="shift = $event.shiftKey">
                <Checkbox
                  :model-value="l.sel.picked.value.has(item.id)"
                  :disabled="!l.sel.canPick(item)"
                  :aria-label="l.sel.canPick(item) ? `Select ${item.username}` : `${item.username}: ${unpickable(item)}`"
                  :title="l.sel.canPick(item) ? undefined : unpickable(item)"
                  @update:model-value="l.sel.pick(item, $event, shift)"
                />
              </td>
              <td class="ik-settings-list-table__name ik-settings-people-table__name">
                <AccountIdentity :name="item.username" :url="item.avatar" :state="item.disabled ? 'disabled' : 'active'" :you="actions.isSelf(item)" :sub="phone ? `${roleOf(item)} · joined ${ago(item.created)}` : ''" />
              </td>
              <td v-if="!phone"><ToneChip class="ik-settings-people-chip ik-settings-people-role" :tone="item.is_admin ? 'brand' : 'neutral'" compact>{{ roleOf(item) }}</ToneChip></td>
              <td v-if="!phone && wide" class="ik-settings-list-table__date" :title="exact(item.created)">{{ ago(item.created) }}</td>
              <td class="ik-settings-list-table__date" :title="exact(item.last_seen)">{{ ago(item.last_seen) }}</td>
              <td class="ik-settings-list-table__menu" @click.stop>
                <ActionMenu class="ik-row-action" :options="actions.menu(item)" variant="quiet" size="small" :disabled="busy === item.id" :aria-label="`Actions for ${item.username}`" @select="key => actions.act(key, item)" />
              </td>
            </tr>
            <tr v-if="open === item.id" :id="detailId(item)" class="ik-settings-list-detail">
              <td :colspan="columns.length + (selecting ? 1 : 0)">
                <div class="ik-settings-list-detail__info">
                  <p class="ik-settings-list-detail__name">{{ item.username }}<template v-if="actions.isSelf(item)"> (you)</template></p>
                  <p class="ik-settings-list-detail__meta">
                    <span>{{ [roleOf(item), item.disabled && 'disabled'].filter(Boolean).join(', ') }}</span><span>joined {{ fullDate(item.created) }}</span>
                    <span :title="exact(item.last_seen)">last seen {{ item.last_seen ? `${fullDate(item.last_seen)} (${ago(item.last_seen)})` : 'never' }}</span>
                  </p>
                </div>
              </td>
            </tr>
          </template>
        </tbody>
      </table>
      <Loading v-if="loading && !loadError" class="ik-settings-list__empty" compact label="Loading users" />
      <EmptyState v-else-if="!l.found.value.length && !loadError" class="ik-settings-list__empty" compact :title="l.query.value.trim() ? `No users match '${l.query.value.trim()}'` : l.segment.value === 'admins' ? 'No admins' : l.segment.value === 'disabled' ? 'No disabled users' : 'No users'" />
      <AutoLoadMore class="ik-settings-list__more" :pager="l.pager" :ahead-px="120" :label="`Load ${l.nextBatch.value} more`" />
    </div>
    <span class="ik-settings-list__sr" role="status">{{ l.loaded.value }}</span>
    <footer class="ik-settings-list__foot">
      <span class="ik-settings-list__order">
        <template v-if="l.sortKey.value">Sorted by {{ columns.find(c => c.sort === l.sortKey.value)?.label }} {{ l.arrow(l.sortKey.value) }} · <button type="button" class="ik-settings-list__reset" @click="l.sortKey.value = null">Reset</button></template>
        <template v-else>Newest first</template>
      </span>
      <Loading v-if="l.pager.loadingMore" class="ik-settings-list__loading" compact aria-hidden="true" />
    </footer>
    <PasswordResetAskModal :user="resetFor" :busy="busy !== null" @close="resetFor = null" @create="createReset" />
    <PasswordResetRevealModal :reset="reset" :base-url="baseUrl" :reset-path="resetPath" @close="reset = null" />
  </section>
</template>

<script setup lang="ts">
// Settings → Instance → Users: the instance's accounts in the settings list,
// as Members draws a workspace's people (search; All / Admins / Disabled
// with counts that follow the search; sortable Name, Role, Joined, Last
// seen; newest first; 15 rows then 25 more as it scrolls). Each name is an
// `AccountIdentity` (avatar, "you", a disabled account greyed with its
// chip); the Role column says Admin or User; on a phone the role and
// "joined" are the name's sub-line, as on Members. Its data and actions are
// the `/admin` routes (`AdminUserRoutes`); a row's ⋮ is AdminUsersPanel's
// own (`useAdminUserActions`: make/remove admin, reset password shown
// once, disable/enable, delete with `canDelete`), every action there and
// one that cannot be done off with its reason: the row's flags'
// (`can_disable`, `can_delete`, `can_change_admin`, `can_reset_password`)
// or, without them, the kit's own for your row and a disabled one. Select →
// Disable N (the picked still active) / Delete N, a row no bulk action
// applies to never picked. Under a 540px list Joined goes to the row's
// details.
import { computed, onMounted, ref, useTemplateRef, watch } from 'vue'
import { useListKeys } from '../composables/useListKeys'
import { requestFailureMessage } from '../api/errors'
import AccountIdentity from '../avatars/AccountIdentity.vue'
import { useConfirmAction } from '../confirm'
import { useAdminUserActions } from '../composables/useAdminUserActions'
import { useMediaQuery } from '../composables/useMediaQuery'
import type { AdminUserRoutes, KitAdminUser } from '../credentials/admin'
import type { SettingsUserFlags } from '../settings/types'
import { useSelectionMode } from '../settings/useSelectionMode'
import { rowDetailsNote, useSettingsList, useWide } from '../settings/useSettingsList'
import { ago, exact, fullDate } from '../settings/when'
import { useToast } from '../toast'
import ActionMenu from './ActionMenu.vue'
import AutoLoadMore from './AutoLoadMore.vue'
import Button from './Button.vue'
import Checkbox from './Checkbox.vue'
import EmptyState from './EmptyState.vue'
import InlineNotice from './InlineNotice.vue'
import Loading from './Loading.vue'
import PasswordResetAskModal from './PasswordResetAskModal.vue'
import PasswordResetRevealModal from './PasswordResetRevealModal.vue'
import SearchInput from './SearchInput.vue'
import SegmentedPicker from './SegmentedPicker.vue'
import SettingsHeadParts from './SettingsHeadParts.vue'
import SettingsListTools from './SettingsListTools.vue'
import ToneChip from './ToneChip.vue'
import '../styles/settings-list.css'

type Account = KitAdminUser & SettingsUserFlags

const props = withDefaults(defineProps<{
  routes: AdminUserRoutes
  /** The signed-in admin: "you" beside it; never picked, no disable or delete. */
  currentUserId?: string | number | null
  /** Offer Delete: only with a deletion policy. */
  canDelete?: boolean
  /** The reset page's origin; empty shows the code alone. */
  baseUrl?: string
  resetPath?: string
  /**
   * A reset asks first, with an "Also revoke all API tokens" switch, off by
   * default. Needs backend-kit 2.34.0 or newer and an application with API
   * tokens.
   */
  offerTokenRevocation?: boolean
  title?: string
}>(), { currentUserId: null, canDelete: false, baseUrl: '', resetPath: '/reset-password', offerTokenRevocation: false, title: 'Users' })

const phone = useMediaQuery('(max-width: 767px)')
const scroll = useTemplateRef<HTMLElement>('scroll')
const wide = useWide(scroll, 540)
const toast = useToast()
const confirm = useConfirmAction()

const users = ref<Account[]>([])
const loading = ref(true)
const loadError = ref('')
// Only the latest request's answer is shown, as on Members.
let request = 0
async function load() {
  const mine = ++request
  loading.value = true
  try {
    const list = await props.routes.users()
    if (mine !== request) return
    users.value = list
    loadError.value = ''
  } catch (error) {
    if (mine === request) loadError.value = requestFailureMessage(error, 'The users could not be loaded')
  } finally {
    if (mine === request) loading.value = false
  }
}
onMounted(load)
watch(() => props.routes, () => { loadError.value = ''; users.value = []; void load() })
const actions = useAdminUserActions({
  routes: () => props.routes,
  currentUserId: () => props.currentUserId,
  canDelete: () => props.canDelete,
  offerTokenRevocation: () => props.offerTokenRevocation,
  changed: updated => { users.value = users.value.map(user => (user.id === updated.id ? { ...user, ...updated } : user)) },
  removed: gone => { users.value = users.value.filter(user => user.id !== gone.id) },
})

// Its refs at the top, for the template (the reset asked about and shown once, the row a request is out for).
const { reset, resetFor, createReset, busy } = actions

const l = useSettingsList({
  all: users,
  text: item => [item.username],
  segments: [
    { value: 'all', label: 'All', test: () => true },
    { value: 'admins', label: 'Admins', test: item => item.is_admin },
    { value: 'disabled', label: 'Disabled', test: item => item.disabled },
  ],
  segment: 'all',
  sorts: {
    name: { value: item => item.username.toLocaleLowerCase(), first: 1 },
    role: { value: item => (item.is_admin ? '0' : '1'), first: 1 },
    joined: { value: item => item.created ?? '', first: -1 },
    seen: { value: item => item.last_seen ?? '', first: -1 },
  },
  created: item => item.created ?? '',
  // A row some bulk action applies to: not yours, and Disable or Delete not off for it.
  canPick: item => !actions.isSelf(item) && (item.can_disable !== false || (props.canDelete && item.can_delete !== false)),
})
// Nothing is counted while the list could not be read: "All 0" would say there are none.
const segments = computed(() => (loadError.value && !users.value.length
  ? l.segments.value.map(({ value, label }) => ({ value, label }))
  : l.segments.value))

const roleOf = (item: Account) => (item.is_admin ? 'Admin' : 'User')

// Why a row cannot be picked: yours, or what its flags say.
const unpickable = (item: Account) => (actions.isSelf(item) ? 'Your own account' : item.reasons?.disable ?? item.reasons?.delete ?? 'Not allowed')

// Select → Disable N (the picked that are still active) or Delete N, one question for all.
const picked = computed(() => l.sel.pickedItems.value)
const toDisable = computed(() => picked.value.filter(user => !user.disabled && user.can_disable !== false))
const toDelete = computed(() => (props.canDelete ? picked.value.filter(user => user.can_delete !== false) : []))
async function bulk(how: 'disable' | 'delete') {
  const items = how === 'disable' ? toDisable.value : toDelete.value
  if (!items.length) return
  const ok = await confirm(how === 'disable'
    ? { title: `Disable ${items.length} ${items.length === 1 ? 'account' : 'accounts'}?`, content: 'They are signed out everywhere, their API tokens stop working and are deleted, and they can’t sign in until you enable them again.', confirmLabel: `Disable ${items.length}`, tone: 'danger' }
    : { title: `Delete ${items.length} ${items.length === 1 ? 'account' : 'accounts'}?`, content: 'They are deleted for good. The application refuses one that still owns data.', confirmLabel: `Delete ${items.length}`, tone: 'danger' })
  if (!ok) return
  let done = 0
  const refused = new Set<string>()
  for (const user of items) {
    try {
      if (how === 'disable') {
        const updated = await props.routes.disable(user)
        users.value = users.value.map(one => (one.id === updated.id ? updated : one))
      } else {
        await props.routes.remove(user)
        users.value = users.value.filter(one => one.id !== user.id)
      }
      done += 1
    } catch (error) {
      refused.add(user.id)
      toast.error(`${user.username}: ${requestFailureMessage(error, 'refused')}`)
    }
  }
  // A success only for what went ("2 of 3 disabled" when some were refused; each refusal is
  // its own error above); the refused rows stay picked for another try.
  const word = how === 'disable' ? 'disabled' : 'deleted'
  if (done) toast.success(done === items.length ? `${done} ${word}` : `${done} of ${items.length} ${word}`)
  l.sel.picked.value = refused
}

const open = ref<string | null>(null)
const detailId = (item: Account) => `ik-settings-users-detail-${item.id}`
watch([l.segment, l.query], () => { open.value = null })
const { selecting, shift, toggleSelecting, onRow, onRowKey, press, unpress } = useSelectionMode(l.sel, phone, item => { open.value = open.value === item.id ? null : item.id })
// ↑/↓, Home and End over the rows, one of them in the Tab order (`useListKeys`).
useListKeys(useTemplateRef<HTMLElement>('rowsBody'), { items: '.ik-settings-list-table__row', keyOf: row => row.dataset.rowId ?? '' })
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
    document.querySelector<HTMLElement>(`.ik-settings-users .ik-settings-list-table__row[data-row-id="${CSS.escape(id)}"]`)?.focus()
  }
}

const columns = computed(() => [
  { key: 'name', label: 'Name', sort: 'name' },
  { key: 'role', label: 'Role', sort: 'role' },
  { key: 'joined', label: 'Joined', sort: 'joined' },
  { key: 'seen', label: 'Last seen', sort: 'seen' },
  { key: 'menu', label: 'Actions', sort: null },
].filter(column => !(phone.value && column.key === 'role') && !((phone.value || !wide.value) && column.key === 'joined')) as { key: string; label: string; sort: string | null }[])
</script>
