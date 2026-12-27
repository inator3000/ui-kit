<template>
  <section class="ik-settings-list ik-settings-tokens" :class="{ 'ik-settings-list--select': selecting, 'ik-settings-list--empty': !l.found.value.length }" :aria-label="title" @keydown.esc="onEscape">
    <SettingsHeadParts :title="title">
      <template v-if="canCreate" #actions><SettingsGroupAction @click="startCreate">+ Create token</SettingsGroupAction></template>
      <template #description>Long-lived bearer tokens for CLI tools, scripts, and integrations.</template>
    </SettingsHeadParts>

    <div class="ik-settings-list__tools">
      <div class="ik-settings-list__tools-row" role="toolbar" aria-label="Search, filter and select">
        <SearchInput v-model="l.query.value" class="ik-settings-list__search" size="small" placeholder="Search name or ID" aria-label="Search name or ID" clearable />
        <SettingsListTools ref="selectTools" :selecting="selecting" :count="l.sel.pickedItems.value.length" :empty="!l.sel.pickable.value.length" @toggle="toggleSelecting" @clear="l.sel.pickAll(false)">
          <SegmentedPicker v-model="l.segment.value" class="ik-settings-list__status" :options="l.segments.value" :count-digits="l.digits.value" size="small" fit="content" aria-label="Status" />
          <button v-if="idleDays" type="button" class="ik-settings-list__idle" :aria-pressed="unused" :title="`Not used for ${idleDays} days or more`" @click="unused = !unused">
            <svg viewBox="0 0 16 16" aria-hidden="true"><circle cx="8" cy="8" r="6" fill="none" stroke="currentColor" stroke-width="1.4" /><path d="M8 4.8V8l2.2 1.4" fill="none" stroke="currentColor" stroke-width="1.4" stroke-linecap="round" /></svg>
            <span class="ik-settings-list__idle-long">Unused {{ idleDays }}+ days</span><span class="ik-settings-list__idle-short" aria-hidden="true">{{ idleDays }}+ d</span><span class="ik-settings-list__sr ik-settings-list__idle-sr">Unused {{ idleDays }}+ days</span><span class="ik-settings-list__idle-count">{{ idleCount }}</span>
          </button>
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
      <table class="ik-settings-list-table">
        <caption class="ik-settings-list__sr">API tokens, {{ l.sortKey.value ? `by ${columns.find(c => c.sort === l.sortKey.value)?.label.toLowerCase()}` : 'newest first' }}</caption>
        <colgroup>
          <col v-if="selecting" class="ik-settings-list-table__c-check">
          <col>
          <col v-if="!phone && !selecting" class="ik-settings-list-table__c-id">
          <col class="ik-settings-list-table__c-used">
          <col v-if="!phone" class="ik-settings-list-table__c-expires">
          <col v-if="!phone" :class="$slots.column || workspaceColumn ? 'ik-settings-list-table__c-access' : 'ik-settings-list-table__c-used'">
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
                <Checkbox :model-value="l.sel.picked.value.has(item.id)" :disabled="!l.sel.canPick(item)" :aria-label="`Select ${item.name}`" @update:model-value="l.sel.pick(item, $event, shift)" />
              </td>
              <td class="ik-settings-list-table__name">
                <span class="ik-settings-tokens__line"><span class="ik-settings-list-status" :class="`ik-settings-list-status--${item.status}`" role="img" :aria-label="statusLabel(item)" :title="statusLabel(item)">
                  <svg viewBox="0 0 10 10" aria-hidden="true"><circle cx="5" cy="5" r="4" fill="currentColor" /></svg>
                </span><span class="ik-settings-list-table__label" :title="item.name">{{ item.name }}</span><ToneChip v-if="phone && item.status !== 'revoked'" class="ik-settings-tokens__expiry" :tone="expiry(item).tone ?? 'neutral'" compact :title="expiryTitle(item)">{{ expiry(item).text }}</ToneChip></span>
                <span v-if="phone && $slots.column" class="ik-settings-list-table__sub"><slot name="column" :token="item" :phone="true" /></span>
                <span v-else-if="phone && workspaceColumn" class="ik-settings-list-table__sub">{{ masked(item) }} · {{ workspaceName(item) }}</span>
                <span v-else-if="phone" class="ik-settings-list-table__sub">{{ masked(item) }} · created {{ ago(item.created) }}</span>
              </td>
              <td v-if="!phone && !selecting" class="ik-settings-list-table__id" :title="masked(item)">…{{ item.last4 }}</td>
              <td class="ik-settings-list-table__date" :title="exact(item.last_used)">{{ ago(item.last_used) }}</td>
              <td v-if="!phone" class="ik-settings-list-table__expires" :class="expiry(item).tone && `ik-settings-list-table__expires--${expiry(item).tone}`" :title="expiryTitle(item)">{{ expiry(item).text }}</td>
              <td v-if="!phone && $slots.column" class="ik-settings-list-table__access"><slot name="column" :token="item" :phone="false" /></td>
              <td v-else-if="!phone && workspaceColumn" class="ik-settings-list-table__access" :title="workspaceName(item)">{{ workspaceName(item) }}</td>
              <td v-else-if="!phone" class="ik-settings-list-table__date" :title="exact(item.created)">{{ ago(item.created) }}</td>
              <td class="ik-settings-list-table__menu" @click.stop><ActionMenu class="ik-row-action" :options="menuOf(item)" variant="quiet" size="small" aria-label="Token actions" /></td>
            </tr>
            <tr v-if="open === item.id" :id="detailId(item)" class="ik-settings-list-detail">
              <td :colspan="columns.length + (selecting ? 1 : 0)">
                <div class="ik-settings-list-detail__info">
                  <p class="ik-settings-list-detail__name">{{ item.name }}</p>
                  <p class="ik-settings-list-detail__meta">
                    <span>{{ masked(item) }}</span><span>{{ word(item.status) }}</span><span v-if="workspaceColumn">acts in {{ workspaceName(item) }}</span><span>created {{ fullDate(item.created) }}</span>
                    <span>last used {{ momentAndRelative(item.last_used) }}</span>
                    <span v-if="item.status === 'expired' && item.expires">expired {{ momentAndRelative(item.expires) }}</span>
                    <span v-else-if="item.status === 'active'">expires {{ momentAndRelative(item.expires) }}</span>
                  </p>
                  <slot name="details" :token="item" />
                </div>
              </td>
            </tr>
          </template>
        </tbody>
      </table>
      <Loading v-if="manager.loading.value && !manager.tokens.value.length" class="ik-settings-list__empty" compact label="Loading tokens" />
      <EmptyState v-else-if="!l.found.value.length && !manager.loadError.value" class="ik-settings-list__empty" compact :title="l.query.value.trim() ? `No tokens match '${l.query.value.trim()}'` : `No ${l.segment.value === 'all' ? '' : `${l.segment.value} `}tokens`" />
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

    <CreateTokenModal v-if="canCreate && manager.createOpen.value" :preset-expiries="presetExpiries" :default-expiry="defaultExpiry" :loading="manager.creating.value" :scope-options="scopeOptions" :workspaces="workspaces" :active-workspace="activeWorkspace" :error="manager.createError.value ?? ''" @close="manager.closeCreate()" @submit="payload => void manager.create(payload)" />
    <TokenRevealModal v-if="manager.reveal.value" :token="manager.reveal.value.token" :meta="manager.reveal.value.meta" :base-url="baseUrl" :quick-start="quickStart" @close="manager.closeReveal()">
      <template v-if="$slots.docs" #docs><slot name="docs" /></template>
    </TokenRevealModal>
  </section>
</template>

<script setup lang="ts">
// Settings → Account → API tokens over a `TokenManager` (`useTokenManager`,
// the application's routes). The settings list: search a name or the ID;
// Active / Expired / All (`statuses`: Revoked too), each counting what the search finds; an
// "Unused 90+ days" chip (`idleDays`, 0 for none); sortable Name, Last
// used and Expires (newest created first otherwise, the footer saying the
// order with a Reset); 10 rows, then 25 more as the list scrolls. A row is
// its status (a dot), its name, the secret's last four (not while
// selecting), when it was last used, how far off its expiry is ("in 5 days",
// a warning within a week, "expired" in danger, "never"; on a phone a chip
// by the name), and the application's own column (`#column`, Thinginator's
// Access; Created without one); a click opens its details under it (the
// moments in full, and `#details`). The ⋮: the
// application's own items (`menu`, "Edit access"), then Revoke on an active
// token or Delete on a dead one (with `remove`). Select picks the rows a
// bulk action applies to: Revoke N, Delete N, Remove N for a mix, after one
// question. With `workspaces` (backend-kit 2.22.0+, the account's
// workspaces) the dialog asks which one the token acts in, `activeWorkspace`
// preselected, and without a `#column` the list has a Workspace column
// naming each token's (from its `workspace_id`; "a workspace you left" for
// one not among them). "+ Create token" opens the kit's dialog and shows the secret
// once, or calls `onCreate` for the application's own dialog. The kit's
// dialog asks for no password (backend-kit 1.12 mints without one; an OIDC
// account has none). What fails is said where it failed, from the
// manager's errors: a list that could not load in a notice with Try again
// (not an empty list), a create in the dialog, which stays open, a revoke or
// a Delete in a toast (a Delete's reason, else "Token deletion failed").
import { computed, onMounted, ref, useTemplateRef, watch } from 'vue'
import { useListKeys } from '../composables/useListKeys'
import type { TokenManager } from '../composables/useCredentialManager'
import { requestFailureMessage } from '../api/errors'
import { useConfirmAction } from '../confirm'
import { useMediaQuery } from '../composables/useMediaQuery'
import type { CredentialExpiryPreset, TokenListItem, TokenScopeOption, TokenWorkspaceOption } from '../credentials/types'
import { useSelectionMode } from '../settings/useSelectionMode'
import { rowDetailsNote, useSettingsList } from '../settings/useSettingsList'
import { ago, daysUntil, exact, fullDate, momentAndRelative, relative, shortDay } from '../settings/when'
import { useWorkspaceScope } from '../shell/workspaceScope'
import { useToast } from '../toast'
import ActionMenu from './ActionMenu.vue'
import type { ActionMenuOption } from './actionMenu'
import AutoLoadMore from './AutoLoadMore.vue'
import Button from './Button.vue'
import Checkbox from './Checkbox.vue'
import CreateTokenModal from './CreateTokenModal.vue'
import EmptyState from './EmptyState.vue'
import InlineNotice from './InlineNotice.vue'
import Loading from './Loading.vue'
import SearchInput from './SearchInput.vue'
import SegmentedPicker from './SegmentedPicker.vue'
import SettingsGroupAction from './SettingsGroupAction.vue'
import SettingsHeadParts from './SettingsHeadParts.vue'
import SettingsListTools from './SettingsListTools.vue'
import TokenRevealModal from './TokenRevealModal.vue'
import ToneChip from './ToneChip.vue'
import '../styles/settings-list.css'

const props = withDefaults(defineProps<{
  manager: TokenManager
  /** The origin a revealed token's examples call. */
  baseUrl?: string
  /** A new token's reveal has the quick start (a curl command asking whoami); false shows the token alone. */
  quickStart?: boolean
  canCreate?: boolean
  presetExpiries?: readonly CredentialExpiryPreset[]
  defaultExpiry?: string
  scopeOptions?: readonly TokenScopeOption[]
  /** @deprecated Ignored since 1.68.0: creating a token asks for no password (backend-kit 1.12). Removed in 3.0. */
  requireCurrentPassword?: boolean
  /** @deprecated Ignored since 1.68.0. Removed in 3.0. */
  currentPasswordLabel?: string
  /** Deletes an expired or revoked token; without it a dead one has no action and cannot be picked. */
  remove?: (token: TokenListItem) => Promise<unknown>
  /** The application's own ⋮ items for a token, before Revoke / Delete ("Edit access"). */
  menu?: (token: TokenListItem) => ActionMenuOption[]
  /** "+ Create token" calls this instead of opening the kit's dialog (the application's own). */
  onCreate?: () => void
  /** The application's own column's heading (`#column`). */
  columnLabel?: string
  /**
   * The account's workspaces: the create dialog asks which one a token acts
   * in, and the list names each token's in a Workspace column (unless the
   * application has its own `#column`). Only with backend-kit ≥ 2.22.0 and
   * `create_auth_bundle(token_every_workspace=True)`; otherwise leave it
   * out: an older server drops `workspaceId`, and a per-workspace list loses
   * a token minted for another workspace on the next load and cannot revoke it.
   */
  workspaces?: readonly TokenWorkspaceOption[]
  /** The workspace the create dialog preselects: the one the user is in. Outside an AppScaffold a change loads the list again. */
  activeWorkspace?: string | null
  /** The "Unused N+ days" chip's days; 0 shows no chip. */
  idleDays?: number
  /** The status filters before All: backend-kit's are Active and Expired (revoking deletes); add `revoked` for a server that keeps them. */
  statuses?: readonly ('active' | 'expired' | 'revoked')[]
  /** Rows at first, before 25 more each time the list scrolls near its end. */
  first?: number
  title?: string
}>(), {
  baseUrl: '', quickStart: true, canCreate: true, presetExpiries: undefined, defaultExpiry: undefined, scopeOptions: undefined, requireCurrentPassword: false, currentPasswordLabel: undefined,
  remove: undefined, menu: undefined, onCreate: undefined, columnLabel: 'Access', workspaces: () => [], activeWorkspace: null, idleDays: 90, statuses: () => ['active', 'expired'], first: 10, title: 'API tokens',
})
const slots = defineSlots<{
  /** The application's own column (and a phone's second line): `token`, `phone`. */
  column?(props: { token: TokenListItem; phone: boolean }): unknown
  /** More of a row's details under its dates. */
  details?(props: { token: TokenListItem }): unknown
  /** The application's line under a new token in its reveal: a link to its API documentation. */
  docs?(): unknown
}>()

const phone = useMediaQuery('(max-width: 767px)')
const toast = useToast()
const confirm = useConfirmAction()
// Read anew every time the page opens: the manager outlives it, and tokens are
// made and revoked elsewhere. In another workspace the old rows go first: under
// the scaffold the manager drops them itself and the page is drawn anew; drawn
// where it stays, it follows the scope or, without one, `activeWorkspace`.
const scope = useWorkspaceScope()
onMounted(() => void props.manager.load())
watch(() => scope.value || String(props.activeWorkspace ?? ''), () => {
  open.value = null
  l.sel.picked.value = new Set()
  props.manager.clear()
  void props.manager.load()
}, { flush: 'post' })

const DAY = 86_400_000
const word = (status: string) => status.charAt(0).toUpperCase() + status.slice(1)
const statusLabel = (item: TokenListItem) => (item.status === 'expired' && item.expires ? `Expired ${shortDay(item.expires)}` : word(item.status))
const masked = (item: TokenListItem) => `${item.prefix}••••${item.last4}`
const live = (item: TokenListItem) => item.status === 'active'
// The table's expiry: how far off it is and nothing else ("in 5 days"; the
// moment is in the row's details and the tooltip), a warning within a week
// (the calendar days the text counts), danger once it has passed; "never"
// without one; a revoked token's is moot.
function expiry(item: TokenListItem): { text: string; tone: 'warning' | 'danger' | null } {
  if (item.status === 'revoked') return { text: '—', tone: null }
  const expires = item.expires
  if (item.status === 'expired' || (expires && Date.parse(expires) <= Date.now())) return { text: 'expired', tone: 'danger' }
  if (!expires) return { text: 'never', tone: null }
  return { text: relative(expires), tone: daysUntil(expires) <= 7 ? 'warning' : null }
}
const expiryTitle = (item: TokenListItem) => (item.status !== 'revoked' && item.expires ? exact(item.expires) : undefined)
const idle = (item: TokenListItem) => Date.now() - Date.parse(item.last_used ?? item.created ?? '') >= props.idleDays * DAY

const all = computed(() => [...props.manager.tokens.value])
// The kit's Workspace column: the application passed its workspaces, the
// server says each token's, and the application has no column of its own.
const workspaceColumn = computed(() => !slots.column && props.workspaces.length > 0 && all.value.some(item => item.workspace_id != null))
const workspaceNames = computed(() => new Map(props.workspaces.map(one => [one.id, one.name] as const)))
function workspaceName(item: TokenListItem): string {
  if (item.workspace_id == null) return '—'
  return workspaceNames.value.get(String(item.workspace_id)) ?? 'a workspace you left'
}
const unused = ref(false)
const l = useSettingsList({
  all,
  text: item => [item.name, item.last4, item.prefix + item.last4, ...(workspaceColumn.value ? [workspaceName(item)] : [])],
  segments: [
    ...props.statuses.map(value => ({ value, label: word(value), test: (item: TokenListItem) => item.status === value })),
    { value: 'all', label: 'All', test: () => true },
  ],
  segment: 'active',
  sorts: {
    name: { value: item => item.name.toLocaleLowerCase(), first: 1 },
    lastUsed: { value: item => item.last_used ?? '', first: -1 },
    // The soonest first; one that never expires after every date, a revoked one (its expiry moot) after those.
    expires: { value: item => (item.status === 'revoked' ? '\uffff\uffff' : item.expires ?? '\uffff'), first: 1 },
    created: { value: item => item.created ?? '', first: -1 },
  },
  created: item => item.created ?? '',
  canPick: item => live(item) || Boolean(props.remove),
  filter: () => (unused.value ? idle : null),
  first: props.first,
})
// The chip counts the segment's idle tokens, whatever the box says.
const idleCount = computed(() => {
  const segment = l.segment.value
  return all.value.filter(item => (segment === 'all' || item.status === segment) && idle(item)).length
})

// Revoke N (all live), Delete N (all dead), Remove N (a mix), the question saying both.
const bulk = computed(() => {
  const items = l.sel.pickedItems.value
  const alive = items.filter(live).length, dead = items.length - alive
  return { live: alive, dead, count: items.length, label: dead === 0 ? `Revoke ${alive}` : alive === 0 ? `Delete ${dead}` : `Remove ${items.length}` }
})
const n = (count: number, what = '') => `${count} ${what}${count === 1 ? 'token' : 'tokens'}`

async function revokeOne(item: TokenListItem, prefix = '') {
  if (!props.manager.openRevoke(item)) return false
  const result = await props.manager.revoke()
  if (result.status !== 'applied' && props.manager.revokeError.value) toast.error(prefix + props.manager.revokeError.value)
  return result.status === 'applied'
}
async function revoke(item: TokenListItem) {
  if (!await confirm({ title: `Revoke ${item.name}?`, content: 'Whatever uses it stops working at once.', confirmLabel: 'Revoke', tone: 'danger' })) return
  if (await revokeOne(item)) toast.success('Token revoked')
  if (open.value === item.id) open.value = null
}
async function drop(item: TokenListItem) {
  if (!props.remove) return
  if (!await confirm({ title: `Delete ${item.name}?`, content: 'It leaves the list for good.', confirmLabel: 'Delete', tone: 'danger' })) return
  if (!await removeOne(item)) return
  await props.manager.load()
  if (open.value === item.id) open.value = null
  toast.success('Token deleted')
}
/** `remove` for one dead token; a refusal is worded as the manager words a revoke's (`errorMessage`, operation `remove`). */
async function removeOne(item: TokenListItem, prefix = ''): Promise<boolean> {
  try {
    await props.remove!(item)
    return true
  } catch (error) {
    toast.error(prefix + (props.manager.describeError?.(error, 'remove') ?? requestFailureMessage(error, 'Token deletion failed')))
    return false
  }
}
async function removePicked() {
  const items = l.sel.pickedItems.value
  const { live: alive, dead, label } = bulk.value
  if (!items.length) return
  const ok = await confirm({
    title: dead === 0 ? `Revoke ${n(alive)}?` : alive === 0 ? `Delete ${n(dead, 'expired ')}?` : `Remove ${n(items.length)}?`,
    content: dead === 0 ? `Whatever uses ${alive === 1 ? 'it' : 'them'} stops working at once.`
      : alive === 0 ? `${dead === 1 ? 'It leaves' : 'They leave'} the list for good.`
        : `This revokes ${n(alive, 'active ')} (whatever uses ${alive === 1 ? 'it' : 'them'} stops working at once) and deletes ${n(dead, 'expired ')}.`,
    confirmLabel: label,
    tone: 'danger',
  })
  if (!ok) return
  // Each refusal is its own error, named; the success counts only what went
  // ("1 of 2 tokens revoked"), and the refused rows stay picked for another try.
  const refused = new Set<string>()
  for (const item of items) {
    const done = live(item) ? await revokeOne(item, `${item.name}: `) : props.remove ? await removeOne(item, `${item.name}: `) : true
    if (!done) refused.add(item.id)
  }
  if (dead) await props.manager.load()
  l.sel.picked.value = refused
  const went = items.length - refused.size
  const word = dead === 0 ? 'revoked' : alive === 0 ? 'deleted' : 'removed'
  if (went) toast.success(refused.size ? `${went} of ${n(items.length)} ${word}` : `${n(items.length)} ${word}`)
}

function menuOf(item: TokenListItem): ActionMenuOption[] {
  const own = props.menu?.(item) ?? []
  if (live(item)) return [...own, { key: 'revoke', label: 'Revoke', tone: 'danger', onSelect: () => void revoke(item) }]
  if (props.remove) return [...own, { key: 'delete', label: 'Delete', tone: 'danger', onSelect: () => void drop(item) }]
  return own
}
function startCreate() {
  if (props.onCreate) props.onCreate()
  else props.manager.openCreate()
}

// One row's details at a time, under it; Esc closes them (focus on the row) or leaves selection mode.
const open = ref<string | null>(null)
const detailId = (item: TokenListItem) => `ik-settings-tokens-detail-${item.id}`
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
    document.querySelector<HTMLElement>(`.ik-settings-tokens .ik-settings-list-table__row[data-row-id="${CSS.escape(id)}"]`)?.focus()
  }
}

const columns = computed(() => ([
  { key: 'name', label: 'Name', sort: 'name' },
  { key: 'id', label: 'ID', sort: null },
  { key: 'used', label: 'Last used', sort: 'lastUsed' },
  { key: 'expires', label: 'Expires', sort: 'expires' },
  slots.column ? { key: 'access', label: props.columnLabel, sort: null }
    : workspaceColumn.value ? { key: 'access', label: 'Workspace', sort: null }
      : { key: 'created', label: 'Created', sort: 'created' },
  { key: 'menu', label: 'Actions', sort: null },
] as { key: string; label: string; sort: string | null }[]).filter(column => (!phone.value || (column.key !== 'id' && column.key !== 'access' && column.key !== 'created' && column.key !== 'expires'))
  // Selecting, the checkboxes take the ID's place (it is in each row's details).
  && !(selecting.value && column.key === 'id')))
</script>
