# Application runtime helpers

`@inator/ui-kit/runtime` contains app-neutral browser lifecycle helpers shared
by Inator frontends. Domain routes, stores, API adapters, titles, and menu
configuration remain application-owned.

```ts
import {
  collectCursorItems,
  createLatestRequestGate,
  installInatorRouterLifecycle,
  safeNextPath,
} from '@inator/ui-kit/runtime'
```

The runtime entry point currently owns:

- same-origin login redirect normalization;
- latest-request, abortable-request, and durable-mutation gates;
- bounded cursor collection with cycle detection;
- streaming SSE decoding across arbitrary chunk boundaries;
- saving a `Blob` as a file download;
- grouping a count for display (`formatCount`);
- the common auth guard and document-title router lifecycle.

## Counts

`formatCount(value, { empty, locale })` prints a count grouped for the reader's
locale, the same as `value.toLocaleString()`: `1234567` → `1,234,567` in
en-US, `1.234.567` in de-DE. `null`, `undefined`, `NaN` and infinities print
`empty` (default `—`). Pass `locale` only when the product fixes one. It is
exported from both `@inator/ui-kit` and `@inator/ui-kit/runtime`; use it for
counters, table cells and chip text instead of an app-local `NumberFormat`.
`MetricCard` applies it to a numeric `value` (see `docs/dashboard.md`).

`unit` names what is counted, in the plural form the count needs:
`formatCount(1, { unit: ['event', 'events'] })` is `1 event`, `2` gives
`2 events`, `1234` gives `1,234 events`. The form follows the locale's
`Intl.PluralRules`, so a tuple is `[one, other]` and suits English; a language
with more forms passes one per category, `{ one, few, many, other }`, and a
missing category falls back to `other`. A missing count prints `empty` alone.
Use it instead of `n === 1 ? 'event' : 'events'` or a fixed plural ("1 events").
`MetricCard` does not name a unit; pass `formatCount(n, { unit })` as a string
`value`, or use the `value` slot.

## Saving a file

`downloadBlob(blob, filename)` saves a blob through a hidden anchor attached to
the document, then removes the anchor. The object URL stays alive for a minute
after the click: a browser reads it after the click, not during it, so revoking
it at once can cancel the download or hand a save dialog that is still open a
dead URL. `{ revokeAfterMs }` changes the delay; it must be positive and at most
2^31 − 1 ms, since a browser turns anything else into an immediate revoke. Use
it instead of an app-local `createObjectURL` / `click` / `revokeObjectURL`
sequence.

```ts
import { downloadBlob } from '@inator/ui-kit/runtime'

const { blob, filename } = await api.exportAccounts(ids)
downloadBlob(blob, filename ?? 'accounts.zip')
```

API bootstrap wiring stays in the `api` subpath:

```ts
import { createInatorApiContext } from '@inator/ui-kit/api'

const { transport, workspaceStore, clearTokens } = createInatorApiContext({
  baseUrl: '/api',
  storageNamespace: 'exampleinator',
})
```

The context installs browser-cookie sessions, the canonical request scope,
workspace propagation, and coordinated auth-expiry cleanup. Endpoint adapters
and auth/application stores remain local.

`NotFoundPage` is exported by the main package because it is a visual
primitive. Register it as each application's catch-all route and keep the route
definition local.

Prefer the dedicated `runtime` subpath in application infrastructure and
controllers. The main package re-exports these helpers for compatibility.
