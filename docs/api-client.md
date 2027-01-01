# API client

`createApiClient` provides the transport and session behavior shared by inator
frontends without defining any application endpoints. Apps keep their own API
types and thin domain methods. It is exported from both `@inator3000/ui-kit` and
the transport-only `@inator3000/ui-kit/api` entry point.

```ts
import {
  createApiClient,
  createAuthStoreController,
  createRequestScope,
  createWorkspaceStore,
  handleAuthExpiry,
  requestFailureMessage,
  withQuery,
  type EntityId,
} from '@inator3000/ui-kit/api'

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

export const auth = createAuthStoreController({
  loadUser: api.me,
  hasCredentials: () => Boolean(client.getAccessToken()),
  clearCredentials: client.clearTokens,
  // Token mode keeps no server session: signing out drops the tokens.
  logoutSession: async () => {},
  workspace: workspaceStore,
})
```

`storageNamespace: 'healthinator'` preserves the existing keys
`healthinator_access_token` and `healthinator_refresh_token`. A custom
`ApiStorage` can be injected for another persistence mechanism or tests.

## HttpOnly refresh-cookie mode

Set `browserSession: true` when the backend uses the shared
`BrowserSessionConfig` contract:

```ts
export const client = createApiClient({
  baseUrl: import.meta.env.VITE_API_URL ?? '/api',
  storageNamespace: 'healthinator',
  browserSession: true,
  requestScope: resolveScope,
  workspace: workspaceStore,
  onAuthExpired: ({ clearTokens }) => handleAuthExpiry({ clearTokens }),
})

type AccessTokenResponse = { access_token: string }

export const api = {
  login: (body: { username: string; password: string }) =>
    client.post<AccessTokenResponse>('/auth/login', body),
  me: () => client.get<User>('/auth/me'),
}

export const auth = createAuthStoreController({
  loadUser: api.me,
  // Cookie presence is intentionally invisible to JavaScript. Restore the
  // in-memory access token before probing `/auth/me`.
  hasCredentials: client.hasCredentials,
  restoreSession: client.restoreSession,
  clearCredentials: client.clearTokens,
  logoutSession: client.logout,
  revokeAllSessions: client.revokeAll,
  workspace: workspaceStore,
})

await auth.authenticate(
  () => api.login(credentials),
  client.setTokensFromResponse,
)
```

Cookie mode has the following invariants:

- login/register/refresh parsing requires only `access_token`;
- the access token exists only in the client instance's memory;
- neither access nor refresh tokens are written to `localStorage`;
- no browser-session marker or other auth state is kept in Web Storage;
  opaque `present`/`absent` revisions stay in memory and are propagated to
  other open tabs through `BroadcastChannel`;
- access/refresh tokens left in `localStorage` by the legacy client are
  deleted when the client is created and never sent to the server;
- `getCredentialState()` reports `unknown`, `present`, or `absent`;
- `restoreSession()` exchanges the HttpOnly refresh cookie before the first
  user probe, avoiding an expected `/auth/me` 401 during application startup;
- same-origin API and auth calls use `credentials: 'include'`;
- normal refresh sends no JSON body and rotates the HttpOnly cookie;
- login, registration, refresh, logout, and revoke-all cookie mutations are
  serialized within a tab and across tabs: through Web Locks, or, on plain
  http (no secure context, so no Web Locks), through short-lived claims in
  `localStorage` (below);
- logout immediately publishes an in-memory revision before its network
  request and invalidates older queued authentication responses in every open
  tab. Durability across a full reload comes from the server-side family revoke
  and expired cookies, not browser storage;
- only a refresh `401` expires credentials; a refresh `403` remains visible to
  the caller without silently logging the user out;
- a page reload has no access token or persisted auth marker; proactive restore
  proves the HttpOnly cookie with one refresh before the first user probe;
- cookie credentials are included only for the configured API origin.
  Absolute cross-origin API bases remain explicit and still depend on the
  backend's exact trusted-Origin/CORS policy.

On plain http, as on a LAN, tabs take turns through `localStorage`: each writes
a claim (`<namespace>:inator-browser-session:<origin>:turn:<id>`, a queue number
and a time, nothing secret) and removes it when its turn is over; with others
waiting it leaves its opaque revision there for the next one to read and remove
(unread, it goes 10 s later or with the next turn). Every cookie
mutation there starts about 0.1 s later, the time the claims need to reach the
other tabs. A tab closed or reloaded in its turn gives it up at once; after a
crash the others wait up to 10 s. Without usable storage tabs do not take turns.
happy-dom and jsdom have no Web Locks either, so a sign-in in a component test
takes about 0.1 s more. A setup file from the kit gives the page a stand-in:
`setupFiles: ['@inator3000/ui-kit/testing/web-locks']` in `vitest.config.ts`. It
hands a name to one holder at a time, in the order they asked, does not simulate
modes and options (`shared`, `ifAvailable`, `steal`, `signal`), and leaves real
Web Locks alone.

Manual logout requests server-cookie revocation and immediately clears local
state. Start the request first (revoke-all may need the bearer), then clear the
accepted user without waiting for the network:

```ts
session.invalidate()
const pendingLogout = client.logout() // local transport state is already empty
session.clear()
try {
  await pendingLogout
} catch {
  // Keep this page signed out. Report that server sign-out is unconfirmed;
  // reloading may restore the cookie session. Offer a retry when connected.
}
```

Revoking every device/browser session is a separate bearer-protected action:

```ts
session.invalidate()
const pendingRevoke = client.revokeAll() // captures the current bearer
session.clear()
await pendingRevoke // rejection means remote revocation remains unconfirmed
```

`revokeAll()` captures the current in-memory access token, publishes the local
logout revision, waits behind any older cookie rotation, then calls the
server. An older refresh result cannot reinstall access while revoke-all is in
flight. When the server rejects the captured token with 401 — typically one
that lapsed while the tab sat idle, since access tokens are short-lived and
bound to their session — `revokeAll()` proves the session once with the
refresh cookie and retries with the token that yields. That token is never
stored; if the renewal fails too, the first rejection is what `revokeAll()`
reports. It renews only a token this tab actually held, and only while no other
tab has signed in since the sign-out began (checked before the refresh and
again before the retry): after such a sign-in the cookie belongs to the other
account, and renewing would sign that account out everywhere. Legacy token-pair mode rejects this method rather than pretending that
a local clear revoked server credentials.

Use the `logoutPath` and `revokeAllPath` browser-session options for custom
endpoints. These paths and `refresh.path` must resolve to the configured API
origin; construction fails before any credential can be sent when an absolute
override points elsewhere. Every actual login/register/refresh/logout
mutation is checked again at request time, including custom matcher rules.
Cookie mode rejects `refresh: false`.
`authenticationPaths` configures nonstandard login/register endpoints that
mutate the session cookie. Apply auth responses with
`setTokensFromResponse(payload)`: response identity prevents a deferred or
superseded login from reinstalling access after logout/account switching. The
default cross-tab coordination can be disabled only for constrained runtimes
with `browserSession: { crossTab: false }`. Legacy mode still requires and
persists a complete access/refresh pair.

While a changed form is open (a `Modal` with `dirty`, or a mounted
`SessionEndedNotice` with `active`) the redirect waits: the form says that the
session ended and links to sign-in in another tab, the failed request rejects
with its 401, and the workspace and the page stay. Nothing is sent for the page
until `/auth/me` names the same account again (its `id`, as the auth store had
it); then the same Save works. If another account signed in, the form says that
it cannot be saved as yours. Closing the form goes to sign-in, unless the
session is back. A user without an `id`, and an application that calls
`handleAuthExpiry` itself without `whoIsBack`, go to sign-in at once.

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

> **Deprecated since 0.10.0, removed in 0.11.0:** `createAuthSessionController`,
> the probe on its own. No application uses it; `createAuthStoreController`
> runs the same probe. Calling it logs a warning.

`auth.bootstrap()`, `auth.retrySession()` and `auth.authenticate()` run the
`/auth/me` probe (`auth.session`) at startup, on retry, and after login or
registration. It deliberately distinguishes invalid credentials from an
unavailable service:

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
store owns the presentation text (`AuthStoreMessages`) and the retry:

```ts
await auth.bootstrap()
if (auth.sessionError.value) {
  // The service could not load the session: offer a retry.
  await auth.retrySession()
}
```

### A page open at an address the server refuses

inator-backend-kit ≥ 2.31 answers a browser-session request from an origin it
does not take sign-ins from with a 403 `origin_not_allowed` that names the
app's address (`expected_origin`) and whether it is configured or derived from
the request (`source`). Restoring a session there cannot work, so the store
does not call it an unavailable service: `sessionError` becomes
`messages.originNotAllowed` ("This page is open at http://127.0.0.1:9100, but
the app's address is http://localhost:9100." by default, before the
application's own `restoreUnavailable`, `authenticateUnavailable` or
`retryRejected`), and `originRefusal` holds `{ origin, expectedOrigin,
source }`. A session that loads clears it.

`SignInPage` reads the same state (one per page, since a page has one origin)
and records what its own sign-in meets. Above the form it shows the line as a
warning; for a configured address, a primary "Open http://localhost:9100"
button to the same path, query and hash there (not when the page is already
there); and a line for the admin. An address derived from the request is the
hop behind a reverse proxy, nothing a browser should open, so it gets no
button:

- `configured`: "To use this address instead, set
  BROWSER_SESSION_PUBLIC_ORIGIN in .env and restart; to keep both, add it to
  BROWSER_SESSION_ALLOWED_ORIGINS.";
- `request`: "If the app is behind a reverse proxy, the proxy must pass the
  original host and scheme (FORWARDED_ALLOW_IPS), or set
  BROWSER_SESSION_PUBLIC_ORIGIN in .env and restart."

The form shows no error of its own then, and "Retry saved session" is hidden.
An application in another language passes `originMessages` (`mismatch(here,
expected)`, `open(expected)`, `configuredHint`, `requestHint`) to the page and
`originNotAllowed` to the store. `originRefusal(error)` reads the refusal from
any `ApiError` (only an exact http(s) origin counts as an address),
`originRefusalTarget(refusal)` gives the link to the same page at a configured
address (`undefined` for a request-derived one), and
`signInError` / `registrationError` give the plain line. An older backend's
plain `{"detail": "Origin not allowed"}` is not recognised and reads as
before.

`createAuthStoreController` composes that session behavior with workspace
selection and logout without depending on Pinia. Its established
`AuthStoreMessages`, `AuthStoreControllerOptions`, and `AuthStoreController`
types remain source-compatible revoke-capable contracts: they require
`revokeAllSessions` plus `revokeUnavailable`, and expose
`logoutEverywhere()`. The factory's more specific
`AuthStoreControllerWithRevoke` return also exposes
`canLogoutEverywhere: true` for capability-aware code.

If the backend has no revoke-all endpoint, use
`AuthStoreControllerWithoutRevokeOptions`; the returned
`AuthStoreControllerWithoutRevoke` exposes `canLogoutEverywhere: false` and no
global-logout method. Code accepting either shape can use
`AuthStoreControllerCapabilityOptions` and `AuthStoreControllerCapability`.
Ordinary logout is never presented as a revoke-all substitute.

Both actions clear the accepted user/workspace in the current page before awaiting
remote completion. Rejection reports **unconfirmed remote revocation**, not a still
authenticated page-local session. A failed request may leave the HttpOnly cookie
valid: reloading can restore the session. Keep that caveat and a retry action
visible on the signed-out page; a successful retry clears the warning.
A late logout completion cannot clear a newer
signed-in account. Protected responses revalidate the session after consuming
their body as well as after headers, so delayed bodies from an old account are
rejected with `AbortError` after logout/account switching.

A profile or settings save that returns the new user goes through
`updateUser`, so a response cannot outlive its session:

```ts
async function updateProfile(data: UpdateMeIn, signal?: AbortSignal) {
  return auth.updateUser(current => api.updateMe(data, signal))
}
```

`updateUser(mutate)` passes the signed-in user to `mutate` and applies the
user it resolves to, with the same workspace synchronization and
`onUserApplied` hook as `applyUser`. It resolves to `null` and applies
nothing when nobody is signed in (then `mutate` is not called) or when the
session changed while the request ran: logout, sign-in, an account switch,
a session reload, or an `applyUser` call. A failure is rethrown only while
the session is still the one the request started in; after a change it
resolves to `null` too, so a stale error is never shown to the next account.
Overlapping updates in one session each apply in the order they finish. If
the endpoint could answer for a different account, check the id in `mutate`
and throw.

Product behavior can extend the shared lifecycle without forking it.
`onUserApplied(user, context)` receives the previous user/workspace and the
new active workspace after synchronization; `beforeLogout` runs before the
session is invalidated. Use these hooks for domain-store rebinding or a
bounded best-effort flush, while keeping endpoint and product policy local.

`onUserApplied` is not called when the user picks another workspace
(`setActiveWorkspace`, the account menu's switcher). `WorkspaceScoped` sets
the page up anew then, but a store or a connection that outlives the page
keeps the old workspace's data: clear it in
`onWorkspaceSwitched({ user, previousWorkspaceId, activeWorkspaceId })`,
which runs at each `setActiveWorkspace` that changes the workspace, before the
new page is drawn. A user loaded again into another workspace (the old one is
gone) is `onUserApplied`'s, as the example shows.

```ts
const auth = createAuthStoreController<User, EntityId>({
  // ...
  onUserApplied: (user, context) => {
    if (user?.id !== context.previousUser?.id
      || context.activeWorkspaceId !== context.previousWorkspaceId) useTasksStore().clear()
  },
  onWorkspaceSwitched: () => useTasksStore().clear(),
})
```

Public login and registration pages can use `useAuthPageController`:

```ts
const page = useAuthPageController({
  initialError: auth.sessionError,
  sessionError: () => auth.sessionError,
  hasCredentials,
  inviteQuery: () => route.query.invite,
})

await page.authenticate(
  () => auth.login(username, password),
  {
    onAuthenticated: () => router.push(safeNextPath(route.query.next)),
    mapError: error => isAuthFailure(error)
      ? 'wrong-password'
      : requestFailureMessage(error, 'Sign-in failed'),
    onError: (error, text) => {
      if (!isAuthFailure(error) && text) message.error(text)
    },
  },
)

await page.register(
  () => auth.register(appOwnedPayload),
  {
    onAuthenticated: () => router.push('/'),
    onCreatedUnverified: text => {
      message.warning(text ?? 'Account created. Sign in to continue.')
      return router.replace('/login')
    },
    mapError: appOwnedRegistrationError,
  },
)
```

The controller owns latest-request gating, loading/error refs, saved-session
retry state, invite query normalization, and session-result branching. Router
callbacks, endpoint payload mapping, error/toast copy, and product-specific
verification flows remain application-owned. Call `invalidate()` when a page
must suppress all callbacks from an outstanding request.
Only failures thrown by the endpoint request closure are passed through
`mapError` and `onError`. Failures from injected navigation, warning, or toast
callbacks propagate unchanged; they are not mislabeled as auth failures, and
the controller still resets `loading` in its `finally` path.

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
- `isTimeoutFailure` and `isAbortFailure`: transport deadline/cancellation;
- `isNetworkFailure`: the request never reached the server — `fetch`'s
  TypeError, matched by the words each runtime gives it ("Failed to fetch",
  "NetworkError when attempting to fetch resource.", "Load failed"), so a
  TypeError from application code does not count.
- `isWorkspaceRoleRefusal`: a `403` with backend-kit's code
  `workspace_read_only` or `workspace_role_invalid`: the user's role in the
  workspace does not allow the request.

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
unreachable copy without changing classification. A network failure reads
"Couldn’t reach the service. Check the connection and try again." — never
the browser's own words. `unreachable` replaces that sentence; an
`unreachablePrefix` that is set and not empty replaces it too (it used to
stand before the browser's words), and still prefixes the message of any
other runtime error.

A request the user's workspace role refuses (`isWorkspaceRoleRefusal`) reads
"Your role in this workspace does not allow this." (`ROLE_REFUSAL_MESSAGE`)
instead of the server's "Workspace role does not permit this operation". The
code does not name the role that was needed: backend-kit sends
`workspace_read_only` for a viewer's change, and for an editor at an
owner-only route (`make_require_workspace_roles`), on a read too. An
application whose only such refusal is a viewer's change passes
`roleRefusal: 'You can view this workspace but not edit it.'`. Any other
`403` keeps the server's words. Shown in a
v2 `InlineNotice` with `reveal`, a failed save is then scrolled to, focused
and read out in words the user can act on, with nothing app-local (1.70.0).

`apiErrorCode(error)` returns the machine-readable code of a failed request:
`detail.code` of backend-kit's canonical error body,
`{"detail": {"code", "message", "params"}}`. Anything else (FastAPI's
`{"detail": "Not Found"}`, a validation list, a network failure, a timeout)
has none. Branch on the code where the status is not enough, never on the
message, which is copy:

```ts
try {
  await api.resendItems(jobId)
} catch (error) {
  if (apiErrorCode(error) === 'send_job_not_found') return forgetJob(jobId)
  message.error(requestFailureMessage(error, 'Resend failed'))
}
```

## Saving only changed fields

Import `changedFields` from `@inator3000/ui-kit/v2`. Take an independent
snapshot of the editable fields when opening the form. Apply the same
normalization to that snapshot and to the draft before comparing them.

```ts
const patch = changedFields({ label: 'Blue', note: 'old' }, { label: 'Blue', note: '' })
// { note: '' }: clear the note, leave the label alone
```

Use plain JSON values (convert dates to strings first). Absent and
`undefined` fields are omitted. Changed objects and arrays are sent whole:
only include such fields when the form owns their entire contents. Send the
record version separately for conflict detection. Use `recordChange` and
`RecordChangedNotice` for a refused save; keep the draft until the user
chooses to reload.

## Request behavior

- Authenticated requests add the current bearer token by default.
- Every request to the application's API (and the refresh and revoke calls)
  names the page's zone in `X-Timezone`: the zone chosen in Settings →
  Preferences, else the browser's, IANA names only (`requestTimeZone()`), for
  backend-kit's `request_time_zone` / `request_today`. An absolute URL on
  another origin gets none; an `X-Timezone` in `defaultHeaders` or the
  request's `headers` wins; `timeZoneHeader: false` sends none. See
  [app-runtime.md](app-runtime.md) "The server's today".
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

## Event streams

`openEventStream` reads a `text/event-stream` endpoint through the
application's own request, so the stream carries the same session, workspace
and refresh as every other call. Each event's data reaches `onEvent` parsed as
JSON, typed `unknown`; a frame that is not JSON is skipped, and a throwing
`onEvent`, `onConnectionChange` or `onResync` does not close the stream. The
second argument is the event's frame, `{ event, id }`: its `event:` name (null
for an unnamed event) and the id as of the last event delivered, kept across
events and reconnects (an empty `id:` clears it; an `id:` in a frame without
data counts from the next event, unlike `EventSource`'s `lastEventId`), so a
stream that multiplexes named events switches on `frame.event`. A reconnect
does not send `Last-Event-ID`: resuming is up to the application.

```ts
openEventStream(transport.request, '/cert/stream', (data, frame) => {
  if (frame === null) return showFailure(data as EventStreamError)
  if (frame.event === 'ready') markReady(data)
  else if (frame.event === null) addCertificate(data)
})
```

```ts
import { openEventStream } from '@inator3000/ui-kit/api'

const stream = openEventStream(transport.request, `/jobs/${id}/events`, onEvent, {
  reconnect: true,
  shouldReconnect: () => job.value?.status === 'running',
  onResync: () => void reloadJob(),
  onConnectionChange: connected => { live.value = connected },
})
onBeforeUnmount(() => stream.abort())
```

- Without `reconnect`, the first failure ends the stream.
- With `reconnect`, a drop is retried after 1 s, 2 s, 4 s, 8 s, then every
  15 s; a successful connect resets the delay. A drop is a clean end, a
  network failure, a 5xx, a `408`, a `429` or a silence.
- A silence is 40 s without a byte (`silenceLimitMs`), before the answer or
  after it: a network that went away without a word leaves a stream that looks
  open. A keepalive comment counts as a sign of life, and backend-kit's
  `event_stream` sends one every 15 s. A reopen after a silence has 10 s to be
  answered before the next try. Pass `silenceLimitMs: null` for a server
  that sends nothing while it has no event.
- Any other 4xx is a refusal and ends even a reconnecting stream: the same
  request would get the same answer.
- The failure that ends a stream reaches `onEvent` as
  `{ type: 'error', message, status?, code? }` with a null frame, which no
  server event has: `status` only for an HTTP answer, `code` only when that
  answer was the canonical error body (see `apiErrorCode`), so a page can tell
  a job that is gone from any other 404. `reportError: false` mutes it.
  `abort()` is never reported.
- `shouldReconnect` is asked before every retry, and false (or a throw) ends
  the stream.
  From the client, a stream that ended with its job looks like a drop, so a
  job stream needs it; a stream that never ends on its own does not.
- `onResync` fires after every reconnect, never after the first connect, and
  before the reopened stream is read: re-read there whatever the stream does
  not replay.
- `abort()` also cancels a pending reconnect; a retrying stream never holds
  more than one listener on its signal.
- `revokedEvent: 'revoked'` is for backend-kit's `event_stream`, which
  rechecks access while a stream stays open and, once the access token the
  stream opened with has expired, sends one `revoked` event and closes it.
  That is usually all that happened: the session is fine. So the event is not
  delivered; the stream is reopened at once through the same request, which
  carries the current access token and refreshes an expired one, and the
  caller sees neither a drop nor an error (`onResync` fires, as after any
  reconnect). A session that is really over refuses the reopen, and the
  refusal ends the stream as above. A reopened stream revoked again before it
  delivers any event backs off like a drop, and the third revoke in a row
  ends it with `{ type: 'error', message, revoked: true }`. It applies with
  or without `reconnect`.
- `eventStreamEndMessage(failure)` is the sentence a live view shows for the
  failure that ended it: "Live updates stopped: sign in again to resume
  them" for a 401 or `revoked: true`, the failure's message otherwise.

```ts
import { eventStreamEndMessage, openEventStream, type EventStreamError } from '@inator3000/ui-kit/api'

const stream = openEventStream(request, '/coffee/events', (data, frame) => {
  if (frame === null) return showEnded(eventStreamEndMessage(data as EventStreamError))
  if (frame.event === 'machines') showMachines(data)
}, { reconnect: true, revokedEvent: 'revoked', onConnectionChange })
```

## Canonical auth/workspace request scope

`createRequestScope` owns the fleet-wide endpoint rules:

- `/auth/login`, `/auth/register`, `/auth/refresh`, and `/auth/logout` are
  public and workspace-free;
- `/auth/me`, `/auth/revoke-all`, `/workspaces`, `/workspaces/*`, `/invites`,
  and `/invites/*` are authenticated but workspace-free;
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
credentials at all. In legacy mode a custom parser must return both
`accessToken` and `refreshToken`; cookie mode accepts an access-only result.

## Kit-owned routes

backend-kit mounts `/auth/me`, `/tokens` and `/invites` in every application
with the same response models, so the client for them is here, not in each
application's `api/client.ts`:

```ts
import { createKitRoutes, type KitAuthUser } from '@inator3000/ui-kit/api'

interface User extends KitAuthUser {
  avatar_url: string | null
  workspaces: WorkspaceMembership[]
}

export const kit = createKitRoutes<User>(apiContext.transport)

const user = await kit.me()
const tokens = await kit.tokens.list({ signal })
```

| Call | Request | Workspace context |
|---|---|---|
| `me()` | `GET /auth/me` | never |
| `tokens.list()` | `GET /tokens` | the client's rule (the active workspace) |
| `tokens.create(payload)` | `POST /tokens`, the payload as the body | the client's rule |
| `tokens.revoke(token)` | `DELETE /tokens/{id}` | the client's rule |
| `invites.list()` | `GET /invites` | never |
| `invites.create(payload)` | `POST /invites`, the payload as the body | never |
| `invites.revoke(invite)` | `DELETE /invites/{code}`, the code escaped | never |

`tokens` and `invites` have the shape `useTokenManager` and
`useInviteManager` take: `create` resolves to the list item (a token without
its plaintext) and the one-time `reveal`. Every call takes `{ signal }`.

The types are the kit's copy of backend-kit's `AuthMeCoreOut`, `ApiTokenOut`
and `InviteOut` (`KitAuthUser`, `KitApiToken`, `KitInvite`). The type
arguments name what an application adds: `createKitRoutes<User, Token>`. An
application with generated OpenAPI types can hold the copy to its backend
with one line. It stops compiling when the backend no longer returns a field
the kit's type has, or returns it with another type; a field the backend
adds does not show:

```ts
export const sameToken: KitApiToken = {} as components['schemas']['WorkspaceApiTokenOut']
```

`WorkspaceApiTokenOut` is the schema an application with workspace tokens
generates (backend-kit adds `workspace_id` to `ApiTokenOut` for it); one
without workspaces has `ApiTokenOut`. The line is exported so that it counts
as used under `noUnusedLocals`.

Routes backend-kit does not mount everywhere (token scopes, a profile
`PATCH /auth/me`) stay in the application's client.

## Workspace context

`createWorkspaceStore` keeps the selected workspace in `sessionStorage`, so
different tabs can use different workspaces without changing the JWT. The
user's last pick is also kept in `localStorage`, for tabs opened later. After
`/auth/me`, reconcile the server-provided memberships before loading domain
data:

```ts
const user = await api.me()
workspaceStore.sync({
  id: user.id,
  workspaces: user.workspaces,
  default_workspace_id: user.default_workspace_id,
})
```

`sync` takes the first of these the user is still a member of: the tab's own
selection, the workspace the user picked last in any tab, the server default,
the only available workspace. Otherwise it leaves the selection empty, for an
explicit choice. Tabs already open never follow another tab's pick.

`setActiveWorkspace` is the user's pick: it rejects IDs that are absent from
the latest bootstrap payload and is the only call that records a last pick (a
default that `sync` applies is not one). `clear()` removes the tab's selection
and the last pick, as a sign-out must. A session that ended without a sign-out
calls `clear({ keepLastPicked: true })`: the pick then waits for the same `id`
to sign in again, and another account never gets it. Without an `id` in what
`sync` is given, no pick is kept. `createAuthStoreController` and
`createInatorApiContext` make the right call by themselves; an application
that wraps `clear` or `sync` passes the options and the `id` through.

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
