# Application runtime helpers

`@inator3000/ui-kit/runtime` contains app-neutral browser lifecycle helpers shared
by Inator frontends. Domain routes, stores, API adapters, titles, and menu
configuration remain application-owned. Nothing here imports naive-ui. The
day helpers (`localDateKey`, `parseLocalDate`, `addLocalDays`,
`localDayRange`), the stored choices and the latest and abortable request
gates are exported from `@inator3000/ui-kit/v2` as well.

```ts
import {
  collectCursorItems,
  createLatestRequestGate,
  installInatorRouterLifecycle,
  safeNextPath,
} from '@inator3000/ui-kit/runtime'
```

The runtime entry point currently owns:

- same-origin login redirect normalization;
- latest-request, abortable-request, and durable-mutation gates;
- bounded cursor collection with cycle detection, to the end or for a number
  of pages with the cursor to continue from;
- local calendar days for date-only API parameters and day ranges;
- streaming SSE decoding across arbitrary chunk boundaries;
- saving a `Blob` as a file download;
- grouping a count, a duration and a byte size for display (`formatCount`,
  `formatDuration`, `formatBytes`);
- reading a typed decimal with a point or a comma (`parseDecimalInput`);
- a choice remembered in `localStorage` (`readStoredChoice`,
  `writeStoredChoice`);
- the common auth guard and document-title router lifecycle, with recovery
  from a chunk that is gone after a deploy and the scroll offset of every
  history entry.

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

## Scroll position on back and forward

Under `AppScaffold` the window does not scroll: a page scrolls in the shell's
pane (`.ik-app__scroll`, on a phone and beside the desktop sidebar), which
vue-router's `scrollBehavior` and the browser's own restoration never reach.
`installInatorRouterLifecycle` therefore installs `installScrollRestoration`,
and every application that installs the lifecycle gets it without a line of
its own:

- Back and forward (a phone's swipe back included) return the page to the
  offset it had in that history entry. A page whose data is still loading is
  not tall enough yet, so the restore waits until it is, up to 2 seconds,
  and stops waiting as soon as the reader scrolls, touches or presses a key.
  After 2 seconds it goes as far as the page reaches.
- A new page (`push` or `replace` to another path) starts at the top. A link
  with a `#hash` scrolls its element into view once it is there. A navigation
  that keeps the path (a query or hash change) keeps the offset.
- The offsets live in `sessionStorage`, so a reload, or a return to the tab
  from another site's page, finds its place too.

Options: `scrollRestoration: false` turns it off (an application that scrolls
its pages itself); an object passes `installScrollRestoration`'s options:
`scrollRoot` (a function returning the element the pages scroll in, for an
application not on `AppScaffold`; the default is the shell's content, else the
document) and `timeout` (the wait for a page that is still loading, in
milliseconds). An application that has no lifecycle calls
`installScrollRestoration(router)` itself, from `@inator3000/ui-kit/runtime`.
It expects vue-router's history (`createWebHistory`), whose entries carry
their position; under a memory history it does nothing.

## Back with a dialog open

Every kit dialog under the application's router takes the browser's Back:
`Modal`, `ConfirmDialog`, the sheets of a phone, `PhotoViewer`, the global
search. Nothing to set up. The router refuses the navigation and puts the
history back, and the dialog does what it does on Escape: a clean one closes,
one with `dirty` asks "Discard changes?", one that is `busy` stays. One that
cannot be closed (no × and no Escape) stays too, and so does the page.

- Of dialogs opened over each other, the top one answers.
- A dialog adds no history entry, so none is left over. On the application's
  first page there is therefore no navigation to refuse: Back leaves the
  application, after the browser's "Leave site?" for a changed form. Chrome
  on Android sends its back gesture to the dialog itself, there too.
- A query the page pushes while a dialog is open (a step) is Back's as usual.
- A dialog the address opened (`router.push({ query: { edit: '1' } })`)
  goes with its entry.
- `router.back()` and `router.go()` called by the application are not stopped.
  `history.back()` is taken for the browser's button: use the router's.
- A page's own `useDiscardGuard({ route: true })` does not ask when Back
  closes a dialog over it. An `onBeforeRouteLeave` of the application's still
  runs first.
- `SettingsDialog` and other modal routes are pages of the history already:
  Back works as before.

## Counts

`formatCount(value, { empty, locale })` prints a count grouped for the reader's
locale, the same as `value.toLocaleString()`: `1234567` → `1,234,567` in
en-US, `1.234.567` in de-DE. `null`, `undefined`, `NaN` and infinities print
`empty` (default `—`). Pass `locale` only when the product fixes one. It is
exported from both `@inator3000/ui-kit` and `@inator3000/ui-kit/runtime`; use it for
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

## Byte sizes

`formatBytes(bytes, { empty, locale, fractionDigits })` writes a size in steps
of 1024 with the unit after it: `532` → `532 B`, `1536` → `1.5 KB`,
`5 * 1024 ** 3` → `5.0 GB`. Sizes above bytes keep `fractionDigits` (default 1)
so a column lines up, and a value that rounds up to 1024 is carried into the
next unit (`1.0 MB`, never `1,024.0 KB`). A missing, negative or non-finite size
gives `empty` (an em dash). `FileDropzone` lists its files with it.

## Typed decimals

`parseDecimalInput(text)` reads a number a person typed into a text field
(`type="text" inputmode="decimal"`; a `type="number"` field drops the comma
that phone keypads and many locales type, so "80,5" arrives as 805). One `.`
or `,` is the decimal mark: `80,5` and `80.5` are `{ valid: true, value: 80.5 }`,
blank is `{ valid: true, value: null }`. Anything else is `{ valid: false }`:
`80,5,1`, `1e3`, and `1,000`, which is a thousand in some locales and one in
others. Refuse an invalid field instead of saving it as no value.

## Calendar days

A date-only API parameter wants the reader's day, and `toISOString()` gives the
UTC one: in the evening west of UTC it is already tomorrow. A `YYYY-MM-DD` string
passed to `new Date()` is read as UTC midnight, which is yesterday evening there.

- `localDateKey(value = Date.now())` → `'YYYY-MM-DD'` of the local day a
  timestamp or `Date` falls on (`null` for an invalid date).
- `parseLocalDate(key)` → local midnight of that day, or `null` when `key` is
  not a real calendar day (`2026-02-30`, `2026-1-5`).
- `addLocalDays(key, days)` → the key `days` later (or earlier), by calendar
  day, across months and DST changes.
- `localDayRange(start, end = start)` → `{ since, until }` ISO instants from
  local midnight of the first day to local midnight after the last: an
  **exclusive** `until`, so filter with `at < until`. Takes timestamps (what
  `FilterDateRange` gives), dates or keys; `null` when a value is invalid or
  `end` is before `start`. A 23- or 25-hour day stays whole.

```ts
import { localDateKey, localDayRange } from '@inator3000/ui-kit/runtime'

const range = localDayRange(dateRange.value[0], dateRange.value[1])
if (range) await api.listEvents({ since: range.since, until: range.until })
await api.daySummary({ day: localDateKey() })
```

## Dates and times

One preference for the whole page says how dates and times are written:
**time** `auto` (the browser locale's, "3:05 PM" in en-US), `24h` ("15:05") or
`12h` ("3:05 PM"), and **date** `auto` ("Oct 24, 2026" in en-US), `named`
("24 Oct 2026", English month names), `dotted` ("24.10.2026") or `iso`
("2026-10-24"). Auto in both is what the kit wrote before. 24h and 12h set the
locale's `hourCycle` (`h23`/`h12`), so midnight is "00:05" or "12:05 AM".

The root entry formats with it (they are Vue code: read inside a render or
`computed`, a change of the preference re-renders them):

- `formatDateTime(value, options)` → "Oct 24, 2026, 3:05 PM", "24 Oct 2026,
  15:05", "24.10.2026, 15:05", "2026-10-24 15:05".
- `formatDate(value, options)` → the date only; `weekday: true` leads with
  "Sat, ".
- `formatTime(value, options)` → the time only; `seconds`, `timeZoneName` (the zone is named
  only when the time is shown in another zone than the reader's; the same in `formatDateTime`).
- `formatMonth(value, options)` → "October 2026" for a heading (the locale's
  in Auto, English otherwise).
- `formatDayHeading(value, options)` → "Today", "Yesterday", else the day with
  its weekday ("Thu, Oct 22, 2026", "Thu, 22.10.2026") for a day group; `now`,
  `today` and `yesterday` options.

`value` is an ISO instant, a timestamp, a `Date` or a `YYYY-MM-DD` day. A day
stays that calendar day in every time zone and never gets a time
(`formatDateTime('2026-10-24')` is the date). A missing value gives `empty`
(default `—`); an unreadable string is returned as it is. Options: `timeZone`
(the zone an instant is shown in), `locale` (Auto's locale and the time's
words), `autoStyle` (`medium` default, `long`, `numeric`: the Auto date's
length) and `preference` (a format to use instead of the page's, for a
preview).

`useDateTimeFormat()` returns the preference as two writable refs, `time` and
`date`. `DateTimeFormatSettings` ([settings.md](settings.md#datetimeformatsettings))
is the card that offers it. `dateTimeFormatPreference()` reads it once.

### Date and time preferences (2.9.0, backend-kit 2.8.0)

The preference has four parts: the date format (Auto / Named / Dotted / ISO), the clock
(Auto / 24h / 12h), the first day of the week (Auto / Mon / Sun / Sat) and the time zone
(`null` is the browser's, else an IANA name). `@inator3000/ui-kit/v2` exports
`useDateTimePreferences()` (writable refs `date`, `time`, `weekStart`, `timeZone`, plus
`signedIn`, `saving`, `error`), `dateTimePreferences()` (one read), `firstDayOfWeek()` and
`preferredTimeZone()`. Every v2 date goes through the one formatter (`formatDate`,
`formatTime`, `formatDateTime`, `formatShortDay`, `formatMonth`, `formatDayHeading`), and every
instant is shown in the chosen zone. `DateInput`'s calendar starts its week on the chosen day,
rings today in the brand with a bold number (the picked day is the filled one), and its heading
goes up a level: "November 2026" shows the year's months, "2026" the decade's years; a year
chosen shows its months, a month its days, and Escape goes back down a level. Month names and
years are the locale's in Auto, as the heading's month is.
`todayKey()` is today's `yyyy-MM-dd` on that zone's clock: the day `formatDayHeading` calls Today
and the calendar marks. `dayRange(start, end = start, timeZone?)` is the `{ since, until }` of those days
on the same clock (the zone's midnights; a 23- or 25-hour day stays whole), for an API that filters
instants; an explicit IANA `timeZone` wins over the preference. The runtime's `localDateKey()` / `localDayRange()` stay on the device's clock. Use
`todayKey()` for a `yyyy-MM-dd` parameter (a default due day) and `dayRange(todayKey())` for
today's instants, where "today" must agree with the dates the page shows.
A form that asks for a day and a time shows a moment as `todayKey(at)` and `timeKey(at)` and reads the
fields back with `zoneInstant(day, time)`, on the same clock (3.12.0).
#### The server's "today": `X-Timezone` (2.40.0, backend-kit 2.19.0)

Every request the kit's API client sends to the application's API (`createApiClient`, so
`createInatorApiContext`'s `transport`, `createApiSearchSource`, `createKitRoutes`, the refresh
and revoke calls; never an absolute URL on another origin) names
the page's zone in `X-Timezone`: `requestTimeZone()`, the zone chosen in Settings → Preferences,
else the browser's, IANA names only (an offset or no zone sends no header). It is read per
request, so a changed preference counts from the next call. The backend reads it with
backend-kit's `request_time_zone` / `request_today` (the account's chosen zone first, then the
header, then the detected zone, then UTC). An application sends no `X-Timezone` of its own: drop
a `defaultHeaders` that did. An `X-Timezone` in `defaultHeaders` or a request's `headers` still
wins; `createApiClient({ timeZoneHeader: false })` sends none (a third-party API). A
cross-origin API must allow the header in CORS (backend-kit's `allow_headers=["*"]` does).

`formatRelative(value, { now?, timeZone?, locale?, empty? })` is how far a moment is from now, a
hint beside the moment: "in 29 days", "tomorrow", "2 hours ago", "in 4 months". Its days are the
same zone's calendar days the date beside it is written in; within that day or six hours, hours
and minutes. Settings → Account → API tokens writes a token's expiry and last use so in a row's
details: `formatDateTime(value, { timeZoneName: true })` (no zone name: it is the reader's) and
`(formatRelative(value))`; its table's Expires column has the hint alone.
Settings → Account (`SettingsAccountPage`) has a **Preferences** group (`DateTimePreferencesGroup`)
unless `:preferences="false"`. An application gives Preferences a section of the Settings dialog
instead: `settingsSections.preferences` in its `sections` after `account` (`/settings/preferences`,
the Account group, its icon `navIcons.preferences`), drawn by `SettingsPreferencesPage`: the same
group titled Date and time, with the application's own rows after the kit's (the page's
`#preferences`), then the application's own groups (its default slot). It then passes
`:preferences="false"` to `SettingsAccountPage` and moves its `#preferences` rows to the page; an
old `/preferences` address redirects to `/settings/preferences`. Each date and time row is a
setting a link and the dialog's search reach (`PREFERENCES_ANCHORS`: `date-format`, `time-format`,
`week-start`, `time-zone`), so a hint elsewhere links to the zone with
`settingsLink('preferences', 'time-zone')`. (`PreferencesPage`, the same content as a page of the
application's own, stays for an application that has not moved.) Each of its rows (Date format, Time, First day of the week, Time
zone) has its control at the row's end, as other settings rows; on a phone a field goes under its
name. Date format's hint is the time now in it ("Now: …"). On Auto, Time's, First day of the
week's and Time zone's hints say what Auto is in this browser and where it comes from ("Auto: 24h,
from browser's language", "Auto: Sunday, from browser's language", "Auto: Europe/Kyiv, from this
device"); a chosen value shows in its control and the row shows no hint, but keeps the hint's
space, so the card is one height whether a row is on Auto or not. It has no line under its
heading unless the application gives one (`description`). An application's own preferences (a
scanner's sound) are SettingsRows in `SettingsAccountPage`'s (or `SettingsPreferencesPage`'s) `#preferences` slot (`DateTimePreferencesGroup`'s
default slot): rows of the same group, after the kit's (and after a refused date or time save's
error, which is the kit rows' own); with `:preferences="false"` they are the Preferences group's
only rows. The application keeps and saves them itself.

Where the preference is kept:

- **Before sign-in**, or with a backend before backend-kit 2.8.0: in this browser, in
  localStorage (`inator.dateFormat`, `inator.timeFormat`, `inator.weekStart`, `inator.timeZone`,
  per origin). Another tab of the same application follows.
- **Signed in**, with a backend that mounts backend-kit's `create_preferences_router` and
  `preferences_me_extra`: on the account. The kit's `kit.me()` reads `/auth/me`'s `preferences`
  and calls `connectAccountPreferences`, so each change is a `PATCH /auth/preferences`. Every
  browser shows the same, and the server writes notification dates (inbox, push, ntfy) the same
  way. A refused save puts the previous choice back and shows its error. Signing out goes back to
  the browser's choice.
- **Once per browser**, the first signed-in load moves this browser's own choice (for example a
  `inator.dateFormat` set before 2.9.0) to the account, for each part the account still has on
  Auto. It then sets `inator.dateTimePreferences.migrated`. The browser's zone and locale are
  sent as `detected_time_zone` / `detected_locale` whenever they differ, so the server's Auto
  matches the browser's.

An application that does not use `kit.me()` calls `connectAccountPreferences({ preferences,
save })` itself after loading `/auth/me`, and `disconnectAccountPreferences()` on sign-out. The
kit's auth store already does the latter.

```ts
import { formatDate, formatDateTime } from '@inator3000/ui-kit/v2'

const takenAt = computed(() => formatDateTime(reading.measured_at))
const dueOn = computed(() => formatDate(task.due_on, { empty: 'no date' }))
```

Kit components that follow it: `TimeAgo`'s tooltip, `MeasurementExplorer`
(history, its month headings, the selected event, the chart's axis),
`DashboardHeader`'s date, the token and invite lists' dates older than 30
days, and `FilterDateRange`'s fields. Native `<input type="date">` and
`datetime-local` fields (the measurement custom range and event dialog) are
drawn by the browser and keep its format.

## Cursor collections

`collectCursorItems(fetchPage, options)` reads every page and returns the
items. `collectCursorPages(fetchPage, { pageLimit, cursor, maxPages, label,
signal })` returns `{ items, nextCursor, hasMore, pages, firstPage }`: with
`pageLimit` it stops after that many pages with the cursor to continue from, so
a list can reload the pages it had shown and page on from there; `firstPage`
keeps the endpoint's other fields (a `total`). Both throw on a repeated or
missing cursor while `has_more` is true, and when `maxPages` (default 10 000)
is exceeded.

```ts
const shown = await collectCursorPages(
  cursor => api.listAccounts({ cursor, limit: 50 }),
  { pageLimit: pagesShown, label: 'Accounts' },
)
accounts.value = shown.items
nextCursor.value = shown.nextCursor
total.value = shown.firstPage.total
```

## A remembered choice

A choice an application keeps between visits (a dashboard's range, a chart's
mode) is one of a fixed set of values. `readStoredChoice(key, choices,
fallback)` returns the stored value only when it is `String(choice)` of one of
`choices`, and then that choice itself, so a number stored as `"365"` comes back
as the number `365`; a missing value, any other text, or storage that is absent
or throws gives `fallback`. `writeStoredChoice(key, value)` stores
`String(value)` and is skipped where storage is unavailable. Neither throws or
logs: there is no `localStorage` on the server or in node tests, and sandboxed
browsers or a full quota throw on access.

```ts
import { readStoredChoice, writeStoredChoice } from '@inator3000/ui-kit/runtime'

const horizon = readStoredChoice('todoinator_timeline_horizon_days', [1, 30, 365], 30)
writeStoredChoice('todoinator_timeline_horizon_days', 365)
```

`useStoredChoice(key, choices, fallback)` (the root entry or `/v2`, it is a Vue ref) starts
with the stored choice at once, so the first request already uses it, and
stores every change. It needs no component, so a store can own it. Use these
instead of an app-local `localStorage` read with its own validation and
`try`/`catch`. Keep the key when moving an existing setting, so a choice saved
before still applies. A range the page offers with a picker is
`useRangePicker` with `RangePicker` ([dashboard.md](dashboard.md#rangepicker)),
which stores through these.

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
import { downloadBlob } from '@inator3000/ui-kit/runtime'

const { blob, filename } = await api.exportAccounts(ids)
downloadBlob(blob, filename ?? 'accounts.zip')
```

API bootstrap wiring stays in the `api` subpath:

```ts
import { createInatorApiContext } from '@inator3000/ui-kit/api'

export const {
  transport,
  workspaceStore,
  images,
  clearTokens,
  request,
  hasCredentials,
  restoreSession,
  setTokensFromResponse,
  logoutSession,
  revokeAllSessions,
} = createInatorApiContext({
  baseUrl: '/api',
  storageNamespace: 'exampleinator',
})
```

The session calls carry the names `createAuthStoreController` takes
(`logoutSession` is `transport.logout`, `revokeAllSessions` is
`transport.revokeAll`), so an application exports them in one destructuring
instead of a line each.

Signing out of a session that single sign-on started signs out at the
provider too: `transport.logout()` resolves to `{ providerLogoutUrl }`, the
backend kit's `provider_logout_url` (null for a password session, or when the
provider has no sign-out page or `OIDC_LOGOUT_AT_PROVIDER=off`). The auth
store's `logout` resolves to the same, and `AppScaffold` (v1 and v2), given
`signOut: auth.logout`, opens the login page first and, once the server
confirmed, sends the browser on to that page with `location.assign`. Pass the
store's `logout` itself (or return its result from a wrapper); a wrapper that
drops the result signs out of the application only.

The context installs browser-cookie sessions, the canonical request scope,
workspace propagation, and coordinated auth-expiry cleanup. Endpoint adapters
and auth/application stores remain local.

`images` is `createAuthedImages(transport, { baseUrl })`: the API's images
(photos, account and workspace pictures) loaded with its credentials, cached as
object URLs and released by `clearTokens` and on auth expiry. Pass it to
`PhotoGallery`, `PhotoViewer` and `useAuthedImage`; its cache size is the
context's `images: { maxCached }` option. It is also what `AccountAvatar` and
`WorkspaceAvatar` load through when no `provideAccountAvatars` is above them
(the most recently made context's), so an application need not wire its
avatars (see [Account avatars](avatars.md)).

`NotFoundPage` is exported by the main package because it is a visual
primitive. Register it as each application's catch-all route and keep the route
definition local. Its home action is a link (`ActionButton` with `to`), so it
opens in a new tab like any link.

Prefer the dedicated `runtime` subpath in application infrastructure and
controllers. The main package re-exports these helpers for compatibility.

## Chunk budget in `vite build`

The ci-kit bundle budget reads its limits from the application's
`.ci/frontend-tooling.json` and runs in CI. `inatorBundleBudget` from
`@inator3000/ui-kit/vite` fails a local `vite build` on the same per-chunk number,
so it is written once:

```ts
// frontend/vite.config.ts
import tooling from '../.ci/frontend-tooling.json'
import { inatorBundleBudget } from '@inator3000/ui-kit/vite'

export default defineConfig({
  plugins: [vue(), inatorBundleBudget(tooling)],
})
```

Every JavaScript chunk (lazy views too) must stay within
`bundle_budget.budgets.largest_chunk_bytes`, or `largest_initial_chunk_bytes`
when the file has no `largest_chunk_bytes`; the error names each chunk over it.
`{ maxChunkBytes }` overrides the number. The other budgets (initial totals,
gzip, request count) stay with the CI gate. It replaces an app-local
`bundleSizeGuard` with its own copy of the limit.

`vite.config.ts` now imports a file outside `frontend/`, so every place that
builds or type-checks the frontend needs it. In the image, the frontend stage
must copy it next to `frontend/` before `npm run typecheck` / `npm run build`,
or the image build fails while CI on the repository passes:

```dockerfile
# Dockerfile.dev, frontend stage (WORKDIR /app/frontend)
COPY frontend/ ./
COPY .ci/frontend-tooling.json /app/.ci/frontend-tooling.json
RUN npm run typecheck && npm run build
```

