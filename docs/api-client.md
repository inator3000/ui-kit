# API client

`createApiClient` provides the transport and session behavior shared by inator
frontends without defining any application endpoints. Apps keep their own API
types and thin domain methods. It is exported from both `@inator/ui-kit` and
the transport-only `@inator/ui-kit/api` entry point.

```ts
import {
  createAuthSessionController,
  createApiClient,
  createRequestScope,
  createWorkspaceStore,
  handleAuthExpiry,
  requestFailureMessage,
  withQuery,
  type EntityId,
} from '@inator/ui-kit'

export const workspaceStore = createWorkspaceStore({
  storageNamespace: 'healthinator',
})

const resolveScope = createRequestScope({
  // Canonical auth/workspace paths are included automatically.
  publicPaths: ['/version', '/health', '/ready'],
})

export const client = createApiClient({
  baseUrl: import.meta.env.VITE_API_URL ?? '/api',
  storageNamespace: 'healthinator',
  requestScope: resolveScope,
  workspace: workspaceStore,
  onAuthExpired: ({ clearTokens }) => handleAuthExpiry({ clearTokens }),
})

export const getAccessToken = client.getAccessToken
export const setTokens = client.setTokens
export const clearTokens = client.clearTokens

export const api = {
  login: (body: { username: string; password: string }) =>
    client.post<TokenPair>('/auth/login', body),
  me: () => client.get<User>('/auth/me'),
  records: (filters: RecordFilters) =>
    client.get<RecordPage>('/records', { query: { ...filters } }),
  createRecord: (body: RecordInput) =>
    client.post<Record>('/records', body),
  upload: (form: FormData) =>
    client.request<Upload>('/uploads', { method: 'POST', body: form }),
  download: (id: EntityId) =>
    client.get<Blob>(`/files/${id}`, { responseType: 'blob' }),
}

export const session = createAuthSessionController({
  loadUser: api.me,
  hasCredentials: () => Boolean(client.getAccessToken()),
  clearCredentials: client.clearTokens,
  applyUser: (user) => {
    authStore.user = user
    if (user) workspaceStore.sync(user)
    else workspaceStore.clear()
  },
})
```

`storageNamespace: 'healthinator'` preserves the existing keys
`healthinator_access_token` and `healthinator_refresh_token`. A custom
`ApiStorage` can be injected for another persistence mechanism or tests.

`handleAuthExpiry` performs one hard redirect for concurrent expiry failures
outside the login route. On the login route itself it clears credentials and
resolves normally, allowing `/auth/me` or similar session probes to return
their original `401` instead of remaining pending.

## Session deadlines, probes, and sign-in errors

`createApiClient` applies a 15-second deadline to `/auth/me` and the configured
refresh endpoint by default. Domain requests remain unbounded unless the caller
supplies its own `signal`. This replaces per-application
`fetchWithSessionTimeout` wrappers:

```ts
createApiClient({
  storageNamespace: 'example',
  session: {
    timeoutMs: 15_000,
    paths: ['/session/me', '/bootstrap/*'],
  },
})
```

`paths` replaces the default `/auth/me` matcher; the configured refresh path is
always included. Exact string rules do not match sibling routes, while a
trailing `/*` matches both a collection and its descendants. An explicit
request `signal` takes precedence over the default session deadline. Use
`session: false` only for a compatibility exception that intentionally keeps
session traffic unbounded.

Use `createAuthSessionController` for bootstrap, retry, and the `/auth/me`
step after login or registration. It deliberately distinguishes invalid
credentials from an unavailable service:

- `401` returns `anonymous`, clears credentials, and applies `null`;
- `403` returns `unavailable` because the credentials were understood but the
  operation was forbidden; it does not delete a valid session;
- timeouts, network errors, and `5xx` return `unavailable` without clearing
  credentials or replacing the current user;
- successful loads return `authenticated` and apply the user;
- a response superseded by a newer load or logout returns `stale` and cannot
  overwrite the newer state.

This keeps a transient `/auth/me` failure from logging out a valid saved
session or deleting tokens that were just issued by login/registration. The
caller owns presentation text and can expose a retry action:

```ts
const result = await session.load()
if (result.status === 'unavailable') {
  authStore.sessionError = 'The service could not finish loading your session.'
}
```

For the public login request itself, use the exported `isAuthFailure(error)`
predicate before showing an invalid-credentials message. It returns `true`
only for `ApiError` status `401`. A `403` is available separately through
`isAuthorizationFailure`; treating it as a bad password or expired session
would incorrectly log out an authenticated user. Network and server errors
must use an unavailable-service message. Call `session.clear()` on logout so
pending session probes are invalidated before they can mutate app state. If an
app replaces credentials outside a new `session.load()`, call
`session.invalidate()` before that replacement.

## Error classification and presentation

Use the shared status predicates instead of repeating `instanceof ApiError`
checks in each API module:

- `isAuthenticationFailure` / the compatible `isAuthFailure`: `401`;
- `isAuthorizationFailure`: `403`;
- `isClientFailure`: any `4xx`;
- `isNotFoundFailure`: `404`;
- `isConflictFailure`: `409`;
- `isServerFailure`: any `5xx`;
- `isTimeoutFailure` and `isAbortFailure`: transport deadline/cancellation.

`errorMessage(error, fallback)` preserves a useful API/runtime message.
`requestFailureMessage(error, fallback)` is the normal UI helper: it preserves
expected `4xx` details, masks server internals behind stable unavailable copy,
and gives timeouts/network failures consistent messages.

```ts
try {
  await api.createRecord(input)
} catch (error) {
  message.error(requestFailureMessage(error, 'Record creation failed'))
}
```

The optional third argument overrides the service-unavailable, timeout, or
unreachable copy without changing classification.

## Request behavior

- Authenticated requests add the current bearer token by default.
- The optional `requestScope` resolver supplies endpoint-specific auth and
  workspace defaults; explicit request flags still win.
- Concurrent `401` responses share one refresh request. After token rotation,
  each original request is retried at most once.
- `auth: false` sends no stored bearer token and never refreshes. Use it for
  login, registration, version, and other public routes.
- `refresh: false` still sends the access token but returns a typed `ApiError`
  on `401`, allowing a specialized caller to own recovery.
- `json` (or `post`/`put`/`patch`) serializes JSON and sets its content type.
  A `FormData` body removes a configured default content type so the browser
  can generate the multipart boundary.
- JSON, text, binary `Blob`, `ArrayBuffer`, raw `Response`, `204`, and `205`
  responses are supported through `responseType`. `auto` uses Content-Type.
- FastAPI `detail`, including validation arrays, is normalized into
  `ApiError.detail`; the original parsed value remains in `ApiError.body`.

Query parameters can be passed on a request or built separately:

```ts
client.get('/records', {
  query: { cursor, limit: 50, status: ['active', 'paused'] },
})

withQuery('/records?sort=newest#history', {
  status: ['active', 'paused'],
  include_hidden: false,
})
```

`null`, `undefined`, and empty strings are omitted. Zero and `false` are kept;
array values become repeated parameters and `Date` values use ISO 8601.

## Canonical auth/workspace request scope

`createRequestScope` owns the fleet-wide endpoint rules:

- `/auth/login`, `/auth/register`, and `/auth/refresh` are public and
  workspace-free;
- `/auth/me`, `/workspaces`, `/workspaces/*`, `/invites`, and `/invites/*`
  are authenticated but workspace-free;
- everything else is authenticated and carries the active workspace.

Queries, hashes, a trailing slash, and a missing leading slash are normalized.
Exact strings cannot accidentally classify `/workspaceship`; use a trailing
`/*`, `RegExp`, or callback for a subtree/custom contract.

```ts
const resolveScope = createRequestScope({
  publicPaths: ['/version', /^\/health(?:\/|$)/],
  workspaceFreePaths: ['/admin/*'],
})

const client = createApiClient({
  storageNamespace: 'example',
  requestScope: resolveScope,
  workspace: workspaceStore,
})
```

The configured arrays add to canonical rules. Set `includeDefaults: false`
only when an application has a genuinely different auth contract. Omitting
`requestScope` preserves the original client behavior where every request is
authenticated/workspace-aware unless its call supplies explicit flags.

## Custom refresh contracts

The default refresh call is `POST /auth/refresh` with
`{ "refresh_token": "..." }` and expects `access_token` plus `refresh_token`.
Both sides can be adapted without coupling the shared client to an app:

```ts
createApiClient({
  storageNamespace: 'example',
  refresh: {
    path: '/session/rotate',
    createBody: (token) => ({ token }),
    parseTokens: (payload) => ({
      accessToken: payload.access,
      refreshToken: payload.refresh,
    }),
  },
})
```

Set `refresh: false` on the client only when the application has no refresh
credentials at all.

## Workspace context

`createWorkspaceStore` keeps the selected workspace in `sessionStorage`, so
different tabs can use different workspaces without changing the JWT. After
`/auth/me`, reconcile the server-provided memberships before loading domain
data:

```ts
const user = await api.me()
workspaceStore.sync({
  workspaces: user.workspaces,
  default_workspace_id: user.default_workspace_id,
})
```

The store preserves a still-valid tab selection. Otherwise it chooses the
server default, then the only available workspace, or leaves the selection
empty when an explicit choice is required. `setActiveWorkspace` rejects IDs
that are absent from the latest bootstrap payload, and `clear` removes all
tab-local workspace state on logout.

When configured with a workspace store, the API client adds
`X-Workspace-ID` to scoped authenticated requests. It never adds the header to
token refreshes or requests with `auth: false`. With `createRequestScope`,
canonical auth, workspace-management, and invite endpoints opt out
automatically. Explicit flags remain available for one-off application paths:

```ts
client.get('/instance/config', { workspace: false })
client.get('/public-export', { auth: false })
```

If no active workspace is selected, the header is omitted so a backend may
apply its single-membership fallback. Request headers supplied explicitly are
never overwritten.
