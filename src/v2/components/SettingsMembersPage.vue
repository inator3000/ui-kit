<template>
  <section class="ik-settings-list ik-settings-people ik-settings-members" :class="{ 'ik-settings-list--select': selecting, 'ik-settings-list--empty': !l.found.value.length, 'ik-settings-people--narrow': !wide }" :aria-label="title" @keydown.esc="onEscape">
    <SettingsHeadParts :title="title">
      <template v-if="routes.invite" #actions><SettingsGroupAction @click="inviting = true">+ Invite member</SettingsGroupAction></template>
      <template #description>Who can see and change {{ workspaceName }}.</template>
    </SettingsHeadParts>

    <div class="ik-settings-list__tools">
      <div class="ik-settings-list__tools-row" role="toolbar" aria-label="Search, filter and select">
        <SearchInput v-model="l.query.value" class="ik-settings-list__search" size="small" placeholder="Search members" aria-label="Search members" clearable />
        <SettingsListTools ref="selectTools" :selecting="selecting" :count="l.sel.pickedItems.value.length" :empty="!l.sel.pickable.value.length" @toggle="toggleSelecting" @clear="l.sel.pickAll(false)">
          <SegmentedPicker v-model="l.segment.value" class="ik-settings-list__status" :options="segments" :count-digits="l.digits.value" size="small" fit="content" aria-label="Role" />
          <template #bulk>
            <Button size="small" variant="primary" tone="danger" :disabled="!l.sel.pickedItems.value.length" @click="removePicked"><span class="ik-settings-list__twin" data-label="Remove 888">Remove {{ l.sel.pickedItems.value.length }}</span></Button>
          </template>
        </SettingsListTools>
      </div>
    </div>

    <div ref="scroll" class="ik-settings-list__scroll">
      <InlineNotice v-if="loadError" class="ik-settings-list__notice" tone="error" :message="loadError">
        <template #actions><Button size="small" :loading="loading" @click="load">Try again</Button></template>
      </InlineNotice>
      <table class="ik-settings-list-table ik-settings-people-table">
        <caption class="ik-settings-list__sr">Members of {{ workspaceName }}, {{ l.sortKey.value ? `by ${columns.find(c => c.sort === l.sortKey.value)?.label.toLowerCase()}` : 'newest first' }}</caption>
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
                  :aria-label="l.sel.canPick(item) ? `Select ${item.username}` : `${item.username}: ${reason(item, 'remove')}`"
                  :title="l.sel.canPick(item) ? undefined : reason(item, 'remove')"
                  @update:model-value="l.sel.pick(item, $event, shift)"
                />
              </td>
              <td class="ik-settings-list-table__name ik-settings-people-table__name">
                <AccountIdentity :name="item.username" :url="item.avatar" :avatar="avatars" :you="item.you" :you-label="youLabel" :sub="phone ? `${roleLabel(item.role)} · joined ${ago(item.joined)}` : ''" />
              </td>
              <td v-if="!phone"><ToneChip class="ik-settings-people-chip ik-settings-people-role" :tone="elevated(item.role) ? 'brand' : 'neutral'" compact>{{ roleLabel(item.role) }}</ToneChip></td>
              <td v-if="!phone && wide" class="ik-settings-list-table__date" :title="exact(item.joined)">{{ ago(item.joined) }}</td>
              <td class="ik-settings-list-table__date" :title="exact(item.last_seen)">{{ ago(item.last_seen) }}</td>
              <td class="ik-settings-list-table__menu" @click.stop>
                <ActionMenu class="ik-row-action" :options="menu(item)" variant="quiet" size="small" :disabled="busy === item.id" :aria-label="`Actions for ${item.username}`" />
              </td>
            </tr>
            <tr v-if="open === item.id" :id="detailId(item)" class="ik-settings-list-detail">
              <td :colspan="columns.length + (selecting ? 1 : 0)">
                <div class="ik-settings-list-detail__info">
                  <p class="ik-settings-list-detail__name">{{ item.username }}<template v-if="item.you"> ({{ youLabel }})</template></p>
                  <p class="ik-settings-list-detail__meta">
                    <span>{{ roleLabel(item.role) }}</span><span>joined {{ fullDate(item.joined) }}</span>
                    <span :title="exact(item.last_seen)">last seen {{ item.last_seen ? `${fullDate(item.last_seen)} (${ago(item.last_seen)})` : 'never' }}</span>
                  </p>
                </div>
              </td>
            </tr>
          </template>
        </tbody>
      </table>
      <Loading v-if="loading && !loadError" class="ik-settings-list__empty" compact label="Loading members" />
      <EmptyState v-else-if="!l.found.value.length && !loadError" class="ik-settings-list__empty" compact :title="l.query.value.trim() ? `No members match '${l.query.value.trim()}'` : `No ${l.segment.value === 'all' ? 'members' : (l.segments.value.find(one => one.value === l.segment.value)?.label ?? '').toLowerCase()}`" />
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

    <Modal v-if="inviting" :show="true" size="compact" :title="`Invite to ${workspaceName}`" :busy="sendingInvite" :dirty="!!inviteName.trim() || inviteRole !== defaultRole" @update:show="closeInvite">
      <form :id="`${uid}-invite`" @submit.prevent="invite">
        <FormStack>
          <Field label="Username" description="Someone with an account here.">
            <TextInput v-model="inviteName" placeholder="casey" :maxlength="64" />
          </Field>
          <Field label="Role">
            <SegmentedPicker v-model="inviteRole" :options="roles.map(({ value, label }) => ({ value, label }))" aria-label="Role" fit="equal" />
          </Field>
        </FormStack>
      </form>
      <template #footer="{ requestClose }">
        <ModalFooter>
          <Button size="large" @click="requestClose">Cancel</Button>
          <Button size="large" variant="primary" type="submit" :form="`${uid}-invite`" :disabled="!inviteName.trim()" :loading="sendingInvite">Invite</Button>
        </ModalFooter>
      </template>
    </Modal>
  </section>
</template>

<script setup lang="ts">
// Settings → Workspace → Members: a workspace's people in the settings
// list (search; All and a filter per role — Owners / Editors / Viewers —
// with counts that follow the search;
// sortable Name, Role, Joined, Last seen; newest first; 15 rows then 25
// more as it scrolls; Select → Remove N). Its data and actions come from
// `routes` (`SettingsMemberRoutes`), read again when they change (another
// workspace). A row's ⋮: Change role and Remove from workspace, each off
// with its reason when the row's `can_change_role` / `can_remove` is false
// (`reasons`); the page applies no role rules of its own. "+ Invite member"
// when the routes can invite. Under a 540px list Joined goes to the row's
// details.
import { computed, onMounted, ref, useId, useTemplateRef, watch } from 'vue'
import { useListKeys } from '../composables/useListKeys'
import { requestFailureMessage } from '../api/errors'
import { useConfirmAction } from '../confirm'
import AccountIdentity from '../avatars/AccountIdentity.vue'
import { useMediaQuery } from '../composables/useMediaQuery'
import { DEFAULT_SETTINGS_ROLES, type SettingsMember, type SettingsMemberRoutes, type SettingsRole } from '../settings/types'
import { ago, exact, fullDate } from '../settings/when'
import { useSelectionMode } from '../settings/useSelectionMode'
import { rowDetailsNote, useSettingsList, useWide } from '../settings/useSettingsList'
import { useToast } from '../toast'
import ActionMenu from './ActionMenu.vue'
import type { ActionMenuOption } from './actionMenu'
import AutoLoadMore from './AutoLoadMore.vue'
import Button from './Button.vue'
import Checkbox from './Checkbox.vue'
import EmptyState from './EmptyState.vue'
import Field from './Field.vue'
import FormStack from './FormStack.vue'
import InlineNotice from './InlineNotice.vue'
import Loading from './Loading.vue'
import Modal from './Modal.vue'
import ModalFooter from './ModalFooter.vue'
import SearchInput from './SearchInput.vue'
import SegmentedPicker from './SegmentedPicker.vue'
import SettingsGroupAction from './SettingsGroupAction.vue'
import SettingsHeadParts from './SettingsHeadParts.vue'
import SettingsListTools from './SettingsListTools.vue'
import TextInput from './TextInput.vue'
import ToneChip from './ToneChip.vue'
import '../styles/settings-list.css'

const props = withDefaults(defineProps<{
  routes: SettingsMemberRoutes
  /** The workspace's name: the description, the invite dialog and the confirms say it. */
  workspaceName: string
  roles?: readonly SettingsRole[]
  title?: string
  youLabel?: string
  /** A 24px round avatar before each name (`AccountIdentity`): the member's picture (`avatar`), else their initials. */
  avatars?: boolean
}>(), {
  roles: () => DEFAULT_SETTINGS_ROLES,
  title: 'Members',
  youLabel: 'you',
  avatars: false,
})
const emit = defineEmits<{ changed: [members: SettingsMember[]] }>()

const uid = useId()
const phone = useMediaQuery('(max-width: 767px)')
const scroll = useTemplateRef<HTMLElement>('scroll')
const wide = useWide(scroll, 540)
const toast = useToast()
const confirm = useConfirmAction()

const members = ref<SettingsMember[]>([])
const loading = ref(true)
const loadError = ref('')
const busy = ref<string | null>(null)
// Only the latest request's answer is shown: after a switch A → B, A's late
// answer would put A's people under B's name and send them to B's routes.
let request = 0
async function load() {
  const mine = ++request
  loading.value = true
  try {
    const list = await props.routes.members()
    if (mine !== request) return
    members.value = list
    loadError.value = ''
  } catch (error) {
    if (mine === request) loadError.value = requestFailureMessage(error, 'The members could not be loaded')
  } finally {
    if (mine === request) loading.value = false
  }
}
onMounted(load)
// Another workspace: its list from empty, not the last one's rows while it loads.
watch(() => props.routes, () => { loadError.value = ''; members.value = []; l.query.value = ''; l.sel.pickAll(false); open.value = null; void load() })
watch(members, value => emit('changed', value))

const roleLabel = (role: string) => props.roles.find(one => one.value === role)?.label ?? role
const elevated = (role: string) => Boolean(props.roles.find(one => one.value === role)?.elevated)
const plural = (role: SettingsRole) => role.plural ?? `${role.label}s`
const reason = (item: SettingsMember, action: 'remove' | 'change_role') => item.reasons?.[action] ?? 'Not allowed'

const l = useSettingsList({
  all: members,
  text: item => [item.username],
  segments: [
    { value: 'all', label: 'All', test: () => true },
    ...props.roles.map(role => ({ value: role.value, label: plural(role), test: (item: SettingsMember) => item.role === role.value })),
  ],
  segment: 'all',
  sorts: {
    name: { value: item => item.username.toLocaleLowerCase(), first: 1 },
    role: { value: item => String(props.roles.findIndex(one => one.value === item.role)), first: 1 },
    joined: { value: item => item.joined ?? '', first: -1 },
    seen: { value: item => item.last_seen ?? '', first: -1 },
  },
  created: item => item.joined ?? '',
  canPick: item => item.can_remove !== false,
})
// Nothing is counted while the list could not be read: "All 0" would say there are none.
const segments = computed(() => (loadError.value && !members.value.length
  ? l.segments.value.map(({ value, label }) => ({ value, label }))
  : l.segments.value))

function menu(item: SettingsMember): ActionMenuOption[] {
  const roleOff = item.can_change_role === false
  const removeOff = item.can_remove === false
  return [
    {
      key: 'role',
      label: 'Change role',
      disabled: roleOff,
      reason: roleOff ? reason(item, 'change_role') : undefined,
      children: roleOff ? undefined : props.roles.map(one => ({ key: one.value, label: one.label, checked: item.role === one.value, onSelect: () => void setRole(item, one.value) })),
    },
    { type: 'divider', key: 'd1' },
    { key: 'remove', label: 'Remove from workspace', tone: 'danger', disabled: removeOff, reason: removeOff ? reason(item, 'remove') : undefined, onSelect: () => void remove([item]) },
  ]
}
async function setRole(item: SettingsMember, role: string) {
  if (item.role === role) return
  busy.value = item.id
  try {
    const updated = await props.routes.setRole(item, role)
    members.value = members.value.map(one => (one.id === updated.id ? updated : one))
    toast.success(`${item.username} is ${roleLabel(role).toLowerCase()} of ${props.workspaceName}`)
  } catch (error) {
    toast.error(requestFailureMessage(error, 'Couldn’t change the role'))
  } finally {
    busy.value = null
  }
}
async function remove(items: SettingsMember[]) {
  if (!items.length) return false
  const one = items.length === 1 ? items[0]! : null
  const ok = await confirm({
    title: one ? `Remove ${one.username} from ${props.workspaceName}?` : `Remove ${items.length} members from ${props.workspaceName}?`,
    content: 'They lose access to its things at once; their account stays. Invite them again to bring them back.',
    confirmLabel: one ? 'Remove' : `Remove ${items.length}`,
    tone: 'danger',
  })
  if (!ok) return false
  let done = 0
  for (const item of items) {
    busy.value = item.id
    try {
      await props.routes.remove(item)
      members.value = members.value.filter(other => other.id !== item.id)
      if (open.value === item.id) open.value = null
      done += 1
    } catch (error) {
      toast.error(`${item.username}: ${requestFailureMessage(error, 'couldn’t be removed')}`)
    }
  }
  busy.value = null
  if (done) toast.success(one ? `${one.username} removed` : `${done} members removed`)
  return true
}
async function removePicked() {
  if (await remove(l.sel.pickedItems.value)) l.sel.pickAll(false)
}

const inviting = ref(false)
const inviteName = ref('')
const defaultRole = computed(() => props.roles.at(-1)?.value ?? 'viewer')
const inviteRole = ref(defaultRole.value)
function closeInvite() {
  inviting.value = false
  inviteName.value = ''
  inviteRole.value = defaultRole.value
}
// While the request is out, Invite (the form's default button) sends nothing more.
const sendingInvite = ref(false)
async function invite() {
  const name = inviteName.value.trim()
  if (!name || !props.routes.invite || sendingInvite.value) return
  sendingInvite.value = true
  try {
    const added = await props.routes.invite(name, inviteRole.value)
    members.value = [added, ...members.value]
    toast.success(`${name} invited to ${props.workspaceName}`)
    closeInvite()
  } catch (error) {
    toast.error(requestFailureMessage(error, 'Couldn’t invite them'))
  } finally {
    sendingInvite.value = false
  }
}

const open = ref<string | null>(null)
const detailId = (item: SettingsMember) => `${uid}-detail-${item.id}`
watch([l.segment, l.query], () => { open.value = null })
const { selecting, shift, toggleSelecting, onRow, onRowKey, press, unpress } = useSelectionMode(l.sel, phone, item => { open.value = open.value === item.id ? null : item.id })
// ↑/↓, Home and End over the rows, one of them in the Tab order (`useListKeys`).
useListKeys(useTemplateRef<HTMLElement>('rowsBody'), { items: '.ik-settings-list-table__row', keyOf: row => row.dataset.rowId ?? '' })
const selectTools = useTemplateRef<{ focus: () => void }>('selectTools')
function onEscape(event: KeyboardEvent) {
  if (event.defaultPrevented || inviting.value) return
  if ((event.target as Element).closest('dialog, [role="dialog"], [role="menu"], .ik-action-menu')) return
  if (selecting.value) {
    event.preventDefault()
    toggleSelecting()
    selectTools.value?.focus()
  } else if (open.value) {
    event.preventDefault()
    const id = open.value
    open.value = null
    document.querySelector<HTMLElement>(`.ik-settings-members .ik-settings-list-table__row[data-row-id="${CSS.escape(id)}"]`)?.focus()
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
