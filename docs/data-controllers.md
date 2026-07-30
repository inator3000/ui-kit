# Shared data lifecycle controllers

`@inator/ui-kit` owns two repeated frontend lifecycles without taking ownership
of application endpoints, filters, permissions, or response adapters:

- `useCursorPager` for reset/append cursor pagination;
- `useTokenManager` and `useInviteManager` for credential list and modal state.

Every network method is injected by the application. The supplied request
context includes an `AbortSignal`; pass it through when the local transport
supports cancellation. Generation checks still prevent a response from an
older request from changing current state when cancellation is unavailable.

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

## Token and invite managers

The typed managers compose directly with the shared credential components.
They require normalized shared list items, so endpoint-specific fields stay in
the adapter:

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
- `clear()` aborts pending work and erases list, modal, error, and reveal state.

Applications still own permission checks and rendering. Do not call or expose
create/revoke controls when the current role lacks access. The managers do not
infer roles, workspace headers, endpoint paths, expiry rules, or toast copy.

`useCredentialManager` is the generic underlying composable when another
credential-like resource needs the same lifecycle. Token and invite consumers
should prefer their typed wrappers.
