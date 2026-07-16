# API client

`createApiClient` provides the transport and session behavior shared by inator
frontends without defining any application endpoints. Apps keep their own API
types and thin domain methods. It is exported from both `@inator/ui-kit` and
the transport-only `@inator/ui-kit/api` entry point.

```ts
import { createApiClient, handleAuthExpiry, withQuery } from '@inator/ui-kit'

export const client = createApiClient({
  baseUrl: import.meta.env.VITE_API_URL ?? '/api',
  storageNamespace: 'healthinator',
  onAuthExpired: ({ clearTokens }) => handleAuthExpiry({ clearTokens }),
})

export const getAccessToken = client.getAccessToken
export const setTokens = client.setTokens
export const clearTokens = client.clearTokens

export const api = {
  login: (body: { username: string; password: string }) =>
    client.post<TokenPair>('/auth/login', body, { auth: false, refresh: false }),
  me: () => client.get<User>('/auth/me'),
  records: (filters: RecordFilters) =>
    client.get<RecordPage>('/records', { query: { ...filters } }),
  createRecord: (body: RecordInput) =>
    client.post<Record>('/records', body),
  upload: (form: FormData) =>
    client.request<Upload>('/uploads', { method: 'POST', body: form }),
  download: (id: string) =>
    client.get<Blob>(`/files/${id}`, { responseType: 'blob' }),
}
```

`storageNamespace: 'healthinator'` preserves the existing keys
`healthinator_access_token` and `healthinator_refresh_token`. A custom
`ApiStorage` can be injected for another persistence mechanism or tests.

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
