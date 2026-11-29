# Shared data lifecycle controllers

`@inator/ui-kit` owns two repeated frontend lifecycles without taking ownership
of application endpoints, filters, permissions, or response adapters:

- `useScopedLoader` (with `useRequestGate`) for data that belongs to a
  workspace or a route id;
- `useCursorPager` for reset/append cursor pagination, with `AutoLoadMore` to
  load its next page as the page scroll nears the end of a list and
  `useTableAutoLoad` to load it as a table nears its end;
- `useTokenManager` and `useInviteManager` for credential list and modal state.

Every network method is injected by the application. The supplied request
context includes an `AbortSignal`; pass it through when the local transport
supports cancellation. Generation checks still prevent a response from an
older request from changing current state when cancellation is unavailable.

`useScopedLoader`, `useRequestGate`, `useCursorPager` (with `AutoLoadMore`)
and `usePolling` are exported from `@inator/ui-kit/v2` too, the same modules:
an application on v2 imports them from there and needs no root import for
them (docs/v2.md, "Leaving naive-ui").

## Scope-bound loads

A list or detail view loads data that belongs to something the user can
leave: the active workspace, a route id. `useScopedLoader` owns the lifecycle
around `createLatestRequestGate` that such views otherwise repeat: the
latest request wins, a response for a scope the user has left is dropped,
`loading` and `error` follow the latest request, the view's state is cleared
when the scope changes, and unmount drops whatever is still in flight.

```ts
import { useScopedLoader } from '@inator/ui-kit'
import { requestFailureMessage } from '@inator/ui-kit/api'

const domains = ref<Domain[]>([])
const list = useScopedLoader({
  scope: () => auth.activeWorkspaceId,
  load: (_workspaceId, { signal }) => api.getDomains({ signal }),
  apply: (next) => { domains.value = next },
  reset: () => {
    domains.value = []
    showModal.value = false
  },
  errorMessage: (error) => requestFailureMessage(error, 'Domains could not be loaded'),
})
// list.loading, list.error, list.load()
```

- `scope` returns the workspace id, or a tuple such as
  `[workspaceId, route.params.id]`; a tuple is compared by value, so a query
  change that keeps the id neither reloads nor drops the request in flight.
  `null` or `undefined` means there is nothing to load: the loader calls
  `reset`, stays idle and `load()` resolves `true`.
- `load` receives the scope and an `AbortSignal` that aborts when a newer load
  starts, the scope changes or the owner unmounts. Pass it on when the
  transport supports it; the gate drops the response either way.
- `apply` runs only for the latest request of the current scope. An error it
  throws is reported like a failed load, so an adapter can reject a response
  (`if (page.status === 'rejected') throw page.reason`) after applying the
  parts that did arrive.
- A scope change drops the request in flight, clears `loading` and `error`
  and calls `reset` at once, before anything renders. `resetOn: 'scope'` (the
  default) keeps the old rows on screen during a reload in the same scope;
  `resetOn: 'load'` also calls `reset` before every load, for a detail view
  that must not show the previous record. `reset` also runs whenever there is
  no scope.
- `load()` resolves `true` when the value was applied, the request was
  superseded, or there is no scope, and `false` only when this request failed
  and `error` is set. Use it for "Saved, but the list could not be refreshed".
- The loader loads at once and after every scope change, once per burst of
  changes (a switch and a revert in the same tick reloads the original
  scope). `immediate: false` leaves loading to explicit `load()` calls; a
  scope change still drops the request and resets as above.

`useRequestGate({ abortable, invalidateOn })` is the lifecycle half on its own,
for requests that are not a load: a mutation, a dialog's preview, a lookup.
It returns `createLatestRequestGate()` (or, with `abortable: true`,
`createAbortableRequestGate()`) that is invalidated when the owning component
or effect scope is disposed, and synchronously whenever a source in
`invalidateOn` changes. `isScopeActive()` is false once the owner is gone.

```ts
const preview = useRequestGate({ abortable: true, invalidateOn: showModal })
const request = preview.start()
const result = await api.preview(file, { signal: request.signal })
if (request.isCurrent()) previewResult.value = result
```

Pass several sources as an array (`invalidateOn: [routeId, workspaceId]`), not
as a getter that builds a new array: such a getter changes on every
re-evaluation.

## Polling

`usePolling(task, { intervalMs, immediate, pauseWhenHidden, enabled })` runs
`task` now (unless `immediate: false`) and then `intervalMs` after each run
ends, so:

- one run at a time: a tick that falls inside a slow request is skipped, and
  responses cannot come back out of order the way overlapping `setInterval`
  requests can;
- a hidden tab does not poll (`pauseWhenHidden`, default true) and runs at once
  when it is shown again;
- `enabled` (a ref or getter) pauses polling while it is false and runs at once
  when it turns true;
- a failing run does not stop polling: `task` shows its own error;
- polling stops with the component or effect scope.

It returns `{ running, refresh, stop, start }`. `refresh()` runs now unless a
run is in flight and restarts the interval after it.

```ts
import { usePolling } from '@inator/ui-kit'

const { running } = usePolling(load, { intervalMs: 30_000 })
```

Use it for auto-refreshing lists and status pages instead of
`setInterval(load, N)`.

## Cursor pagination

The canonical page contract is:

```ts
interface CursorPage<T> {
  items: readonly T[]
  next_cursor: string | null
  has_more: boolean
  total?: number | null
}

interface CountedCursorPage<T> extends CursorPage<T> {
  total: number | null
}
```

`total` is opt-in because an exact filtered count can be expensive. Counted
endpoints should return it on the first page and may return `null` on
continuations. The pager captures an accepted first-page count and keeps it
while appending pages whose count is `null` or omitted.

Create one pager per independently filtered list:

```ts
import { requestFailureMessage, useCursorPager } from '@inator/ui-kit'

const monitorsPager = useCursorPager<CertMonitor>({
  fetchPage: (cursor, { signal }) => api.listMonitors(
    { cursor, limit: 50 },
    { signal },
  ),
  mergeItems: (current, incoming) =>
    mergeUniqueById(incoming, current),
  errorMessage: (error, phase) => requestFailureMessage(
    error,
    phase === 'reset' ? 'Failed to load monitors' : 'Failed to load more monitors',
  ),
})

const {
  items: monitors,
  loading,
  loadingMore,
  loadError,
  loadMoreError,
  nextCursor,
  hasMore,
  total,
} = monitorsPager

onMounted(() => void monitorsPager.reset())
watch(filters, () => void monitorsPager.reset())
```

The API adapter above is illustrative: keep the real endpoint signature and
filter serialization in the application.

Reset the pager whenever what the list finds changes (its query, filters or
order), so that no cursor of the old listing is sent with the new one. A next
page whose cursor the server still refuses (400 with backend-kit's
`invalid_cursor` or a `cursor_*` code) starts the list over from its first
page by itself, once; refused again, `loadMoreError` says so and `append()`
("Try again") starts over rather than send that cursor again. Pass
`restartOnRefusedCursor: false` to handle a refused cursor yourself.

When an endpoint returns page-level metadata, pass the concrete page type as
the second generic. The fetcher and every applied result retain that subtype:

```ts
interface MonitorPage extends CursorPage<CertMonitor> {
  summary: MonitorSummary
}

const monitorsPager = useCursorPager<CertMonitor, MonitorPage>({
  fetchPage: (cursor, { signal }) => api.listMonitors(
    { cursor, limit: 50 },
    { signal },
  ),
})

const result = await monitorsPager.reset()
if (result.status === 'applied') {
  summary.value = result.page.summary
}
```

Lifecycle guarantees:

- `reset()` invalidates and aborts older reset/append requests. It resets the
  cursor chain immediately and replaces items only after the new first page is
  accepted. Existing items remain visible if that refresh fails.
- `append()` shares one in-flight request, appends to the accepted current
  generation, leaves a network-failed cursor retryable, and preserves the
  accepted `total` when continuation pages omit it or return `null`.
- `has_more: true` requires a non-empty cursor that has not appeared anywhere
  in the current chain. A repeated `A → B → A` cursor is rejected before its
  items are appended, and pagination stops until the next `reset()`.
- `mergeItems` is application-owned. Omit it for simple concatenation; inject a
  keyed merge when pages can overlap.
- A new `reset()` clears the previous count immediately. Only its accepted
  first page may install a new count, so stale or failed requests cannot leave
  metadata from an older filter scope visible.
- `clear()` aborts work and eagerly restores empty state, including `total`.
  Scope disposal calls it automatically.

Each method resolves to a discriminated result with `applied`, `failed`,
`stale`, or `skipped` status. UI normally binds the exposed state; use the
result when an application also needs a toast or telemetry.

### Loading the next page as a table nears its end

A height-bounded `NDataTable` (`:max-height` from `useTableHeight`) fed by a
pager loads its next page with `useTableAutoLoad`, instead of a scroll
handler of its own:

```vue
<script setup lang="ts">
import { useTemplateRef } from 'vue'
import { NDataTable } from 'naive-ui'
import { useCursorPager, useTableAutoLoad, useTableHeight } from '@inator/ui-kit'

const pager = useCursorPager<Domain>({ fetchPage: (cursor, { signal }) => api.listDomains({ cursor }, { signal }) })
const tableHeight = useTableHeight(330)
const tableBox = useTemplateRef<HTMLElement>('tableBox')
// rows: the rows the table shows, when the app hides some (deleted ones).
const autoLoad = useTableAutoLoad(pager, { container: tableBox, aheadPx: 400, rows: () => shownDomains.value })
</script>

<template>
  <div ref="tableBox">
    <NDataTable :data="shownDomains" :max-height="tableHeight" virtual-scroll @scroll="autoLoad.onScroll" ... />
  </div>
</template>
```

- The next page is asked for when the table body is scrolled within `aheadPx`
  (default 400, `TABLE_AUTO_LOAD_AHEAD_PX`) of its last row.
- It is also asked for without a scroll, while the rows do not reach that
  far: after the first page and every later one, whenever the shown rows
  change (a delete that removes rows locally), and when the pager becomes
  ready again. A tall screen keeps loading until the table is full.
- It never asks while a page loads, past the last page, or after a failed
  page: show `pager.loadMoreError` with a "Try again" that calls
  `pager.append()`; auto-load resumes once that page loads.
- `container` is required: it is how the table is measured when nothing
  scrolled. `check()` measures on demand.
- A table that is mounted hidden (`v-show`, a collapsed card, a tab rendered
  with `display-directive="show"`) has no height and loads nothing past the
  first page; call `check()` when it is shown.
- Scrolling back to the top for a new search stays with the application
  (`DataTableInst.scrollTo({ top: 0 })`).

### Loading the next page as the page scroll nears the end

A list that grows with the page itself (a card grid, a feed) puts
`AutoLoadMore` right after its last item. It asks for the next page once it
is within `aheadPx` (default 600, `PAGE_AUTO_LOAD_AHEAD_PX`) below the
bottom of the box it scrolls in, through an `IntersectionObserver`; there
is no scroll handler to write:

```vue
<script setup lang="ts">
import { AutoLoadMore, useCursorPager } from '@inator/ui-kit'

const pager = useCursorPager<Title>({ fetchPage: (cursor, { signal }) => api.listTitles({ cursor }, { signal }) })
</script>

<template>
  <div class="grid">
    <TitleCard v-for="title in pager.items.value" :key="title.id" :title="title" />
  </div>
  <AutoLoadMore :pager="pager" :ahead-px="800" />
</template>
```

- While the list does not fill the screen, the next page follows the last
  one without a scroll (after the first page and every later one, and when a
  retry succeeds).
- It never asks while a page loads, past the last page, or after a failed
  page. A failed page shows its `loadMoreError` with a visible "Try again"
  button, which retries it; auto-load resumes once that page loads.
- A page that adds no items (every result filtered or merged away, as a
  search that mixes in results the application drops can do) leaves the
  end of the list where it was. Rather than asking again at once for as
  long as the server says there is more, auto-load pauses and the
  "Load more" button shows; a press asks for the next page and resumes
  auto-load, and so does a reset of the pager (a new search). This needs
  the pager's `items`, which `useCursorPager` has; an adapter passes them as
  `items`.
- The keyboard and screen readers keep a way to the next page: the row holds
  a "Load more" button that stays in the Tab order and shows when the
  keyboard reaches it ("Try again" after a failure is the same button, so
  focus stays on it from page to page), and a status that says
  "Loading more…" while a page loads. Without `IntersectionObserver` the
  button is always shown and nothing loads by itself.
- `label`, `loading-label` and `retry-label` change the texts. `pager` and
  `ahead-px` are followed when they change: a different list shown in the
  same place (`:pager="searching ? searchPager : libraryPager"`) is checked
  at once.
- The pager is anything with `hasMore`, `canAppend`, `loadingMore`,
  `loadMoreError` (refs or getters) and `append()`; `useCursorPager`'s
  result fits as it is. A pager of numbered pages adapts with getters:

  ```ts
  const tmdbPager: PageAutoLoadPager = {
    hasMore: () => page.value < totalPages.value,
    canAppend: () => page.value < totalPages.value && !searching.value,
    loadingMore: () => searching.value && page.value > 1,
    loadMoreError: () => moreError.value,
    append: () => loadPage(page.value + 1),
    items: () => results.value,
  }
  ```

- The look-ahead counts from the bottom of the box the list scrolls in: the
  nearest ancestor with `overflow-y` auto or scroll whose content is taller
  than it (the kit's app layouts scroll their content area: naive's layout
  scrollbar on desktops, `.ak-app-mobile-content-scroll` on phones), else
  the viewport. A wrapper that grows with the list (one with only
  `overflow-x: hidden`, whose `overflow-y` CSS computes to auto) is passed
  over. The box is looked up again after every page, as the list grows into
  its scrolling. A height-bounded table uses `useTableAutoLoad` above.
- A list that is mounted hidden (`display: none`) loads nothing past its
  first page; call `check()` on the component (or on `usePageAutoLoad`'s
  result) when it is shown. `usePageAutoLoad(pager, { aheadPx })` is the
  composable under the component, for an application that draws the row
  itself: bind its `sentinel` to the element after the last item, show a
  button that calls `loadNext()` at least while `paused` is true; `pager`
  and `aheadPx` may be refs or getters.

## Token and invite managers

The typed managers compose directly with the shared credential components.
An application on backend-kit's `/tokens` and `/invites` routes needs no
adapter: `createKitRoutes` from `@inator/ui-kit/api` is the three calls of
each manager, typed by the kit.

```ts
import { requestFailureMessage, useInviteManager, useTokenManager } from '@inator/ui-kit'
import { createKitRoutes } from '@inator/ui-kit/api'

const kit = createKitRoutes<User>(apiContext.transport)
const tokenManager = useTokenManager({
  ...kit.tokens,
  errorMessage: (error, operation) => requestFailureMessage(error, `Tokens: ${operation} failed`),
})
const inviteManager = useInviteManager(kit.invites)
```

Replace one call and keep the rest when the application adds something of
its own, for example the workspace's name in the reveal of a new token:

```ts
const tokenManager = useTokenManager({
  ...kit.tokens,
  async create(payload, context) {
    const created = await kit.tokens.create(payload, context)
    const name = `${created.item.name} · workspace: ${workspaceName.value}`
    return { ...created, reveal: { ...created.reveal, meta: { ...created.reveal.meta, name } } }
  },
})
```

See [Kit-owned routes](api-client.md#kit-owned-routes) for what is sent.

A hand-written adapter is still what an endpoint of the application's own
needs. The managers require normalized shared list items, so
endpoint-specific fields stay in the adapter:

```ts
import {
  requestFailureMessage,
  useTokenManager,
  type TokenListItem,
} from '@inator/ui-kit'

function toTokenListItem(token: ApiToken): TokenListItem {
  return {
    id: token.id,
    name: token.name,
    prefix: token.prefix,
    last4: token.last4,
    created: token.created ?? '',
    last_used: token.last_used,
    status: token.status,
  }
}

const tokenManager = useTokenManager({
  list: async ({ signal }) =>
    (await api.listTokens({ signal })).map(toTokenListItem),
  create: async (payload, { signal }) => {
    const created = await api.createToken(payload, { signal })
    return {
      item: toTokenListItem(created),
      reveal: {
        token: created.plaintext,
        meta: { name: created.name, expires: created.expires },
      },
    }
  },
  revoke: (token, { signal }) => api.revokeToken(token.id, { signal }),
  errorMessage: (error, operation) => requestFailureMessage(
    error,
    operation === 'load'
      ? 'API tokens could not be loaded'
      : operation === 'create'
        ? 'Token creation failed'
        : operation === 'remove'
          ? 'Token deletion failed'
          : 'Token revocation failed',
  ),
})

const {
  tokens,
  loading: tokensLoading,
  loadError: tokensError,
  createOpen: tokenCreateOpen,
  creating: tokenCreateLoading,
  createError: tokenCreateError,
  reveal: tokenReveal,
  revokeTarget: tokenRevoking,
  revoking: tokenRevokeLoading,
  revokeError: tokenRevokeError,
} = tokenManager
```

Existing Settings refs map directly:

| Repeated application state | Manager state |
| --- | --- |
| `tokens`, `invites` | `tokens`, `invites` |
| `tokensLoading`, `invitesLoading` | `loading` |
| `tokensError`, `invitesError` | `loadError` |
| `tokenCreateOpen`, `inviteCreateOpen` | `createOpen` |
| `tokenCreateLoading`, `inviteCreateLoading` | `creating` |
| `tokenReveal`, `inviteReveal` | `reveal` |
| `tokenRevoking`, `inviteRevoking` | `revokeTarget` |
| `tokenRevokeLoading`, `inviteRevokeLoading` | `revoking` |

Bind the controller methods instead of assigning modal refs directly:

```vue
<TokenList
  :tokens="tokens"
  :loading="tokensLoading"
  @create="tokenManager.openCreate"
  @revoke="tokenManager.openRevoke"
/>
<CreateTokenModal
  v-if="tokenCreateOpen"
  :loading="tokenCreateLoading"
  @close="tokenManager.closeCreate"
  @submit="tokenManager.create"
/>
<TokenRevealModal
  v-if="tokenReveal"
  :token="tokenReveal.token"
  :meta="tokenReveal.meta"
  @close="tokenManager.closeReveal"
/>
<RevokeTokenModal
  v-if="tokenRevoking"
  :token="tokenRevoking"
  :loading="tokenRevokeLoading"
  @close="tokenManager.closeRevoke"
  @confirm="tokenManager.revoke"
/>
```

`useInviteManager` has the same state and methods, exposes `invites`, and
expects a created result shaped as:

```ts
{
  item: InviteListItem
  reveal: {
    code: string
    meta: InviteRevealMeta
  }
}
```

Mutation behavior is intentional:

- create and revoke are single-flight and lock modal dismissal while busy;
- create upserts the returned item and stores its show-once reveal before
  refreshing the list;
- revoke marks the selected item as `revoked` before refreshing;
- a successful mutation remains `applied` when its follow-up refresh fails.
  The optimistic item/reveal is retained, `loadError` describes the stale list,
  and `result.refresh.status` is `failed`;
- a failed revoke keeps its target open and populates `revokeError`;
- `describeError(error, operation)` words a refusal as the manager does
  (the app's `errorMessage`, else the default) for a request the page makes
  itself: `SettingsTokensPage` toasts a refused Delete of a dead token with
  operation `remove` (default "Credential deletion failed"). Give `remove`
  its own branch in `errorMessage`, or it is worded as your last branch;
- `clear()` aborts pending work and erases list, modal, error, and reveal state.

Applications still own permission checks and rendering. Do not call or expose
create/revoke controls when the current role lacks access. The managers do not
infer roles, workspace headers, endpoint paths, expiry rules, or toast copy.

`useCredentialManager` is the generic underlying composable when another
credential-like resource needs the same lifecycle. Token and invite consumers
should prefer their typed wrappers.
