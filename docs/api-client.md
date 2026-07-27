# API client

`createApiClient` provides the transport and session behavior shared by inator
frontends without defining any application endpoints. Apps keep their own API
types and thin domain methods. It is exported from both `@inator/ui-kit` and
the transport-only `@inator/ui-kit/api` entry point.

```ts
import {
  createAuthSessionController,
  createApiClient,
  createWorkspaceStore,
  handleAuthExpiry,
  withQuery,
  type EntityId,
} from '@inator/ui-kit'

export const workspaceStore = createWorkspaceStore({
  storageNamespace: 'healthinator',
})

export const client = createApiClient({
  baseUrl: import.meta.env.VITE_API_URL ?? '/api',
  storageNamespace: 'healthinator',
  workspace: workspaceStore,
  onAuthExpired: ({ clearTokens }) => handleAuthExpiry({ clearTokens }),
})

export const getAccessToken = client.getAccessToken
export const setTokens = client.setTokens
export const clearTokens = client.clearTokens

export const api = {
  login: (body: { username: string; password: string }) =>
    client.post<TokenPair>('/auth/login', body, { auth: false, refresh: false }),
  me: () => client.get<User>('/auth/me', { workspace: false }),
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

## Session probes and sign-in errors

Use `createAuthSessionController` for bootstrap, retry, and the `/auth/me`
step after login or registration. It deliberately distinguishes invalid
credentials from an unavailable service:

- `401`/`403` returns `anonymous`, clears credentials, and applies `null`.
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
only for `ApiError` status `401` or `403`; network and server errors must use
an unavailable-service message. Call `session.clear()` on logout so pending
session probes are invalidated before they can mutate app state. If an app
replaces credentials outside a new `session.load()`, call
`session.invalidate()` before that replacement.

## Request behavior

- Authenticated requests add the current bearer token by default.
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
`X-Workspace-ID` to authenticated requests. It never adds the header to token
refreshes or requests with `auth: false`. Use `workspace: false` for
authenticated system endpoints such as `/auth/me`, workspace management,
version, and health checks:

```ts
client.get('/auth/me', { workspace: false })
client.get('/workspaces', { workspace: false })
```

If no active workspace is selected, the header is omitted so a backend may
apply its single-membership fallback. Request headers supplied explicitly are
never overwritten.
