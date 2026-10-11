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
- grouping a count and a duration for display (`formatCount`, `formatDuration`);
- the common auth guard and document-title router lifecycle, with recovery
  from a chunk that is gone after a deploy.

## Chunks that are gone after a deploy

Each deploy replaces the hashed chunks, and the server answers the previous
build's names with 404. A tab that stayed open (a phone PWA stays open for
days) cannot load a route it has not visited yet: without recovery the click
does nothing and the console shows `Failed to fetch dynamically imported
module`. `installInatorRouterLifecycle` handles it for every application that
installs it: a navigation that fails on a chunk load becomes one full page load
of its target (`location.assign`, base included), and Vite's
`vite:preloadError` outside a navigation (a lazy dialog, a chart) reloads the
current page.

A stamp in `sessionStorage` per build and target allows one such load. A chunk
that is missing in the build the tab now runs reloads once, then the failure
reaches the application's own error handling as before; the next deploy may
recover the same target again. Without `sessionStorage` nothing reloads.
Errors that are not chunk loads are never recovered: a lazy module that throws
while it evaluates is a bug, not a deploy, and reloading would only lose the
page's state. vue-router prints a navigation error only while no `onError`
listener is registered, so the lifecycle prints what it does not recover with
`console.error`, as vue-router did before.

- `buildId` names the build in the stamp. The default is the URL of the
  page's entry module script, which changes with every build; pass a
  version string only when the entry URL does not change with the build.
- `window: null` turns the recovery off (server rendering, tests that fake the
  router). It is off where there is no `window`.
- The full page load expects `createWebHistory`, which every Inator
  application uses. Under hash history the load only changes the hash and
  nothing is recovered.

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

`copyLocale` is the language the unit words are written in, when it differs
from the number locale. An application whose copy is English on every account
passes `copyLocale: 'en'` and keeps the reader's `locale` for the digits:

```ts
formatCount(21, { locale: 'uk-UA', copyLocale: 'en', unit: ['watch', 'watches'] }) // "21 watches"
formatCount(1, { locale: 'ja-JP', copyLocale: 'en', unit: ['watch', 'watches'] })  // "1 watch"
formatCount(1234, { locale: 'de-DE', copyLocale: 'en', unit: ['watch', 'watches'] }) // "1.234 watches"
```

Without it the plural follows `locale`, which gives "21 watch" in uk-UA
(Ukrainian `one`) and "1 watches" in ja-JP (no `one`). The default is `locale`,
as before.

## Durations

`formatDuration(minutes, { empty, locale, copyLocale, unitDisplay })` writes a
number of minutes as hours and minutes, dropping a zero part: `222` → `3h 42m`,
`180` → `3h`, `42` → `42m`, `0` → `0m`. Hours are the largest unit; minutes are
rounded. The digits and grouping come from `locale`, the unit words from
`copyLocale` (default `locale`), with `Intl`'s `unitDisplay` (default
`'narrow'`):

```ts
formatDuration(74045, { locale: 'uk-UA', copyLocale: 'en' })  // "1 234h 5m"
formatDuration(74045, { locale: 'de-DE', copyLocale: 'en' })  // "1.234h 5m"
formatDuration(222, { locale: 'uk-UA' })                      // "3г 42х"
formatDuration(222, { locale: 'en-US', unitDisplay: 'long' }) // "3 hours 42 minutes"
```

Use it for watch time, run time and similar totals inside English copy instead
of an app-local `Intl.NumberFormat(locale, { style: 'unit' })`, which puts the
reader's unit abbreviations ("3г 42х") into an English sentence.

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
definition local. Its home action is a link (`ActionButton` with `to`), so it
opens in a new tab like any link.

Prefer the dedicated `runtime` subpath in application infrastructure and
controllers. The main package re-exports these helpers for compatibility.
