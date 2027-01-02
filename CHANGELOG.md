# Changelog

## Unreleased

## 3.15.0 — 2027-01-02

A minor release: send only the fields a person edited and make account
and home links easier to identify.

### Added

- v2: `changedFields(initial, draft)` returns just the changed editable fields for
  a PATCH, including intentional clears. Compare independent normalized JSON
  snapshots; changed lists and objects are sent as a whole. Keep using the
  record version for conflict detection.

### Fixed

- v2: links in the sign-in and registration prompts are underlined before
  hover. The default home link name includes the visible wordmark on the
  desktop, phone and in the drawer. Explicit labels still take precedence.

### Upgrading

No code changes required. If a test finds the default home link by its
exact accessible name, include the wordmark before “ — Go to home”.
A custom `#brand` slot still gets “Go to home” unless you set `homeAriaLabel`.

## 3.14.0 — 2026-12-28

A minor release: a page's own Save bar that stays in view on a phone, a hook for
a workspace switch, and three small targets that are easier to hit.

### Added

- `AppScaffold`: `pageFixedToScreen` (off by default). On a phone a
  `position: fixed` element of the page (an editor's Save bar) was held to the
  page by the pull to refresh around it, so on a long page it stood at the page's
  end. With the prop it is held to the screen, also while the page is pulled.
- `createAuthStoreController`: `onWorkspaceSwitched({ user, previousWorkspaceId,
  activeWorkspaceId })`, called at once when `setActiveWorkspace` makes another
  workspace the active one. `onUserApplied` is not called then, as before, so an
  application that clears its stores there kept the old workspace's rows.

### Fixed

- Targets under 24px: the wordmark in a phone's bar (22 or 23px high in some
  apps, now 34 or more), the sortable heads of the API tokens, Users and Members
  tables (16px, now 28) and, for a mouse, the ⓘ beside a notification channel
  (13px, now 28; for a finger it was already). Nothing moves or looks different.

### Upgrading

- Nothing to change. Before turning on `pageFixedToScreen`, give the page's bar
  `bottom: var(--ik-app-tabs-height, 0px)`: at `bottom: 0` the tab bar covers it.
- An application that clears stores in `onUserApplied` for another workspace
  clears them in `onWorkspaceSwitched` too.

## 3.13.0 — 2026-12-27

A minor release: the API tokens of the workspace in use, a live stream that
comes back after a silent network drop, and a main button that is readable with
every brand.

### Added

- `openEventStream`: `silenceLimitMs` (40 000 by default, `null` for none), how
  long the server may send nothing before the connection counts as dropped.

### Fixed

- `SettingsTokensPage`: after a workspace switch the page listed the tokens of
  the workspace left behind, hid the new one's, and Revoke failed, until the
  page was reloaded (in an application whose Settings stay mounted). It loads
  every time it opens and again after a switch, shows "Loading tokens"
  meanwhile, and drops a late answer for the old workspace. `useTokenManager`,
  called under the `AppScaffold`, forgets its tokens at a switch by itself.
- `openEventStream`: a network that went away without a word (sleep, another
  Wi-Fi) left a stream that looked open and never delivered anything again. 40 s
  without a byte now count as a drop, before the answer as well as after it, and
  a reopen after such a drop is given up after 10 s without an answer.
  Keepalive comments count as a sign of life; backend-kit's `event_stream` sends
  one every 15 s.
- `Button`: the main button's label is at 4.5:1 or more on every surface with
  every brand. todoinator's clay (4.12:1 at worst) and deviceinator's red
  (3.65:1) are lightened for it as far as it takes; every other brand's label
  keeps its colour. Only the main button: other text in the brand's colour stays
  the brand itself. On a raised surface a column's badge is short of 4.5:1 for
  both of these, a focused field's label for deviceinator only.

### Upgrading

- Nothing to change. An application that streams from a server without a
  keepalive passes `silenceLimitMs: null`.
- Opening the API tokens page sends one request each time, also when it was
  open before.

## 3.12.0 — 2026-12-27

A minor release: a typed day and time in the zone chosen in Preferences.

### Added

- `zoneInstant(day, time)` from `/v2`: the moment a `DateInput`'s day and a
  `TimeInput`'s time name on the page's zone's clock (Preferences', else the
  browser's), for a form that until now read them on the device's clock. A
  repeated hour is its first pass, a skipped one as much later.
- `timeKey(at)`: a moment's `HH:mm` on that clock, beside `todayKey(at)` for its
  day.

### Fixed

- `MeasurementEventModal` opens on the day and time of the page's zone and reads
  them back in it. With another zone chosen in Preferences the measurement was
  stored hours off.

### Upgrading

- Nothing to change.

## 3.11.0 — 2026-12-27

A minor release: an Equipment page for someone who may only look, and two
places where it said something confusing.

### Added

- `EquipmentPage`, `EquipmentCards`, `EquipmentEmptyState`,
  `EquipmentDiagnosticsModal`: `readonly` leaves out Add, Test connection,
  Configure and Delete, for a viewer the server would refuse. State and
  diagnostics stay.

### Fixed

- Equipment that cannot be loaded, tested, saved or deleted because the server
  is down or was never reached says so in the kit's words, not "Failed to
  fetch". A 502 or 503 with the application's own reason keeps that reason.
- `ComboBox`: a chip's × is a target of 26 by 28px instead of 20 by 20; the chip
  is as wide as before.
- Configure no longer asks "Discard changes?" when nothing was changed and the
  application's own part of the form had filled in a default.

### Upgrading

- Nothing to change.

## 3.10.0 — 2026-12-26

A minor release: a table's column that takes the spare width by itself and is
dragged wider.

### Added

- `DataTable`: a column with `resizable` takes the width the other columns
  leave spare, up to what its longest content needs, before any of it goes to
  columns of dashes. Its header's right edge is dragged with a mouse, a pen or
  a finger; a double click fits the longest content. The edge is a Tab stop
  that says its value: the arrows move it (Shift for more), Enter fits, Escape
  puts it back. The widths set by hand are `v-model:widths` (px by column key)
  for the application to keep; one too wide for the window is capped there, not
  changed. With room to spare the next page of rows moves no column; with
  none a short column still grows, to 18rem at most, for longer content.
  `resizeLabel` and `widthText` word it for a screen reader.
- `ColumnPicker`: `resetLabel` ("Reset width") puts a button under the shown
  columns that emits `reset`.

### Upgrading

- Nothing to change: without `resizable` a table is drawn as before.

## 3.9.1 — 2026-12-26

A patch release: the kit's own form dialogs no longer drop what was typed
without a question.

### Fixed

- `MeasurementEventModal` asks "Discard changes?" before it closes with
  something typed or the date or time changed: on Escape, ×, a click outside,
  a swipe, Cancel, Back and a reload. Untouched, it closes at once as before.
- So do Change password, New API token, Generate invite, a workspace's Invite
  (`WorkspaceInviteDialog`, until its link is made), Settings → Members'
  Invite, which also stays open while its request is out, and `BatchRunner`'s
  "Select by login" once its list is edited.

### Upgrading

- Nothing to change.

## 3.9.0 — 2026-12-22

A minor release: a "Show more" button for lists in the middle of a page, and
Web Locks for component tests.

### Added

- `AutoLoadMore`: `manual` loads a page only when the button is pressed, and
  the button always shows. `subject` says to a screen reader which list the
  button belongs to, where a page has several. `usePageAutoLoad` takes
  `manual` too (docs/data-controllers.md).
- `@inator3000/ui-kit/testing/web-locks`: a setup file for component tests in
  happy-dom or jsdom, which have no Web Locks. With it a sign-in is sent at
  once, as over https (docs/api-client.md).

### Upgrading

- Nothing to change. An application with its own stub of `navigator.locks` for
  its tests can delete it: `setupFiles: ['@inator3000/ui-kit/testing/web-locks']`
  in `vitest.config.ts`.

## 3.8.0 — 2026-12-22

A minor release: Back closes the open dialog and keeps a changed form, forms
and pickers say what went wrong, and an invitation survives registration.

### Added

- `useRecordSearch`: a search box over the server's records with the states
  `idle`, `searching`, `failed`, `none` and `found`. It waits for a pause in
  typing, drops late answers, cancels when the box is emptied or its dialog
  closed, and can ask again (`retry`). So "nobody found" is said only when the
  server said it (docs/data-controllers.md).
- `RecordChangedNotice` and `recordChange(error)`: a save refused because
  someone else changed the record (backend-kit 2.35.0's 409 `record_changed`)
  says who and when, keeps what was typed and offers the newer version.
- `FileDropzone` names the files it did not take and what it takes, and for an
  iPhone's HEIC photo says to export it as JPEG. `@refuse` gives the
  application the files with a reason (`type`, or `count` without `multiple`).
  `refusedMessage` gives other words, or `null` for none.
- A workspace invitation survives creating an account. Its link, opened
  without one, is kept from sign-in to registration (`?next=`, this origin
  only), through a reload and a refused code, and opens right after the first
  sign-in. Both pages say that the visitor came with an invitation and that
  the account takes a code of its own, unless registration is open
  (`invitationText` for other words). The workspace's code or link in the
  account's field is recognised by its looks and the difference explained; the
  server is not asked. An application with its own `#footer` on these pages
  keeps `next` in its links itself.
- `SessionEndedNotice`, for a full-page editor: the session ended, sign in in
  another tab, save again. Every `Modal` with `dirty` has it built in.

### Changed

- The browser's Back, and Android's back gesture, close the open dialog and
  leave the page where it is: a `Modal`, a `ConfirmDialog` (its Cancel), a
  phone sheet, the `PhotoViewer`, the global search. A `Modal` with `dirty`
  asks "Discard changes?" first and keeps what was typed; one that is `busy`,
  or that has neither an × nor Escape, stays, and so does the page. Before,
  Back left the page and the text was gone without a question. Of nested
  dialogs the top one closes. No history entry is added, so the next Back and
  Forward go where they went before (docs/app-runtime.md).
- A session that ends while a changed form is open no longer sends the page to
  sign-in: the form says so and keeps the text, and the same Save works after
  a sign-in in another tab. As another account it does not, and the form says
  so: nothing is sent meanwhile. Closing the form goes to sign-in
  (docs/api-client.md).

### Fixed

- `SettingsMembersPage` and `SettingsUsersPage` that could not load say so with
  "Try again". They said "No members" and "All 0" under a toast, for good.
- The global search and a `ComboBox` with nothing to choose are no empty
  `listbox`; "Nothing found" is announced.
- `installInatorRouterLifecycle`: a refused navigation ("Keep editing") no
  longer leaves the other page's title in the tab.

### Upgrading

- Nothing to change. A test that goes Back with a dialog open and expects the
  page before it now finds the dialog closed instead.
- Component tests in happy-dom or jsdom, since 3.7.0: these have no Web Locks,
  so a sign-in takes about 0.1 s more there. Wait for its result, or stub
  `navigator.locks` (docs/api-client.md).
- An application's own `onBeforeRouteLeave` still runs before the dialog is
  asked: let it through when only a dialog is open, or use `useDiscardGuard`
  with `route: true`, which does.

## 3.7.1 — 2026-12-22

A patch release: the keyboard keeps its place in the admin's users list.

### Fixed

- `SettingsUsersPage`, `AdminUsersPanel` and `useAdminUserActions`: an action
  on an account (Make admin, Enable, a reset code made and closed, a request
  refused) gives the focus back to the row's ⋮. The button is off while the
  request is out, and the focus was left on the page's body, so the next Tab
  started from the top. Focus moved elsewhere in the meantime stays there.

### Upgrading

- Nothing to change.

## 3.7.0 — 2026-12-22

A minor release: tabs on plain http no longer sign each other out, an admin's
password reset can revoke API tokens, and accessibility fixes.

### Added

- `offerTokenRevocation` on `SettingsUsersPage`, `AdminUsersPanel` and
  `useAdminUserActions`, off by default: Reset password asks before the code is
  made, with the "Also revoke all API tokens" switch the user's own password
  change has, off. On, the request sends `revoke_api_tokens`. Needs backend-kit
  2.34.0 or newer and an application with API tokens.
- `PasswordResetAskModal`, that question for an application's own users list,
  with `resetFor` and `createReset` from `useAdminUserActions`.
- `revokeApiTokens` in `createKitRoutes(...).admin.passwordReset(user, …)`.

### Fixed

- `createApiClient` with `browserSession`: on plain http (an installation on a
  LAN), where browsers have no Web Locks, tabs that refreshed together sent the
  same cookie, and the server signed all of them out; often when a browser
  restored its tabs. They now take turns through `localStorage`
  (docs/api-client.md). With Web Locks nothing changes.
- `Modal`: Escape in a search field with text in it no longer erases the text.
  It closes the dialog as Escape does elsewhere in it: with `dirty`, only after
  the question. Outside a dialog Escape still clears the field.
- Contrast (WCAG AA): the current tab's label and a tab's badge in the phone
  bar, the words of an empty field ("Pick a date", "No class"), and the focus
  rings, with every application's brand. The current tab's pill in the
  floating bar is a shade quieter for it. An application's own `--color-danger`
  still colours the badge: a light one leaves its white figure hard to read.
- `NumberInput` without a `min` or `max` no longer says `aria-valuemin` or
  `aria-valuemax` "Infinity".
- `DateInput` in a `Field` is named by the caption alone, not by the calendar
  button's name too, and is described by the field's error.
- The rows of the Members, Users, API tokens and Invites tables no longer carry
  `aria-expanded`, which a plain table's row does not support: they are
  described as "Press Enter for details" or "Details shown".

## 3.6.0 — 2026-12-21

A minor release: a new tab opens on the workspace the user picked last.

### Changed

- `createWorkspaceStore`: a tab with no selection of its own opens on the
  last workspace the user picked in this browser, if they are still a member
  of it, before the server's `default_workspace_id`. Tabs already open keep
  their own workspace. The pick is kept in `localStorage`
  (`<namespace>_last_workspace_id`, and whose it is in
  `<namespace>_last_workspace_user_id`); only `setActiveWorkspace` writes it.
- Signing out (`logout`, `logoutEverywhere`) forgets the pick. An expired
  session keeps it for the same user's next sign-in, and another account does
  not get it. That needs the user's `id` in what `sync` is given, as
  `/auth/me` sends it; without one no pick is kept.
- An application that wraps the store's `sync` or `clear` should pass the
  payload's `id` and the `clear` options through.

### Added

- `WorkspaceStoreOptions.lastPickedStorage` and
  `InatorApiContextOptions.workspaceLastPickedStorage`: the storage of the
  last pick.
- `WorkspaceStore.clear({ keepLastPicked: true })` (`WorkspaceClearOptions`)
  and the optional `WorkspaceBootstrap.id`.

## 3.5.1 — 2026-12-14

A patch release: the desktop sidebar's text looks the same on every page.
No API change.

### Fixed

- `AppScaffold`: on a page with a frosted chip whose `backdrop-filter` has a
  colour filter in it (`blur(6px) saturate(120%)`), Chromium moved the
  sidebar onto a layer of its own where its text lost subpixel
  antialiasing. On an LCD desktop the nav, the account block and the
  footer's version and names then looked thinner and duller there than on
  pages without such a chip. The sidebar now has its own layer on every
  page (`will-change: opacity`), on its opaque background, so its text is
  drawn the same everywhere. That holds while nothing inside the sidebar
  draws past its background (a brand name wider than the sidebar, a
  child's overflow): then the whole sidebar's text is greyscale on every
  page.

### Tests and docs

- `sidebar-text-browser.test.mjs`: the sidebar is drawn pixel for pixel the
  same with and without frosted chips on the page, in a Chromium that draws
  subpixel text (`tests/fixtures/subpixel-fonts.conf`). `openPage` takes
  `launchEnv` for such a browser.

## 3.5.0 — 2026-12-13

A minor release. Account and workspace pictures work in every application that makes its
transport with `createInatorApiContext`, with no wiring: until now
`AccountAvatar` and `WorkspaceAvatar` needed `provideAccountAvatars(...)`,
and 12 of 14 applications lacked it, so every uploaded picture was a 401.

### Added

- `createInatorApiContext(...).images`: `createAuthedImages(transport, {
  baseUrl })` on the context's own transport (cache size: the new
  `images: { maxCached }` option). `clearTokens` and auth expiry release it.
- It is the default `AccountAvatar` and `WorkspaceAvatar` load through
  (`useAccountAvatarImages()`): `provideAccountAvatars(x)` above them still
  wins (`null` loads none), else the most recently made context's images
  (with several contexts in one page, as in tests, the last one's).
- With no images at all, an avatar given an API picture (under the page's
  `/api/`) shows the initials instead of an `<img>` that can only answer 401,
  and in development and tests (`process.env.NODE_ENV` not `production`)
  `console.error` says once what is missing.

### Changed

- `createAuthedImages(...).objectUrl` answers an image on another site (an
  absolute URL off the API's origin, such as a single sign-on provider's
  picture in `avatar_url`) with its URL as it is, instead of asking the
  transport, which refused to send credentials there. The API's credentials
  never go there.

### Migration

None required. Applications may drop their
`provideAccountAvatars(createAuthedImages(...))` and any wrapper that passed
off-site picture URLs through; `context.images` is the shared cache, so an
application's own `createAuthedImages(transport)` for photos can become
`context.images` (with `images: { maxCached }` for another cache size). Keep
an explicit `provideAccountAvatars` only to load pictures through other
images.

## 3.4.0 — 2026-12-13

A minor release: a page open at an address the server refuses says which
address works instead of "the service is unavailable", with a button that
opens it. It reads inator-backend-kit 2.31.0's coded `origin_not_allowed`;
with an older backend nothing changes. The GitHub publish job also stops
re-running the Gitea gates (Changed) and waits longer for npm (Fixed). No
migration.

### Added

- `SignInPage`: when the auth store's restore or retry, or the page's own
  sign-in, meets a 403 `origin_not_allowed`, a warning above the form says
  "This page is open at {location.origin}, but the app's address is
  {expected_origin}.", for a configured address a primary "Open
  {expected_origin}" button opens the same path, query and hash there, and a
  line tells the admin what to set:
  `BROWSER_SESSION_PUBLIC_ORIGIN` or `BROWSER_SESSION_ALLOWED_ORIGINS` for a
  configured address, the reverse proxy's host and scheme
  (`FORWARDED_ALLOW_IPS`) for one the server derived from the request (no
  button then: that is the hop behind the proxy, not an address to open). The
  form shows no error of its own then, and "Retry saved session" is hidden:
  retrying from the wrong address cannot work. The words come from the new
  `originMessages` prop, English by default.
- `createAuthStoreController`: the message `originNotAllowed` (a string or a
  function of the error) is the `sessionError` for such a refusal, before
  `restoreUnavailable`, `authenticateUnavailable` and `retryRejected`, and
  `originRefusal` holds `{ origin, expectedOrigin, source }` until a session
  loads.
- `originRefusal(error)`, `originRefusalMessage`, `originRefusalTarget`,
  `ORIGIN_NOT_ALLOWED`, `DEFAULT_ORIGIN_REFUSAL_MESSAGES` and the types
  `OriginRefusal` and `OriginRefusalMessages`, from `@inator3000/ui-kit/api`
  and `/v2`. Only an exact http(s) origin is taken as the address, and
  `originRefusalTarget` links only to a configured one (`undefined` for a
  request-derived address).
- `signInError` and `registrationError` give the plain line for that refusal.

### Changed

- `.github/workflows/publish.yml` no longer type-checks or runs the tests
  (browser tests, and again with vue-router 4.6): they all run on Gitea, and
  the mirror pushes a `v*` tag to GitHub only after its commit's
  `release-ready` is green. The GitHub job builds from the tag, checks the
  archive (files, name, version, `repository.url`, an install with every
  entry imported) and publishes it. A release no longer spends about 15
  minutes there on Chromium and the suite twice, and a runner difference in
  a layout test can no longer hold back a release that is green on Gitea.
  Its header and docs/releases.md now say that the mirror waits for the tag
  run's own `release-ready (push)` (no run on main sets it): that hold is the
  gate. The `npm` environment admits only `v*` tags and has no required
  reviewer; one can be added as a second check.

### Fixed

- The GitHub `publish` job waits up to 10 minutes (a deadline, not 12 tries
  10 s apart) for npm to serve the new version before comparing its
  integrity with the packed archive. npm served 3.3.0 about 3 minutes after
  `npm publish`, so the 3.3.0 run (GitHub run 49005202610) went red with the
  package already out. A timeout now says that the version is published and
  the registry has not served it yet.

## 3.3.0 — 2026-12-12

The package is renamed `@inator3000/ui-kit` (the `@inator` scope on npm
belongs to someone else) and is published on npm from GitHub. The code, the
entries and their exports are those of 3.2.1.

### Changed

- The package name is `@inator3000/ui-kit`. Versions up to 3.2.1 stay on the
  maintainers' registry as `@inator/ui-kit`; an application keeps its pinned
  `@inator/ui-kit` until it moves.
- `package.json`'s `repository` is github.com/inator3000/ui-kit (npm checks
  provenance against it), with a `homepage`.
- `scripts/v2-status.mjs` counts imports from either name, so it still reads an
  application that has not moved.

### Added

- `.github/workflows/publish.yml`: on the GitHub mirror, a `v*` tag (or a run
  by hand from a tag) is type-checked, built, packed, installed into an empty
  project with every entry imported, and published to npm with
  `npm publish --provenance --access public` through npm trusted publishing
  (OIDC, in the `npm` environment; no npm token). It refuses a tag that is
  not `v<version>` on main and a version npm already has. Gitea does not run
  it (it reads `.gitea/workflows` only, and the job is limited to github.com).
  The job also runs the tests (browser tests, and again with vue-router 4.6).
  A `v*` tag reaches GitHub only after its commit's `release-ready` is green
  (the mirror below). That status is usually already green from the main run,
  so the `npm` environment's reviewer is the gate that waits for the tag's own
  Gitea run: approve only once that run is green (docs/releases.md, with the
  first release's steps).
- `.gitea/workflows/mirror-github.yml`: after each push to main and each tag,
  pushes main (plain) and the tags (forced; deletions followed) to
  github.com/inator3000/ui-kit, nothing else (no other branch, no
  `refs/pull/*`), with the organisation's `XGITHUB_MIRROR_TOKEN` secret. A `v*`
  tag whose commit has `.github/workflows` waits until the commit's
  `release-ready` status is green. Without the secret, or without the GitHub repository, it
  leaves a notice and pushes nothing.
- README "Install": `npm install --save-exact @inator3000/ui-kit` from npm, no
  registry setting or token; the source link. docs/releases.md "Publishing to
  npm".

### Moving from `@inator/ui-kit`

Rename the package everywhere the application names it; nothing else changes.

1. `package.json`: replace the dependency `"@inator/ui-kit": "<old>"` with
   `"@inator3000/ui-kit": "3.3.0"` (exact), and every script path
   `node_modules/@inator/ui-kit/...` (biome's `--config-path=node_modules/@inator3000/ui-kit/lint`).
   Drop the `@inator:registry` line and its token from `.npmrc` and CI once no
   other `@inator/` package is installed; then `npm install` and commit the
   lockfile.
2. Every specifier `@inator/ui-kit/...` → `@inator3000/ui-kit/...`: `import` and
   `import type`, dynamic `import()`, `typeof import('…')`, `vi.mock('…')`,
   CSS `@import` and side-effect `import '…/style/core.css'`,
   `require.resolve('…')`, and paths into `node_modules/@inator/ui-kit/dist/…`.
3. The name written as a pattern, which a plain text search for
   `@inator/ui-kit` misses: `/@inator\/ui-kit/` (vitest
   `test.server.deps.inline`) and `node_modules[\\/]@inator[\\/]ui-kit[\\/]`
   (the build's chunk groups, `rolldownOptions.output.codeSplitting.groups`).
   Missing the chunk pattern moves the kit into the vendor chunk, and
   `inatorBundleBudget` fails the build.
4. Check: `grep -rnE --exclude-dir=node_modules --exclude-dir=dist "@inator(/|\\\\/|\\[)" .`
   finds nothing; type check, build, lint and the kit's specs pass.

## 3.2.1 — 2026-12-11

A patch release that prepares the kit for publishing its source: a licence,
the third-party notices, and fixtures without anyone's real name. No API
change.

### Added

- `LICENSE`: MIT. `package.json` (and the lockfile's root entry) say
  `"license": "MIT"`.
- `THIRD_PARTY_NOTICES.md` (in the package too): the Inter and JetBrains Mono
  fonts (SIL Open Font License 1.1, their licence texts now beside them in
  `src/assets/fonts/`) and the Lucide icons (ISC; the Feather-derived glyphs
  also MIT).

### Changed

- The placeholders of the invite note (`GenerateInviteModal`) and of the
  member's name (`SettingsMembersPage`) suggest `casey` instead of a
  maintainer's name.
- README: installing names the `@inator` scope's registry generically
  (`<registry-host>` placeholders with the token line, to be filled in once
  the public registry is chosen).

### Tests and docs

- Examples, docs-site pages and tests use neutral account names (`jordan`,
  `casey`, `sam`; same length and order as the old ones) and no production
  host names; comments keep their reasons without naming who asked or which
  review round found them.

### Docs

- 3.0.0 "Migrating to 3.0", step 2, and docs/v2.md "To check an
  application": the grep matches the root's name after `from`, `import` or
  `(`, so a test's `vi.mock('@inator/ui-kit', …)`, `vi.importActual` and
  `import('…')` are found too (the old one matched `from '@inator/ui-kit'`
  only), and it reads all of `frontend/` (not only `src/`). Bundler config
  naming the package (`inline`, `noExternal`) is not matched.

## 3.2.0 — 2026-12-08

A minor release: the last v1 leftover in use gets its v2 twin.

### Added

- v2 `KeyboardHint`: a keyboard-only hint ("↵ save · Esc close") with the
  keys as `<kbd>` caps in GlobalSearch's look (a 2px bottom edge, the
  monospace, muted), sized to a `ModalFooter`'s `#meta`. Under
  `(hover: none) and (pointer: coarse)` (a phone, a tablet) it is not
  drawn; a mouse, a trackpad or a stylus that hovers keeps it. Class
  `ik-keyboard-hint`. Alone in a `ModalFooter`'s `#meta`, the meta is not
  drawn either there: no empty row over a sheet's actions, a card's actions
  stay at the right. Other words of the meta go in an element of their
  own (a `<span>`): bare text beside the hint is hidden with it.

  ```vue
  <template #meta><KeyboardHint><kbd>Esc</kbd> close</KeyboardHint></template>
  ```

### Deprecated

- The base class `.inator-keyboard-hint` (in `style/core.css`): use
  `KeyboardHint`. It still hides on a touch screen; the next major removes
  it.

## 3.1.0 — 2026-12-08

### Added

- v2 `SegmentedPicker` `columns` and `phoneColumns`: segments to a row, the
  rest on more rows in order (`phoneColumns` up to 767px, `columns` or one
  row above it). A date's six qualifiers go two rows of three on a phone
  with `phoneColumns: 3`, with no `grid-template-columns` of the
  application's own over the picker's grid (not a supported selector).

### Fixed

- v2 `SegmentedPicker`: the thumb is the chosen segment's box across and
  down. It was measured across only and pinned to the picker's top and
  bottom, so on two rows (familyinator's date qualifier on a phone,
  «Between» chosen) it raised a segment of each row; now it raises the
  chosen one alone and slides to another row too (no slide with reduced
  motion). One row looks as before.

## 3.0.0 — 2026-12-08

A major release: the root entry (v1) is removed. `@inator/ui-kit/v2` stays
the entry it was, so an application on v2 changes no import; every
application already is (0 imports of the root, 2026-12-08).

### Removed

- The root entry `@inator/ui-kit` (`dist/index.js`, its 336 names) and the
  code only it reached: 166 source files under `src/components`,
  `src/composables`, `src/layout`, `src/directives`, `src/theme.ts`,
  `src/constants.ts` and `src/index.ts`, found by the import graph from the
  kept entries (`/v2`, `/v2/measurements`, `/api`, `/runtime`, `/vite`,
  `/code-editor`, `/data-format`, `/codes` and `style/core.css`). v2 reached
  one of them, a types shim (`components/credentialTypes.ts`); `/api` now
  imports those types from `src/v2/credentials/types.ts`. 276 of the root's
  names have a same-named export in `/v2`, `/api` or `/runtime` (a
  component's props can differ: v2 `DashboardHeader` has no `range`); the
  other 60 have their v2 twin under another name or are not ported, as the
  Status table in docs/v2.md says (`PageCard` → `Card` + `CardContent`,
  `ModalCard` → `Modal`, `ActionButton`/`SoftButton` → `Button`,
  `FormField` → `Field`, `FormSelect` → `Select`, `ResponsiveDrawer` →
  `Modal` sheet, `createInatorTheme`/`inatorBrandCssVars` → `AppScaffold`
  `brand`, …).
- `@inator/ui-kit/style.css` (`dist/index.css`) and
  `@inator/ui-kit/style/measurements.css` (`dist/measurements.css`): the
  root components' rules. `style/core.css` stays (the tokens, fonts and base
  rules, then v2.css); `v2.css`, `v2/measurements.css` and `codes.css` stay.
- From core.css: every rule of a root component and of naive-ui (`.n-*`:
  the menu entries, the data-table look, naive's close button and confirm
  dialog, the checkbox and switch drawn in naive's geometry). The base rules
  applications use stay: the `--color-*`/`--inator-*` tokens, the fonts,
  `inator-glass`, `inator-tertiary-link` and `inator-keyboard-hint` (hidden
  on a touch screen, as the root `ModalFooter` did; moneyinator and
  movieinator put it in a v2 `ModalFooter`). v2's `AppTabBar` drops the
  selectors that placed the root `FloatingActionButton`.
- The `naive-ui` and `@vicons/ionicons5` peer dependencies (optional since
  1.45.0) and the dev dependencies only the root needed (`naive-ui`,
  `@vicons/ionicons5`, `@css-render/vue3-ssr`).
- `package.json` `main` and `types` (they named the root).

### Sizes

- `style/core.css`: 417,804 → 274,386 bytes (gzip 64,459 → 43,676).
  `v2.css` 268,171 → 267,897.
- The package: 2,112,234 → 1,770,070 bytes packed, 8.11 → 6.13 MB
  unpacked, 2,523 → 1,799 files. An application's JavaScript does not
  change: no application imported the root.

### Migrating to 3.0

For each application (ONE PR each):

1. `npm install --save-exact @inator/ui-kit@3.0.0` in `frontend/` and commit
   `package.json` and `package-lock.json`.
2. Prove nothing imports the removed paths; from the application's root
   this prints nothing:
   `grep -rnE --exclude-dir=node_modules --exclude-dir=dist "(from|import|\()\s*[\"']@inator/ui-kit[\"']|@inator/ui-kit/style(\.css|/measurements\.css)|ui-kit/dist/(index|measurements)\." frontend .ci`
   It matches the root's name after `from`, `import` or `(`: an import of
   any form, and also a test's `vi.mock('@inator/ui-kit', …)`,
   `vi.importActual` or `import('@inator/ui-kit')` type (moneyinator had 4
   such mocks; the first version of this step matched `from '…'` only and
   missed them). Rewrite a root mock as a mock of `/v2`, the module the code
   under test imports. The package's name in a list in bundler config
   (`test.server.deps.inline`, `ssr.noExternal`, `optimizeDeps`) and in
   package.json is not matched and stays: it covers every subpath.
   Imports of `/v2`, `/v2.css`, `/v2/measurements(.css)`, `/api`,
   `/runtime`, `/vite`, `/code-editor`, `/data-format`, `/codes(.css)` and
   `/style/core.css` stay as they are.
3. A test that reads the kit's stylesheet reads core.css:
   `require.resolve('@inator/ui-kit/style.css')` →
   `require.resolve('@inator/ui-kit/style/core.css')` (steaminator
   `tests/components/farm-pool-form.spec.ts`);
   `node_modules/@inator/ui-kit/dist/index.css` →
   `node_modules/@inator/ui-kit/dist/core.css` (familyinator
   `tests/components/timeline-upcoming.spec.ts`). core.css carries v2.css,
   so a v2 component's rules are there.
4. `naive-ui` and `@vicons/ionicons5` are no longer peers: an application
   that still lists either removes it (none did on 2026-12-08).
5. Optional, when the file is touched: an application's own CSS rules that
   target a root class (`.inator-tone-chip`, `.ak-soft-button`,
   `.inator-section-header__*`, `.ak-page-header__title`,
   `.inator-metric-card`, `.ak-masked*`, `.inator-ranked-bar-row__*`) match
   nothing since the page moved to v2 and can go.
6. Build, the app's affected specs, deploy as usual. No visible change is
   expected: core.css lost only rules no v2 page renders.

## 2.77.0 — 2026-12-05

A minor release: v2 `FloatingPanel` takes the element that opens it.

### Added

- `FloatingPanel` `trigger` (an element, or `null`): what opens it, a
  button or an element holding one. A press in it is never a press outside
  (`lightDismiss`), and the focus goes back to it (or the first thing in it
  that takes the focus) when the panel closes. Without it the opener is,
  as before, the element with the focus when it opens. Safari and Firefox
  on macOS do not focus a clicked button, so a button toggling a
  `lightDismiss` panel had no opener there: its press closed the panel and
  its click opened it again at once (cheatinator's radar windows worked
  around it with `useWindowTrigger`, which can go). Nothing changes for a
  panel without a `trigger`.

## 2.76.0 — 2026-12-05

A minor release: `useDialog` is exported from `@inator/ui-kit/v2`.

### Added

- `useDialog` (and its `DialogOptions` type) is public. It is what every
  kit dialog (`Modal`, `ConfirmDialog`, `PhotoViewer`, `SettingsDialog`, the
  sheets) is built on, but an application that drew a dialog of its own
  (healthinator's full-screen ECG viewer) could not reach it, and would have
  had to copy it to get the dialog stack: the page inert and not
  overscrolling, Escape and a backdrop click as `dismiss` (the owner
  decides), a browser close while still wanted shown again, a kit dialog
  opened from it standing over it, and the focus back on the opener.
  Nothing changes for the kit's own dialogs.

## 2.75.0 — 2026-12-05

A minor release: a v2 `AutoComplete`, free text with suggestions
(ui-kit#442; moneyinator's Merchant on naive `NAutoComplete` until now,
which kept its transaction dialog off the v2 `Modal`).

### Added

- `AutoComplete` (+ `AutoCompleteOption`): `v-model` is the typed text;
  `options` (strings or `{ label, value }`) list under it in the kit's
  list panel on the top layer (it opens inside a v2 `Modal`); `search`
  says each typed change; the arrows light a suggestion and Enter or a
  press picks it (`update:modelValue` with its value, then
  `select(value, option)`); Enter with none lit stays the form's. Escape
  shuts the list only; leaving the field, a press outside or the field
  scrolled out of sight shut it too. `loading` (`aria-busy`, a turning
  mark), `clearable`, `placeholder`, `disabled`, `readonly`, `listLabel`.

### Migrating

- naive `<NAutoComplete v-model:value="form.merchant_name"
  :options="merchantSuggestions" placeholder="free text"
  @select="onMerchantSelect" />` → `<AutoComplete
  v-model="form.merchant_name" :options="merchantSuggestions"
  placeholder="free text" @select="onMerchantSelect" />` in its `Field`
  (`select`'s first argument is the value, as naive's). The dialog around
  it can then be a v2 `Modal`.

## 2.74.0 — 2026-12-05

A minor release: v2 `DataTable` rows that open (ui-kit#444; steaminator's
Pipeline → Live results, the last naive `NDataTable` there).

### Added

- `DataTable` `expand` slot (`{ row, index }`): a disclosure column after
  the check column, a chevron button per row ("Details for <row>",
  `expandLabel`; the column's hidden header `expandHeader`, "Details") with
  `aria-expanded` and, while open, `aria-controls` naming the detail row
  under it. The detail is one cell across the row whose content is held at
  the box's left and as wide as the box, so a phone's wide row scrolls
  under it while it stays in view. `expandable(row)`: which rows open (all
  by default). `expanded` + `update:expanded` (`v-model:expanded`, keys by
  `rowKey`, else the index): the page holds the open rows; unset, the
  table does; without a `rowKey` an open row stays open only while the
  same row object is at its index (an appended page keeps it; a re-sort
  or rows fetched anew close it: pass a `rowKey` there). The
  detail's content starts under the record's first column. With
  `selection` too, the first column holds beside both leading columns.

### Migrating

- naive `{ type: 'expand', renderExpand: row => … }` in the columns →
  drop the column; pass the same render as the `expand` slot
  (`#expand="{ row }"`) and `expandable` where naive had `expandable`.
  naive's `expanded-row-keys` → `v-model:expanded`. The chevron sits in
  its own first column (after the check column), not in the column's
  place (a visible change); the detail spans the box, not the table.

## 2.73.0 — 2026-12-05

A minor release: v2 `NumberInput` `clearable` (ui-kit#233; owner decision
2026-12-05 12:16 for fitnessinator's Default rest and healthinator's
Intensity, the last naive `NInputNumber clearable`s).

### Added

- `NumberInput` `clearable`: an × while there is a number, 0 included (a
  number typed but not yet left too), after the suffix and before the
  steppers, out of the tab order as they are. One press empties the field
  to `null` and leaves the focus in it; leaving it empty keeps `null`
  (never `min`). No × while empty, disabled or read-only. `clearLabel`
  names it ("Clear").

### Migrating

- naive `<NInputNumber v-model:value="rest" clearable :min="0" />` →
  `<NumberInput v-model="rest" clearable :min="0" />` in its `Field`
  (fitnessinator TemplateEditor Default rest; healthinator
  MedicationEffectModal and MedicationLogModal Intensity, 0–10). Name the ×
  with `clear-label` where "Clear" is not enough ("Clear intensity").

## 2.72.0 — 2026-12-05

A minor release: a v2 toast that holds live content (owner decision
2026-12-05 12:16; fitnessinator's body measurement on naive
`useNotification` until now).

### Added

- `ToastOptions` `title`, `content` and `closable`: a toast with a title or
  content is a card of one width (`min(360px, 100vw − 24px)`): the title,
  the text under it as its detail, then `content`, a render function drawn
  as a component of its own, so what it reads (a reading's reactive state)
  redraws it in place while it stands. The content's subtree is
  `aria-live="off"`: a weight that ticks is not read out each time; the
  title and the text still are. `closable: false` draws no ×.
- `ToastHandle.update(patch)` (and `updateToast(id, patch)`,
  `useToast().update`): a standing toast's `tone`, `title`, `text`,
  `content`, `closable` and `duration` change in place, with no second
  entrance. A `duration` starts its timer again from then; while the focus
  is in the toast it waits and starts on the release. Nothing once the
  toast is gone. `ToastUpdate` is its type.

### Migrating

- naive `useNotification().create({ type, title, description, content:
  () => h(Card, { state }), duration: 0, closable: false })` (fitnessinator
  `BodyMeasurementNotifier`) → `const handle = useToast().show(type,
  description, { title, content: () => h(Card, { state }), duration: 0,
  closable: false })`; where it set `handle.type`, `handle.title`,
  `handle.closable` and `handle.duration` → `handle.update({ tone, title,
  closable: true, duration: 7000 })`; `handle.destroy()` →
  `handle.dismiss()`. The card's own spacing may drop the notification
  body's; the toast stands in the top centre column, not a corner (a
  visible change).

## 2.71.0 — 2026-12-05

A minor release: a v2 `DataTable` column that gives way (ui-kit#434).

### Added

- `DataTableColumn` `fill`: the column takes what the other columns leave
  of the box, and its cells end in "…" on one line (the whole text their
  tooltip) instead of widening the table, so the table fits its box and
  does not scroll sideways (mailinator's lists of a name, a chip and a row
  menu on a phone). Without it the table keeps its own width, as before.
  It gives way down to a floor, the column's `minWidth` (else
  `min(8rem, 40vw)`): only when the other columns and that floor fit does
  the sideways scroll go; otherwise the table scrolls as before and the
  fill column keeps its floor, so each row stays named.

### Migrating

- mailinator's `.mail-list-table .ik-data-table__lead { width: 100% }` and
  `.mail-list-key { width: 0; min-width: 100%; … }` (the workaround on the
  kit's internal class): `fill: true` on the name column; drop both rules.

## 2.70.0 — 2026-12-05

A minor release: the measurement explorer on v2, the second and last of
the Measurement family (owner decision 2026-12-05), so healthinator and
fitnessinator can leave the root's explorer and naive-ui with it.

### Added

- v2 `MeasurementExplorer` from `@inator/ui-kit/v2/measurements` (styles in
  `v2/measurements.css`): the root's explorer with the same props, events
  and model. Its naive parts are v2: the range a `SegmentedPicker` with two
  `DateInput`s for a custom one, the actions `Button`s with the kit's
  icons, a deletion asked in the kit's confirm dialog
  (`useConfirmAction`), the whole history a wide `Modal`, a load in
  progress the kit's `Loading` over the panel.
- `useMeasurementRange` (the shared range model) also sets a custom range
  by value: `setCustomStart`, `setCustomEnd`.

### Migrating

- `import { MeasurementExplorer } from '@inator/ui-kit/v2/measurements'`
  with `@inator/ui-kit/v2/measurements.css`: the same bindings. A page with
  no `AppScaffold` mounts a v2 `ConfirmHost` for the delete question
  (without one it is the browser's `confirm()`). An application's own
  rules on the root's `.measurement-*` classes move to `.ik-measurement-*`.
  Visible changes: the range is the v2 segmented control and date fields,
  Delete asks in a dialog instead of a popover by the button, View all opens
  a dialog (a phone's sheet) instead of a side drawer, and the v2 buttons
  and tokens throughout.
- Then `style/measurements.css` and the root `MeasurementExplorer` /
  `MeasurementEventModal` imports go; with them the last naive-ui of the
  measurement pages.

## 2.69.0 — 2026-12-05

A minor release: the first of the Measurement family on v2 (owner decision
2026-12-05: the measurement explorer moves into the kit as a shared v2
module, for healthinator and fitnessinator), the dialog that logs an
event.

### Added

- `@inator/ui-kit/v2/measurements` (and its sheet,
  `@inator/ui-kit/v2/measurements.css`): the v2 Measurement family, a
  subpath and a sheet of their own as the root's `style/measurements.css`,
  so `v2.css` carries none of it.
- v2 `MeasurementEventModal` and the `Measurement*` types from it: the
  root's "Log measurement event" on the v2 `Modal`, with the same props,
  events and rules (a decimal comma read as a point, other text refused
  under its field with Log disabled, optional parameters behind "Add more
  parameters" unless the group's `entry_visible_optional_keys` names them,
  a save in flight cannot be left). The group is a tab row of chips in a
  `ScrollRow`; each value a `Field` + `TextInput` with its unit as the
  suffix; the date and time a `DateInput` and a `TimeInput`.
- `icons.body` (Lucide `person-standing`) and `icons.temperature`
  (`thermometer`): the body-dimensions and temperature groups' icons.
- The chosen group's chip is scrolled into view as the dialog opens (as
  the root did), clear of the group row's fade.
- v2 `ScrollRow` exposes `reveal(element)` (through a template ref): it
  scrolls an item into view clear of the fades, as a focused item comes;
  an element outside the row moves nothing.

### Fixed

- v2 `ScrollRow`: a focused element inside a wrapper wider than the row
  (the row's one item a `tablist` of chips, as the measurement dialog's
  groups) stayed out of view, the row aiming at the wrapper's start. The
  focused element's outermost box that still fits the room between the
  fades comes clear of them now.

### Changed

- The measurement model (`measurementTypes`, `…Model`, `…Chart`,
  `…ChartInteraction`, `…Comparison`, `…ExplorerLayout`, `…History`,
  `…Range`) and `parseDecimalInput` moved into the clean layer
  (`src/v2/measurements`, `src/v2/runtime/decimals`); the root modules
  re-export them, so the root and v2 families share one model and v2
  imports nothing from the root. No export changed.

### Migrating

- `import { MeasurementEventModal, type MeasurementRepository, … } from
  '@inator/ui-kit/v2/measurements'` instead of the root, and
  `import '@inator/ui-kit/v2/measurements.css'` once (beside `v2.css`)
  instead of `style/measurements.css`: the same bindings. Visible
  changes: the v2 dialog (title, fields, buttons), the group chips scroll
  with a fade instead of ‹ › buttons, optional parameters say "Optional"
  instead of a star on the required ones, and the date and the time are two
  fields. Keep the root `MeasurementExplorer` until its v2 release.

## 2.68.0 — 2026-12-05

A minor release: a v2 `FloatingPanel` (owner decision 2026-12-05), one
non-modal window for familyinator's map and tree panels (the root
`FloatingPanel`) and cheatinator's radar windows (its own draggable
windows), so both can leave naive-ui there.

### Added

- v2 `FloatingPanel`: a window over a page that stays live behind it
  (`role="dialog"`, `aria-modal="false"`), framed and raised as the kit's
  popups, under the top layer so a v2 list, menu or `Modal` it opens draws
  above it. `v-model:show`; `title`, `subtitle`, `#actions` before the ×,
  the body (scrolls past the room), `#footer`.
  - Drags by its header (not its buttons) or by the arrow keys on its
    heading (12px, 32 with Shift); stays 12px inside `surface` (the window
    by default) as it or the window resizes; a surface with a tab bar over
    its foot sets `--ik-floating-panel-bottom`.
  - Opens centred, at `v-model:position` (px from the surface's left top),
    or where it was left (`remember`, a key stored in `localStorage`).
  - Several open at once: a press or the focus in one brings it in front
    (`ik-floating-panel--front`); `raise()` and `focus()` exposed.
  - `resizable`: a grip at its right foot (pointer, or arrow keys on it)
    between `minWidth`/`minHeight` and `maxWidth`/`maxHeight`,
    `v-model:size`, remembered with the place.
  - Closes on the ×, Escape with the focus in it (unless an open list,
    menu or dialog in it takes the Escape), or with `lightDismiss` a press
    outside it (not on its opener, nor on the top layer: an open modal
    dialog or popover; another floating panel is outside). Focus on its ×
    when it opens (`focusOnOpen`), back on the opener when it closes, as it
    came (unringed after a pointer).
  - On a phone the v2 `Modal`'s sheet with the same parts
    (`phone="sheet"`, the default), or the window (`phone="window"`).
  - Types `FloatingPanelPosition`, `FloatingPanelSize`,
    `FloatingPanelPhone`.

### Migrating

- Root `FloatingPanel` (familyinator's Map place panel and Tree view):
  v2 `FloatingPanel` with the same `v-model:show`, `title`, `subtitle`,
  `width`, `surface`, `close-label`, `phone`, default slot and `#footer`.
  The root closed on any press outside it: add `light-dismiss` to keep
  that (the Map's place panel), or leave it off so the page behind can be
  used with it open (the Tree view's settings, applied while you watch).
  The root centred again on every open; add `remember="…"` to open where
  it was left. Visible change: the v2 frame (raised surface, 15px title,
  a v2 ×) instead of the root glass; on a phone a v2 `Modal` sheet
  instead of naive's drawer.
- An application's own draggable window (cheatinator's
  `useDraggableFloatingPanel`: the radar preferences, a player's details,
  the player ESP, the item filter): a v2 `FloatingPanel` with
  `:surface` the radar surface, `v-model:position` where the page holds
  the places (a cascade of several windows) or `remember` where it does
  not, `resizable` with its bounds and `v-model:size` for the ESP window,
  `#actions` for the header's buttons (Follow), `phone="window"` to keep
  windows on a phone, and `light-dismiss` for the popover-like ones. The
  stack order is the kit's (a press brings a window in front), so the
  page's `stackIndex`/`focus` bookkeeping goes. Delete the composable and
  its geometry helpers.

## 2.67.0 — 2026-12-05

A minor release: every icon the applications still drew with
`@vicons/ionicons5` (125 glyphs over ten applications), so they can drop
the package; movieinator's `minus` among them.

### Added

- `navIcons` (and `icons`) `map`, `photos`, `timeline`, `tree`, `pools`:
  menu entries familyinator and steaminator drew with Ionicons, each drawn
  unlike every other entry.
- `icons`: the controls `minus`, `collapse`, `maximize`, `minimize`,
  `external`, `share`, `copy`, `merge`, `pause`, `repeat`, `locate`,
  `doneAll`, `previous`, `addPerson`, `removePerson`, `import`, `live`
  (a picker leaves them out); the things and states `time`, `attachment`,
  `folderOpen`, `chart`, `trend`, `records`, `newspaper`, `mic`, `heart`,
  `hearted`, `heartOff`, `favourited`, `heartRate`, `pulse`, `lab`,
  `medical`, `weight`, `workout`, `walk`, `bluetooth`, `chip`, `gauge`,
  `cash`, `building`, `earth`, `church`, `shield`, `night`, `telescope`,
  `terminal`, `failed`, `alert`, `blocked`. Lucide's drawings; `copy`,
  `addPerson` and `time` share `duplicate`'s, `registration`'s and
  `timeline`'s.
- The first filled glyphs: `hearted` and `favourited`, the "on" state of
  `heart` and `favourite`, their shapes painted in the current colour.

### Migrating

- Each `@vicons/ionicons5` import → the kit's name (`docs/v2.md`, Icons,
  has the whole list): `<Icon><AddOutline /></Icon>` → `<Icon name="add" />`,
  `#icon` → `<icons.add />`, a table of components → `icons.add`, a menu →
  `navIcons.map`. Filled and outline pairs: `Heart`/`HeartOutline` →
  `hearted`/`heart`, `Star`/`StarOutline` → `favourited`/`favourite`.
  `RemoveOutline` → `minus` (or `zoomOut` in a zoom pair, 2.65.0).
  `ArrowBackOutline` → `previous` (an arrow; `back` is the chevron).
  `ChevronUpOutline`/`ChevronDownOutline` by meaning: a section folded or
  unfolded → `collapse`/`expand`; a "Move … up/down" button (healthinator's
  file, section and result reorder) → `up`/`down` (the kit's arrows: a
  visible change).
- Then drop `@vicons/ionicons5` from the application's `package.json` and
  add the kit's `lint/biome.json` to its `lint` script (see Icons) so a new
  import fails CI. A few drawings differ from the Ionicons ones (Lucide's
  hand): name them under "Visible changes".

## 2.66.0 — 2026-12-05

A minor release: three gaps the fleet's v2 migration reported (ui-kit#223,
ui-kit#431, cookinator's change sheet).

### Added

- v2 `PageAction` `compact` (ui-kit#223; the root's `floatingCompact`): on
  a phone the floating button is folded to its icon (a 42px square, named
  and titled by its label) from the start, however far the page has
  scrolled, for a page whose rows scroll in a pane of their own (a live
  stream in a fixed-height list) and never the page. Needs an `#icon`; the
  desktop's button keeps its label.
- `useRowSelection` `locked` (ui-kit#431; the root `selectionColumn`'s
  `disabled`): a ref or getter, true while a bulk action over the picked
  rows runs. Nothing picks or lets go (`pick`, `pickAll` do nothing), a
  `DataTable`'s check boxes, the header's too, are drawn disabled, and the
  picks stay picked and counted: `allPicked` and `pickable` are as they
  were, so the header box and a `SelectionBar` still say "all" (Clear, not
  Select all). Returned as `locked`. A settings list's selection mode
  (`useSelectionMode`) stays as it is meanwhile: Select, Done and Esc
  neither leave it nor drop the picks.

### Fixed

- v2 `ComboBox`: an option without a `group` after grouped ones was drawn
  under the last group's heading, as one of its options. A line now ends
  the group and the option stands under no heading; the arrows step over
  the line. So does a `creatable` "Create …" row after a group. A group
  whose name comes again after another gets its heading again without a
  duplicate key.

### Migrating

- netruninator's `FloatingActionButton` `floating-compact` (StreamView):
  the page's v2 `PageAction` with `compact` and its `#icon`; drop the root
  button and the page's `--ik-page-bottom: 84px` (a `PageShell` leaves the
  floating button's room).
- A list whose bulk action locked the check column with `canPick` (or the
  root `selectionColumn`'s `disabled: () => busy`):
  `useRowSelection(rows, rows, canPick, { locked: busy })`, the `canPick`
  back to "no action applies to this row", and the `SelectionBar`'s
  `:busy="busy"` as before.
- An ungrouped option listed first to keep it out of a group (cookinator's
  ChangeSheet "Something else"): it may go back to its place after the
  groups.
- naive `NTooltip` on a control (an icon button's name on hover): no v2
  twin by design. A v2 control's tooltip is its native `title` (as v2's
  own icon buttons, `CardAction` and the folded `PageAction` do): put the
  words in `title` (and `aria-label` on an icon-only `Button`), drop
  `NTooltip`. A tip on something that is not a control (a figure, a chip
  with more to say), or one that must open on a touch screen: `InfoTip`
  with the thing in `#trigger`. Neither covers a tooltip a touch screen
  must not show: `title` never shows on touch.
- naive `NVirtualList` (a long live buffer drawn as it scrolls): no v2
  twin. It is unthemed and needs no `NConfigProvider`, so an application
  may keep it while `createInatorTheme`, `NConfigProvider` and every other
  naive import go; a `DataTable` with `loadMore` or `AutoLoadMore` is for a
  paged list, not a stream of thousands of rows.

## 2.65.0 — 2026-12-04

A minor release: the icons dashinator's free-page designer still drew with
`@vicons/ionicons5` (ui-kit#421).

### Added

- `icons.redo`, `snap`, `grid`, `zoomIn`, `zoomOut` and `unlock` (Lucide's
  `redo-2`, `magnet`, `grid-3x3`, `zoom-in`, `zoom-out`, `lock-open`).
  Controls: `pickerIcons()` leaves them out.

### Migrating

- `ArrowRedoOutline`, `MagnetOutline`, `GridOutline`, `RemoveOutline` (zoom
  out; zoom in may move from `add` to `zoomIn`) and `LockOpenOutline`:
  `<Icon name="redo" />` and the rest; drop `@vicons/ionicons5` and its
  `biome-ignore` lines.

## 2.64.0 — 2026-12-04

A minor release: a v2 `TimeInput`, so todoinator's task dialog and
schedules can leave naive's `NTimePicker` (its panel was inert inside a v2
`Modal`).

### Added

- v2 `TimeInput`: the browser's own time field in a v2 control.
  `v-model` "HH:mm" or null, `step` in minutes, `min`, `max` (a time typed
  past them or off the step becomes the nearest allowed when the focus
  leaves), `clearable`, `disabled`, `readonly`, `focus()`; named by its
  `Field`, usable inside a `Modal`.

### Migrating

- `NTimePicker` with `format="HH:mm"`: a v2 `TimeInput` with `v-model`.
  The model is the "HH:mm" text, not naive's timestamp: convert where the
  application kept milliseconds. The field's 12- or 24-hour display is the
  browser's.

## 2.63.0 — 2026-12-04

A minor release: a v2 `ColorInput`, so cheatinator's marker editor can be a
v2 `Modal` (naive's colour picker was inert inside one).

### Added

- v2 `ColorInput`: a colour as "#rrggbb" or null. A swatch that is the
  browser's own colour picker, usable inside a `Modal`, and the code typed
  beside it (short or long, any case, taken once whole). `clearable`,
  `pickerLabel`, `clearLabel`, `placeholder`, `disabled`.

### Migrating

- `NColorPicker` with `:show-alpha="false"`, `:modes="['hex']"` and
  `clearable`: a v2 `ColorInput` with `v-model` and `clearable`, in its
  `Field`. The picker is the browser's (its own look on each system), not
  naive's panel.

## 2.62.0 — 2026-12-04

A minor release: a v2 `ActionMenu` trigger with a chevron after its words,
for the pickers cheatinator drew through the root's `#trigger`.

### Added

- v2 `ActionMenu` `chevron`: on a labelled trigger, a chevron after the
  words instead of the ⋮ before them (an `#icon` still stands before them).
  The words are cut with "…" when the row is narrow, the chevron stays, and
  the whole label is the tooltip.

### Migrating

- A root `ActionMenu` with a custom `#trigger` that is a labelled button
  with a trailing ⌄: a v2 `ActionMenu` with `label`, `chevron`, `size` and
  `aria-label`; drop the `#trigger` and its own ⌄ and ellipsis styles.

## 2.61.0 — 2026-12-04

A minor release: v2's `BatchRunner`, for the account lists of steaminator
and mailinator.

### Added

- v2 `BatchRunner` (+ `BatchRunnerAction`, `BatchRunnerProgress`,
  `BatchRunnerResult`, `batchRunnerOptions`): the root's runner on v2
  controls. The same props, events, `#selection-actions` and toasts; the
  action a filterable `ComboBox`, the concurrency a stepper `NumberInput`,
  the progress a v2 `Progress`, Select by login a v2 `Modal`. A card of its
  own, as the root's. Copy failed falls back to the copy command without
  the clipboard API (plain HTTP) and says it copied only when it did.

### Migrating

- `BatchRunner`: import it from `@inator/ui-kit/v2`, the same bindings.
  `actions` may stay in naive's shape (a group `{ type: 'group', label,
  children }` becomes a heading in the list) or move to v2 `SelectOption`s
  with `group`. The types `AccountBatchResult`, `BatchRunnerProgress` and
  `BatchRunnerActionOption` are `BatchRunnerResult`, `BatchRunnerProgress`
  and `BatchRunnerAction` from v2. Visible: v2 controls and look (a
  ComboBox for the action, v2 buttons, the v2 progress bar).

## 2.60.0 — 2026-12-04

A minor release: a v2 `Slider`, so movieinator's rating control can leave
naive's `NSlider` (and with it `vFocusLabel`, `createInatorTheme` and its
`NConfigProvider`).

### Added

- v2 `Slider` (+ `SliderMark`): a native range input in v2's look.
  `v-model` a number or null (no value yet), `min`, `max`, `step`,
  `disabled`, `marks` (ticks with optional labels under the thumb at their
  values), `valueText`. The keyboard, a pointer and a finger move it as the
  browser does (a press on the waiting thumb of a null slider sets a value
  too); a `Field`'s caption names it, its error makes it invalid.

### Migrating

- `NSlider` with `v-focus-label`: a v2 `Slider` in a `Field` (or with
  `aria-label`), `v-model` instead of `:value` / `@update:value`. Drop
  `:tooltip="false"` (it has none) and the `v-focus-label`. A null value
  needs no stand-in: the slider shows it waiting in the middle, dimmed.

## 2.59.0 — 2026-12-04

A minor release: v2's Filters button on its own, for a list with no search
(the root's `FilterPopover` alone in a header: healthinator's condition
activity, cheatinator's sessions).

### Added

- v2 `FilterButton`: `FilterToolbar`'s Filters button and its panel, on
  their own, for a card's or a page header's `#actions`. The same funnel
  with its count (or the framed button with `filterButton="label"`), the
  popover on a desktop and the sheet on a phone, the same focus and Escape.
  `v-model:show`, `reset`, `label`, `resetLabel`, `doneLabel`,
  `activeCount`, `activeCountText`, `size`.

### Changed

- v2 `FilterToolbar` draws its Filters button with `FilterButton`; its
  markup, classes and behaviour are unchanged.

### Migrating

- A root `FilterPopover` on its own: import `FilterButton` from
  `@inator/ui-kit/v2` with the same fields in its slot. `v-model:show`,
  `active-count`, `label`, `reset-label`, `done-label` and `@reset` stay.
  `button-size` becomes `size` (v2's `small` · `toolbar` · `medium` ·
  `large`); drop `width` (two `FilterColumn`s make it 640px), `placement`
  and `mobile-sheet`. The button is the v2 funnel by default;
  `filter-button="label"` keeps a button that says its label.
- A `FilterPopover` inside a root `FilterToolbar`: the v2 `FilterToolbar`,
  as before.

## 2.58.0 — 2026-12-04

A minor release: six more root components in v2, so the applications using
them can leave the root entry (`CopyButton` and `CredentialBar` in
dashinator, netruninator, steaminator, cheatinator and mailinator;
`FilterDateRange` in fitnessinator, healthinator and moneyinator;
`LoadFailure`, `Sparkline` and `RangePicker` in one each).

### Added

- v2 `CopyButton` on the v2 `Button`: the same value, mask, label and
  toasts; `variant` ghost (default) · quiet · soft, the v2 Button's sizes.
- v2 `CredentialBar` and `CredentialBarItem`: the same props, slots and
  wrapping, framed as a v2 field, the values v2 `CopyButton`s.
- v2 `LoadFailure`: an error `InlineNotice` with a soft "Try again" `Button`.
- v2 `Sparkline`: the same props and drawing; the geometry is one module for
  both layers (the root's draws exactly as before).
- v2 `FilterDateRange`: two v2 `DateInput`s under one caption, the same
  millisecond `v-model:start` / `v-model:end`. A typed day past the other
  end, or a year still being typed, is not taken: the range never turns
  inside out, and a refused day leaves nothing of itself (the field goes
  back to the day it held when the focus came in).
- v2 `RangePicker`: v2 segments on a desktop, a v2 chip with a sheet on a
  phone, over the same `useRangePicker` state.

### Migrating

- `CopyButton`: import it from `@inator/ui-kit/v2`. `size="tiny"` becomes
  the default (`small`); `size="medium"` stays; `:quaternary="false"` becomes
  `variant="quiet"` (a frame) or `"soft"`. `mono` text is the kit's
  monospace without the 1px letter spacing. A style on
  `.inator-copy-button__value` targets `.ik-copy-button__value`.
- `CredentialBar`, `CredentialBarItem`: import them from
  `@inator/ui-kit/v2`, the same props and slots. The frame is v2's (10px
  corners, the border token, surface 1). Styles on `.inator-credential-bar*`
  target `.ik-credential-bar*`.
- `LoadFailure`: import it from `@inator/ui-kit/v2`, nothing else changes.
- `Sparkline`: import it from `@inator/ui-kit/v2`, the same props.
  `--inator-sparkline-endpoint-opacity` is `--ik-sparkline-endpoint-opacity`.
- `FilterDateRange`: import it from `@inator/ui-kit/v2`, the same models and
  labels. The fields are v2 date inputs (the browser's own field and the
  kit's calendar); drop `first-day-of-week` and `input-readonly`.
- `RangePicker`: import it from `@inator/ui-kit/v2`, the same props; the
  state still comes from `useRangePicker` (v2 since 2.57.0).

## 2.57.0 — 2026-12-04

A minor release: the root's relative time, eyebrow, single-flight action and
remembered range, from `@inator/ui-kit/v2`, so an application can leave the
root entry without them (nine applications import `TimeAgo` or
`useAsyncAction` from the root, six `Eyebrow`).

### Added

- `TimeAgo` in v2: the root's relative time ("3h ago", "in 2d") with the
  same props, on a native `<time>` whose `datetime` is the moment and whose
  `title` (the browser's tooltip) is the full date and time with seconds in
  the page's format. `muted` is the muted colour at 13px. No naive tooltip.
- `Eyebrow` in v2: the small spaced capitals over a heading or a figure, the
  same props (`as`, `tone`) and look, on `ik-eyebrow`.
- `useAsyncAction` (+ `AsyncActionHandler`, `AsyncActionRunner`,
  `AsyncActionState`), `timeAgo`, `useNowTick`, `useRangePicker`,
  `rangeOption` (+ `RangeOption`, `RangePickerSource`, `RangePickerState`)
  from v2: moved under `src/v2/composables/` unchanged; the root re-exports
  them, so both layers share one clock.

### Migrating

- `useAsyncAction`, `timeAgo`, `useNowTick`, `useRangePicker` and their
  types: import them from `@inator/ui-kit/v2`. Nothing else changes.
- `TimeAgo`: import it from `@inator/ui-kit/v2`, the same props. The
  tooltip is the browser's own `title` (after its usual delay) instead of
  naive's popover; the words, the placeholder and the muted look are the
  same.
- `Eyebrow`: import it from `@inator/ui-kit/v2`, the same props and look.
  A style that targeted `.inator-eyebrow` targets `.ik-eyebrow`.

## 2.56.1 — 2026-12-04

A patch release: a phone tab's label keeps clear of its pill.

### Fixed

- `AppTabBar` (the phone tab bar): a label no longer touches or crosses its
  slot or the current tab's pill. On a 320–412px phone thinginator's
  "Maintenance" (current, with a badge) filled its pill edge to edge, 1–3px
  from it, and at 320px every label had shrunk to 9.2px. Each label now keeps
  `--ik-app-tabs-label-pad` on both sides (10px floating, clear of the
  pill's curve; 4px docked). The slots stay equal while every label fits its
  share; a longer one widens its own slot and pill, the others sharing the
  rest, so the labels keep their 10px at 320px. Only when they cannot all fit
  (a phone's larger text) do they shrink, all by one ratio, to 9px at the
  least, then end in an ellipsis inside their padding. An icon or the centre
  "+" is a slot's least (44px for a tab). The bar fits again when its labels
  change.

## 2.56.0 — 2026-12-03

A minor release: one line of chips that scrolls rather than wraps, for
thinginator's Thing header on a phone.

### Added

- `ScrollRow`: a row of items (chips, tags, small buttons) that stays on
  one line. What does not fit scrolls sideways under a finger, a trackpad
  or a plain wheel (at its end the wheel scrolls the page), with no
  scrollbar, from an item or from a gap between items; a side that hides
  items fades out (24px, `--ik-scroll-row-fade`). The items keep their
  order and their own width; the gap is `--ik-scroll-row-gap` (6px). The
  row bleeds 4px past its box (`--ik-scroll-row-bleed`) so focus rings and
  the tap areas items draw past themselves are not cut by the scroll; the
  bleed takes no press (a crumb's tap area above reaching into the gap keeps
  it). While it hides items the row is a keyboard stop (its arrows scroll
  it), and an item the keyboard focuses is brought clear of the fade; a
  press on a cut link or button follows it where it is. It measures again
  as its box or its items change (added, removed, renamed, a face loading).
  `label` names it as a group. Items that fit draw as a plain row with no
  fade and no stop.

## 2.55.0 — 2026-12-03

A minor release: what deviceinator's Chameleon page drew for itself. A
battery glyph filled to its charge, a Replace glyph, and a page header that
keeps its actions in the corner on a phone.

### Added

- `icons.battery`: a battery whose body fills from the left with `level`
  (0 to 100), a sliver at the least above 0 and the whole body at 100 and
  past it; without a level, at 0 or with no number it is the shell alone.
  `<Icon name="battery" :level="87" />` (`Icon` has a new `level` prop,
  passed to the battery only) or `<icons.battery :level="87" />`. Drawn in
  the context's colour, so the application tones a low one (amber, rose).
  A picker offers it.
- `icons.replace`: put another one where this one is (a card on a device's
  slot): a card between two opposing arrows, one going out above and one
  coming in below. Unlike `transactions`' ⇄ (no card) and `refresh` (a
  closed loop). An action, so a picker leaves it out.
- `PageHeader` `actionsPlacement` (`'auto' | 'corner'`, default `'auto'`,
  as before). With `corner` the actions stay at the top right, on the
  first line, at every width, and never drop under the copy. The eyebrow
  (cut on one line) and the title's first line run beside them, the rest of
  the title, the description and `#meta` under them across the whole width.
  There the title breaks between words, so a word that does not fit beside
  the actions moves under them whole; a word wider than the whole line (an
  e-mail) still breaks anywhere. A control that widens (Connect to
  Disconnect) takes its room from the title on the next frame. On a phone
  this replaces deviceinator's own absolute-positioned actions, float and
  `ResizeObserver`.

### Upgrading

- Nothing to change. An application that drew its own battery or swap
  glyph in an `Icon`'s slot can use `name="battery"` / `name="replace"`;
  one that positioned its header actions itself on a phone can drop that
  CSS for `actionsPlacement="corner"`.

## 2.54.0 — 2026-12-03

A minor release: a notice slot above the account, and a sign-in page that
can start filled in.

### Added

- `AppScaffold` `#notice`: a short line of the instance's own (a public
  demo's "resets hourly", a maintenance window) in small muted type directly
  above the account: in the sidebar (slot props `collapsed` and `phone`), in
  the phone drawer, and at the top of the phone tab bar's More sheet, above
  the account card. Nothing is rendered without the slot, and a slot that
  renders nothing takes no room. The line is muted text, at least 4.5:1 (AA; measured
  7.33:1 on the sidebar chrome, 6.48:1 in the drawer and More). In More it holds at most three short lines, counted in the
  sheet's reserve (beside a long list of pages the workspaces show a row
  fewer), so Settings and Sign out stay in view. An application no longer
  has to put such a line at the top of every page.
- `SignInPage` `initialCredentials` (`SignInForm` too): the form's starting
  values, such as a public demo's shared account, so the visitor only
  presses Sign in. They are filled in when they arrive while both fields
  are empty, never over what was typed.
- `SignInPage` `errorMessage(failure)`: the application's words for a failed
  sign-in, ahead of `signInError` (a string replaces the kit's words,
  `undefined` keeps them), e.g. a demo's "being reset" for a refused shared
  password.

## 2.53.0 — 2026-12-03

A minor release: a NumberInput takes only what can become its number, and
can keep one past its bounds for its Field's error.

### Added

- `NumberInput` `clamp` (default `true`). With `clamp: false`, leaving the
  field keeps a number past `min` or `max` as typed, so the form can say
  why in its `Field`'s error instead of quietly changing the number (Add
  blank labels: 843 asked, 500 added). Steps, arrow keys and the stepper
  still stop at the bounds.
- A `NumberInput` in a `Field` is named by the caption and described by the
  field's error, with `aria-invalid` while there is one, as a `TextInput`
  already was.

### Changed

- A `NumberInput` does not take what cannot become its number while
  typing or pasting: a letter, an exponent or a plus; a decimal point when
  `precision` is 0 and a digit past `precision`; a minus when `min` is not
  below zero; more whole digits than its bounds have (between 1 and 500, a
  fourth digit). The text stays as it was. Deleting is always taken.
  Before, `324324234` could be typed into a 1-to-500 field and stood there
  until the field was left.

## 2.52.1 — 2026-12-03

A patch release: a ComboBox's placeholder ends in an ellipsis.

### Fixed

- A `ComboBox` placeholder longer than its field (a narrow `multiple` one
  with nothing chosen, such as a class editor's "Any thing") is cut with an
  ellipsis before the chevron. It was clipped mid-letter ("Any thin"),
  unlike the one value's label and the chips, which were already cut with
  an ellipsis.

## 2.52.0 — 2026-12-03

A minor release: the time of the day's notices in Settings → Notifications.

### Added

- `NotificationPreferences` shows a **Time of the day's notices** row where
  the server answers `daily` (backend-kit ≥ 2.27): a Select from 00:00 to
  23:30 in half hours (an off-grid saved time stays listed), saved at once,
  with the application's words (`labels.dailyDescription`) and the line
  "Times in <zone> · change in Preferences", linked to
  `settingsLink('preferences', 'time-zone')` (`settingsBasePath`, `zoneLink`).
  `NotificationPrefs.daily` types the answer.

### Changed

- Quiet hours show the same zone line, with the zone the server holds them
  by (`quiet_hours.time_zone`). Its "change in Preferences" link shows only
  from backend-kit ≥ 2.27 (which answers `daily`, null or not); repin both
  kits together. An application without `preferences_model` passes
  `zoneLink: null`.

## 2.51.1 — 2026-12-02

A patch release: a segment's badge in the theme's colour.

### Fixed

- A segment's `badge` is now the Filters button's count badge: a pill in the
  theme's colour (`--color-brand`) with its figure in `--color-brand-fg`,
  the same size, shape and type, after the label and on an icon's corner
  alike. The danger-red pill clashed beside the Filters count on a page such
  as a view switch next to Filters. Both draw from one rule,
  `.ik-count-badge` (`styles/count-badge.css`), so they cannot drift apart;
  the `.ik-filter-toolbar__count` and `.ik-segments__badge` classes stay on
  their elements. The app bar's and navigation's badges are unchanged.

## 2.51.0 — 2026-12-02

A minor release: a segment can carry a badge.

### Added

- `SegmentOption.badge` (`number | string`): what wants attention behind a
  segment, such as a view switch's "Upcoming 3" (what is overdue). It is the
  tab bar's badge, a pill with a white figure on the danger colour, after
  the label, there whichever segment is chosen. When the icon stands alone
  it sits on the top right corner of the icon's square, inside it, with the
  tab bar's 2px ring in the colour behind the picker. `0`, `'0'`, `''` or
  none draws nothing. Unlike `count`, a muted figure of what a filter
  holds, a badge asks to be looked at.
- `SegmentOption.badgeLabel`: what the badge means, as the radio's name (and
  an icon's title) says it: "Upcoming, 3 overdue", so a screen reader does
  not hear it as a count. Without one the name has the badge's figure
  ("Upcoming, 3").

## 2.50.0 — 2026-12-01

A minor release: an icon for a tree view.

### Added

- `icons.treeView` (Lucide's `list-tree`, rows nested under a row) beside
  `rowsView`, `cardsView` and `tableView`: the Tree option of a view switch,
  such as thinginator's Things (Rows · Cards · Tree), which borrowed the
  `places` map pin until now. It is a control, so `pickerIcons()` leaves it
  out.

## 2.49.2 — 2026-11-30

A patch release: the Settings menu's scrollbar goes when the pointer
leaves, and "/" always opens the global search.

### Fixed

- v2 `SettingsDialog`: the menu's scrollbar (Account, Preferences,
  Notifications…) hides again when the pointer leaves the menu, also after
  a click on a section. A click left the focus in the menu, and the bar
  stayed until the focus went elsewhere. A keyboard focus in the menu
  (`:focus-visible`) still keeps it shown.
- "/" always opens the shell's global search. On a page whose list has a
  search of its own (`useListKeys`'s `page.search`), the list took "/"
  first and focused that search instead, so on those pages "/" never
  reached the global search, the one the sidebar's "Search /" hint names.
  The page's search is still a click away, ↑ from the list's first item and
  Esc from an item go back to it, and ↓ from it goes into the list. The one
  app using `page.search` is thinginator (its Things page), whose comment
  and test about "/" change with its repin.

## 2.49.1 — 2026-11-30

A patch release: Settings → Account no longer repeats under the e-mail what
the avatar menu already says about a synced picture.

### Changed

- v2 `SettingsAccountPage` no longer says "Photo synced from <label>" under
  the e-mail. The avatar menu already says it: for a synced picture, Remove
  photo is shown off with "Synced from <label>. Change it there, or upload
  your own." The avatar's button keeps that text as its description for a
  screen reader (a visually hidden copy), since the menu's keyboard passes
  over the row that is off. Without `avatar` (no menu) nothing marks a
  synced picture any more, as nothing there removes it. `avatarSource` and
  `avatarSsoLabel` stay and still drive the hint.

## 2.49.0 — 2026-11-30

A minor release: two icons for a sound turned on and off.

### Added

- `icons.sound` (Lucide's `volume-2`, a speaker with its waves) and
  `icons.muted` (`volume-x`, struck through): the two states of a sound
  toggle, such as a scanner's beep (`<Icon name="sound" />`). They are
  controls, so `pickerIcons()` leaves them out.

## 2.48.0 — 2026-11-30

A minor release: signing out of single sign-on signs out at the provider too;
two new sign-in refusals are named.

### Added

- Signing out of a session that single sign-on started signs out at the
  provider too (backend kit `provider_logout_url`, OpenID Connect
  RP-Initiated Logout): `ApiClient.logout()` resolves to
  `{ providerLogoutUrl }` (new type `ApiLogoutResult`; only an absolute
  `https://`/`http://` URL, otherwise null), the auth store's `logout`
  resolves to what it answered, and `AppScaffold` (v1 and v2) leaves for
  that page with `location.assign` once the server confirmed the sign-out,
  after opening the login page as before. A password session, an unconfirmed
  sign-out, a sign-in that happened while the server was answering, or a
  backend without it stay on the login page as before. An application gets
  it by passing the kit auth store's `logout` as `signOut` (or a wrapper
  that returns its result); an app store whose `logout` drops the result
  signs out of the application only until it returns it.
- `ssoSignInErrorMessage('not_allowed')` (the login page's `?sso_error=not_allowed`,
  and a refused link): "Your <provider> account is not in a group that may use
  this app. Ask an admin." — the code inator3000/backend-kit#166 (the same
  SSO round) answers for a single sign-on outside `OIDC_ALLOWED_GROUPS`.
- `ssoSignInErrorMessage('groups_missing')`: "<provider> did not say which
  groups you are in. Ask an admin to check the single sign-on settings." — the
  backend kit refuses with it while `OIDC_ALLOWED_GROUPS` is set and the ID
  token has no groups claim.

## 2.47.1 — 2026-11-30

A patch release: a date typed straight through, such as "20271111" in a
year-first locale, moves on from the year to the month and day.

### Fixed

- v2 `DateInput` with no `max`: Chrome (desktop and Android) takes a year of
  up to six digits in a date field unless its `max` says otherwise, so
  "20271111" stayed in the year ("202711-mm-dd") and never reached the month
  and day. The field's own bound is now the last day of year 9999: after four
  digits the year moves on, and the date comes out as 2027-11-11. A `max`
  given to the `DateInput` still bounds the field, and the kit's calendar
  keeps the `min` and `max` as given.
- `MeasurementEventModal`'s date and time and `MeasurementExplorer`'s custom
  range dates take a typed four-digit year the same way.

## 2.47.0 — 2026-11-30

A minor release: Settings → Account's avatar carries its own controls and
says when single sign-on brought it.

### Added

- v2 `SettingsAccountPage` `avatarSource` (`"upload"` | `"sso"` | null) and
  `avatarSsoLabel`: `/auth/me`'s `avatar_source` and `avatar_sso_label`
  (backend-kit 2.24.0, `avatar_me_extra(..., oidc=sso)`). A synced picture
  says "Photo synced from <label>" under the e-mail, and Remove photo is
  shown off with "Synced from <label>. Change it there, or upload your
  own." An upload still replaces it.
- v2 `AccountAvatarMenu`: the account's avatar as the button of a menu,
  Upload photo and Remove photo, with a pencil on its corner (an
  `ActionMenu`: the keyboard and a phone's sheet as every kit menu).
- v2 `SettingsRow` `#leading`: a control in the icon's place, which screen
  readers see (the `#icon` tile stays hidden from them).
- v2 `ActionMenu` `describedBy`: the button's `aria-describedby`.

### Changed

- v2 `SettingsAccountPage` with `avatar`: the separate Change and Remove
  buttons at the profile row's end are gone; the avatar opens the menu
  above instead (it was not clear what they acted on). A refused file
  or a failed removal shows under the e-mail. `avatarChanged` is
  unchanged.

## 2.46.0 — 2026-11-29

A minor release: a table's load-more can sit inside the table.

### Added

- v2 `DataTable` `pager` (what `AutoLoadMore` takes, `useCursorPager`'s
  result fits): the list's load-more is a last row inside the table. The
  next page is asked for as the rows' end nears the foot of the box they
  scroll in (the table's own with `stickyHeader`), and "Loading more…", or
  the failure with "Try again", shows in that row, across the box's width
  and held at its left while the table scrolls sideways. Past the last
  page the row takes no room. A fitted table's box is always on screen,
  so an `AutoLoadMore` under its card asked for every page right after
  opening, with "Loading more…" under the card; pass the pager to the
  table instead and drop that `AutoLoadMore` (thinginator3000's Things
  table). The keys over the rows load the next page as before:
  a move that brings the end into view asks for it.
- v2 `DataTable` `loadMore` (`DataTableLoadMore`): the load-more row's
  `label`, `loadingLabel`, `retryLabel` and `aheadPx`, as `AutoLoadMore`
  takes them. The row measures again whenever the table's box changes
  size, so a table mounted hidden and shown later asks for the next page
  as its end nears, with no `check()` to call.

## 2.45.2 — 2026-11-29

A patch release: a table fitted to the page ends one card gap above the
window's foot, not with an empty band under it.

### Fixed

- v2 `DataTable` (`stickyHeader`) fitted to the page, with `PageShell`,
  `AppScaffold` and `AutoLoadMore`: the table's card ended 76px above the
  pane's foot on a desktop (the page's 48px bottom space, the pane's 12px
  padding, and the gap above a load-more row that showed nothing) and
  128px above a phone's tab bar (the page's 96px room for its floating
  button on top). While the table is fitted, the page has nothing left to
  scroll, so under the table's card there is only one card gap (16px): on
  a desktop above the pane's foot, on a phone above the tab bar. On a
  phone the page's floating button stands over the table's foot, and the
  last rows scroll out from under it inside the table. A table too tall
  to fit keeps the page's usual space below, as before.
- v2 `AutoLoadMore`: past the last page, with nothing loading and no
  error, the row is hidden and takes no room, so it no longer adds a gap
  under a list's last card.

### Upgrading

- Nothing to change.

## 2.45.1 — 2026-11-29

A patch release: a window resized across the phone breakpoint while a
dialog is open keeps the dialog and what was typed in it.

### Fixed

- `AppScaffold` (v2): the desktop, the phone and focus mode drew the page in
  a slot of their own, so a window resized across 768px (or into focus mode
  on a phone) unmounted the whole page and set it up again: an open dialog
  closed and opened empty, what was typed on the page and in the dialog was
  lost, the focus and the scroll with it. The chrome around the page (the
  sidebar, the bar, the tabs, the drawer) changes now and the page stays: a
  dialog only turns from a centred card into a bottom sheet and back,
  keeping its fields, its focus and that field in view. The phone's pull to
  refresh, now around the page on every layout, listens to the document's
  touches only where a pull can happen (a phone's pane, `pullToRefresh` on):
  a desktop, a touch laptop or a tablet, focus mode and a surface page have
  no listener that makes a touch scroll wait. It also listens where the
  page's storage is out of reach, which threw before it began.

### Upgrading

- Nothing to change: every app on the v2 `AppScaffold` gets this with its
  next repin to 2.45.1 or later (the whole fleet is on v2; dashinator3000's
  Add plugin dialog, which closed on a resize, is one of them). A page under
  the scaffold is set up once per visit, whatever the window does; one that
  remounted on a resize to pick up the phone's layout has `useMediaQuery`
  for that (thinginator3000 moved first, on 2.45.2).

## 2.45.0 — 2026-11-29

A minor release: a list whose next page is refused its cursor starts over
from its first page instead of showing an error.

### Added

- `useCursorPager`: a next page whose cursor the server refuses (400 with
  backend-kit's `invalid_cursor` or a `cursor_*` code, a cursor of another
  listing) starts the list over from its first page, once, instead of
  showing an error that "Try again" could not get past: it sent the same
  cursor again. Refused again, the error is shown and "Try again" starts
  over. `restartOnRefusedCursor: false` keeps the old behaviour.

### Upgrading

- Nothing to change. An app that resets its pager on every change of what
  the list finds keeps doing so; thinginator3000 drops its stale cursors
  with this release.

## 2.44.1 — 2026-11-29

A patch release: the mark a settings link puts on its setting shows its
ring on all four sides.

### Fixed

- v2 `SettingsDialog`: the setting a settings link opens
  (`#time-zone`, `settingsLink`) is marked for a moment with a wash and
  a 2px ring. The ring was drawn around the row, and a row lies edge to
  edge in its `SettingsGroup`'s frame, which clips what passes its
  border (for its rounded corners): the ring lost its left and right
  sides, and a first or last row its top or bottom too. It is drawn
  inside the row now.

## 2.44.0 — 2026-11-29

A minor release: a `stickyHeader` `DataTable` ends inside the window. Its
foot, and its horizontal scrollbar with it, are on screen without scrolling
the page first.

### Changed

- v2 `DataTable` with `stickyHeader`: the table's box is now as tall as the
  page has room for, not a fixed `100dvh - 96px` wherever it starts. It
  measures where it starts in the page (the kit app's pane, or the window)
  and what comes after it (the card's foot, a load-more row, the room a
  `SelectionBar` keeps, the page's bottom space, a phone's floating tab bar),
  so the page has nothing left to scroll and the rows scroll inside the
  table. It measures again when the window, the pane or anything around the
  table changes height (a filter row, a selection bar). With less than
  240px of room (a tall header on a short window), or inside a dialog or
  another box of its own that scrolls, it keeps the old screen-tall box and
  the page scrolls to it. An app's `--ik-data-table-max-height` still sets
  the box and now wins from an ancestor too.

## 2.43.1 — 2026-11-29

A patch release: the global search no longer leaves the ring on the
sidebar's Search after it opens a page.

### Fixed

- v2 `GlobalSearch` (the shell's "/" search): a pick opens its page with
  the focus on no control, as a page just loaded. It went back to whatever
  had the focus as the search opened. Once the sidebar's Search had it (a
  click on it), it kept it from page to page, and every "/" then Enter put
  it back there, ringed; opened from the page, it was not, so the ring
  came and went. Escape, Cancel and a click outside still give the focus
  back.

## 2.43.0 — 2026-11-29

A minor release: a multi-select `ComboBox` now stays on one line. Its chips
no longer wrap and stretch the row around it.

### Changed

- v2 `ComboBox` with `multiple`: the chips stay on one line, open or shut,
  by default. The ones that fit are drawn, then a "+N" chip for the rest.
  Its tooltip and screen-reader words name them (`moreText`, default
  "{count} more: {names}"). A field with seven values is as tall as one with
  none. A hidden value is removed by unticking it in the list, or with
  Backspace when it is the last. **To keep the old wrapping chips** (a
  field where every value must show), pass `wrapChips`.
- 2.41.0's opt-in `collapseChips` is deprecated: one line is the default,
  so it changes nothing. Drop it when convenient.

### Fixed

- One-line chips no longer size the control. 2.41.0's drawn chips added up
  to the control's own width, so a field sized to its content (a flex row's
  `auto` basis) took them all, was measured, lost the chips past "+N" and
  narrowed again: two layouts per change and the browser's "ResizeObserver
  loop" error. The control's width is now where it stands (a `Field`, a
  grid cell, a `SettingsRow`); where it is sized to content, give it a
  width.
- The input keeps a caret's room until it has focus, then 60px to type in.
  2.41.0 kept 60px empty beside the chips at all times. The height does not
  change on focus.
- On a line too narrow for a few letters of the first chip beside "+N",
  "+N" stands alone, naming every value. 2.41.0 drew a chip of only its ×.

## 2.42.0 — 2026-11-29

A minor release: an API token's workspace, picked when it is created and
named in the list (backend-kit 2.22.0).

### Added

- v2 `SettingsTokensPage`: `workspaces` (the account's workspaces, `{ id,
  name }[]`, the new `TokenWorkspaceOption`) and `activeWorkspace`. With
  them the create dialog asks which workspace the token acts in, and the
  list has a Workspace column naming each token's from its `workspace_id`
  ("a workspace you left" for one not among them; on a phone the row's
  second line), its details say "acts in …", and the search finds a token
  by its workspace's name. The column is drawn only when some token carries
  a `workspace_id`, and an application's own `#column` keeps its place
  over it. Without `workspaces` nothing changes. Pass them only with
  backend-kit ≥ 2.22.0 and `create_auth_bundle(token_every_workspace=True)`:
  an older server drops `workspaceId` (the token acts in the current
  workspace), and a list scoped to the current workspace loses a token
  minted for another one on the next load and cannot revoke it.
- v2 `CreateTokenModal`: `workspaces` and `activeWorkspace`. With more than
  one workspace a Workspace select, `activeWorkspace` preselected (the
  first when it is not among them); with any, the payload carries
  `workspaceId` (`TokenCreatePayload.workspaceId`), which backend-kit 2.22.0
  mints the token for under the application's own role rule. Without them
  no select and no `workspaceId`: the server's current workspace, as
  before.

## 2.41.1 — 2026-11-28

A patch release: the Move icon is now a forward arrow.

### Changed

- v2 `icons.move` draws Lucide's `forward`, an arrow curving on to the
  right, as a mail's Forward: "send it to another place". It drew
  `folder-input`, a folder with an arrow going in. Only the drawing changes;
  the name and its box are as before, and `icons.forward` (a row's chevron)
  is unchanged.

## 2.41.0 — 2026-11-28

A minor release: a multi-select `ComboBox` can keep its chips to one line.

### Added

- v2 `ComboBox`: `collapseChips` (off by default) with `multiple`. The chips
  stay on one line whether the list is open or shut: the ones that fit, then
  a "+N" chip for the rest, whose tooltip and screen-reader words name them
  (`moreText`, default "{count} more: {names}"). At least one chip is drawn,
  its label cut with "…" when the line is narrow, and the input keeps its
  least width. The count follows the control's width (a narrower pane, a
  window resized) and the values as they change, so a field with seven
  values is as tall as one with none and the row around it does not grow.
  A value behind "+N" is removed by unticking it in the list, or with
  Backspace when it is the last. Without the prop the chips wrap as before.

## 2.40.1 — 2026-11-28

A patch release: the v2 Settings dialog's menu shows its scrollbar only
while the pointer or focus is in it.

### Fixed

- v2 `SettingsDialog`: with a mouse, the left menu's scrollbar is hidden
  until the pointer is over the menu or focus is in it (a keyboard user
  tabbing through it sees it too); it was always drawn when the menu was
  taller than a laptop's screen. Only its colour changes, so the rows do not
  move when it appears. The settings pane's own scrollbar and a touch
  screen's overlay scrollbar are unchanged.

## 2.40.0 — 2026-11-28

A minor release: the server knows the viewer's time zone on every request,
so its "today" is the viewer's in every application, not only in
familyinator3000, which sent one itself.

### Added

- The API client (`createApiClient`, so `createInatorApiContext`'s
  `transport` and everything built on it: `createApiSearchSource`,
  `createKitRoutes`, refresh and revoke) sends `X-Timezone: <zone>` on
  every request to the application's API (an absolute URL on another
  origin gets none): the zone chosen in Settings →
  Preferences, else the browser's (`requestTimeZone()`, exported from
  `@inator/ui-kit/v2` with `TIME_ZONE_HEADER`), IANA names only, read per
  request. backend-kit 2.19.0's (backend-kit #150) `request_time_zone` / `request_today` read
  it. An `X-Timezone` in the app's `defaultHeaders` or a request's
  `headers` wins; `timeZoneHeader: false` sends none.

### Migrating

- Nothing is required. An application that sent its own `X-Timezone`
  through `defaultHeaders` (familyinator3000) drops it: the kit's value is
  the same (the chosen zone, else the browser's). A cross-origin API must
  allow the header in CORS.

## 2.39.1 — 2026-11-28

A patch release: the v2 `AppScaffold` sidebar's home block (the wordmark) is
64px in every application, whatever text styles the application sets.

### Fixed

- v2 `AppScaffold`: the desktop sidebar's home block (the wordmark) is 64px
  in every application, and Search and the nav under it start on whole
  pixels. Its height was the wordmark's line box on the text the app's own
  styles left around the shell, so it followed their font size and line
  height and the screen's scale: 63.4px in thinginator and dashinator at
  125%, putting their Search box and its label a device pixel or two off the
  other apps'. The block (and the phone drawer's) is now a fixed 64px with
  the mark 20px from its top; collapsed it is the favicon's, 72px at 32px.
  An application that already got 64px sees no change.

## 2.39.0 — 2026-11-28

A minor release: workspace management in the browser, over backend-kit
2.16.0's `workspace_management` routes, so an application wires it instead
of copying thinginator's components. Additive: nothing changes for an
application that does not use it.

### Added

- `createKitRoutes(api).workspaces` (`KitWorkspaceRoutes`): create, detail,
  rename, remove (with the typed name), setRole, removeMember (leave with
  one's own id), createInvite, revokeInvite, invite (preview) and
  acceptInvite, each without the active workspace's context; types
  `KitWorkspaceSummary`, `KitWorkspaceDetail`, `KitWorkspaceMember`,
  `KitWorkspaceInvite`, `KitWorkspaceInvitePreview`, `KitWorkspaceInviteInput`,
  `KitWorkspaceRole`, `KitWorkspaceInviteRole` (`@inator/ui-kit/api`).
- v2: `NewWorkspaceDialog`, `DeleteWorkspaceDialog` (the name typed exactly),
  `WorkspaceInviteDialog` (a link shown once), `SettingsMemberInvitesPage`
  (an owner's pending links), `JoinWorkspaceRoute` (`JoinWorkspaceDialog`
  driven by an invite link), `switchWorkspace` (route first, then the
  active workspace), `workspaceInviteLink`, `workspaceMemberRoutes` /
  `workspaceSettingsMember` (`SettingsMembersPage` over the kit's routes),
  `newWorkspaceDialogOpen`, `WORKSPACE_ROLE_LABELS`, `WORKSPACE_ROLE_HINTS`,
  `WORKSPACE_INVITE_ROLES`, `WORKSPACE_INVITE_DAYS`. `docs/workspace-management.md`.

## 2.38.0 — 2026-11-28

A minor release: a page inside a nav group can be a phone tab, and the root
FloatingActionButton stands over the phone tab bar instead of on it.

### Added

- v2 phone tab bar (`AppScaffold` `phoneTabs`, `phoneTabs()`): a page inside a
  `menuGroup` marked `menuItem(…, { phoneTab: true })` takes a tab slot, in the
  nav's order. Its group keeps its other pages in More's sheet and leaves More
  when every page of it is a tab; the desktop sidebar draws the group whole.
  Unmarked pages of a group still never take a slot, so a nav that marks none
  splits as before. An application whose sections are all groups (netruninator)
  can now have tabs other than its one top-level route.

### Fixed

- The root (v1) `FloatingActionButton` on a page under the v2 `AppScaffold`
  with `phoneTabs` stood on the tab bar, covering its last tab (More). It now
  stands over the bar as the v2 `PageAction` does (`--ik-app-tabs-height`;
  over the floating pill's right end, as round as the pill), and hides like
  it while the bar has a centre action. Without a tab bar nothing moves.

## 2.37.0 — 2026-11-28

A minor release: the API tokens page says a refused Delete, and a bulk
action says which token was refused and counts only what went.

### Added

- `CredentialManagerOperation` gains `remove` (a page deleting a dead
  credential through its own route; default wording "Credential deletion
  failed") and the manager `describeError(error, operation)`, the
  manager's own wording (the app's `errorMessage`, else the default). An
  application's `errorMessage` that branches on the operation can give
  `remove` its own text ("Token deletion failed"); one that does not words
  it as its last branch.

### Fixed

- `SettingsTokensPage`: a refused Delete of a dead token (`remove` rejects)
  is said in a toast worded by the manager like a revoke (`describeError`
  with `remove`), nothing says "Token deleted", the row stays, and nothing
  is left as an uncaught rejection. Select → Revoke/Delete/Remove N: each
  refusal is its own toast named by the token ("old script: …"), the
  success line counts only what went ("1 of 2 tokens removed"), none when
  nothing did, and the refused rows stay picked for another try. An
  application that caught the error in its own `remove` to toast it can
  drop that (and must stop rethrowing it).

## 2.36.0 — 2026-11-27

A minor release: the bell's list shows a notification the application took
back (backend-kit 2.13.0 `Notifier.withdraw`, an alarm that cleared).

### Added

- `InboxNotification.withdrawn_at` (optional; null or absent while the
  notification stands). `NotificationList` (and so `NotificationBell`) ends a
  withdrawn row's body line with `labels.withdrawn` (default "Resolved") in
  a span of its own after the body, so a long body is cut and the state
  never is; a screen reader reads it with the row, and the tile fades
  (`ik-notification-list__row--withdrawn`). Nothing changes for a backend
  before 2.13.0: its rows have no `withdrawn_at`.

## 2.35.0 — 2026-11-27

A minor release: the global search opens uncluttered and asks the server
less while you type. One default changes (below); no API is removed.

### Changed

- `navSearchSource` `empty` defaults to `'scope'` (was `'all'`): on the
  empty field the All scope no longer lists every page of the menu, so the
  dialog opens on the recents. The Pages scope still lists them all and a
  typed name still finds one. An application that wants the old list passes
  `navSearchSource(nav, { empty: 'all' })`; everyone else takes the new
  default on their next repin.
- `GlobalSearch` `debounceMs` defaults to 250 (was 120): a typist's
  keystrokes send one request after the pause rather than one every 120 ms.
  Together with backend-kit 2.12.0, whose `GET /search` cancels a search
  nobody waits for any more, a typed name is found as fast as a pasted one.

### Added

- `createApiSearchSource` sends its search box's id as `client` (one per
  source, the same on every request). backend-kit's `GET /search` cancels the
  box's older search still running when a newer one comes (2.12.0 and later), and
  leaves other tabs' searches alone. An older backend ignores it. An app's `request`
  passes `query` through as it is.

### Fixed

- The scope chips under the search field are whole again when the results
  overflow the panel. The panel's column shrank every row in it, the chips
  row too, and that row (a scroller) cut its chips at its border. The rows
  around the results now keep their height and only the results shrink.

## 2.34.0 — 2026-11-27

A minor release: thinginator's Classes gets a menu glyph of its own.

### Added

- `navIcons.classes` (and `icons.classes`): Lucide's `shapes`, the kinds of
  things (thinginator's Classes), drawn unlike every other menu entry and
  unlike `categories`' tags. `menuItem('Classes', '/classes')` finds it by
  its key or its label; no other menu entry changes. `IconPicker` (with no
  `names`) also offers it, as "Classes", like every other entry of `icons`.

## 2.33.1 — 2026-11-27

A patch release: a v2 `Select` narrower than its chosen value cuts it with
"…" before the chevron.

### Fixed

- `Select` (v2): a long chosen value (or placeholder) shows on one line,
  cut with "…" before the chevron, where the kit draws the list
  (`appearance: base-select`) and where the browser keeps its own. It ran
  under the chevron, and with base-select wrapped onto several lines and
  spilled out of the box. The open list still shows every option whole. The
  closed control now draws its value in a `.ik-select__value` line over the
  select, whose own text is clear; a page that styled the select's text
  (`.ik-select__input` colour or `white-space`) styles `.ik-select__value`
  instead.

## 2.33.0 — 2026-11-27

A minor release: "Notifications on this device" stops offering its own test,
which the device list under it already sends.

### Deprecated

- `PushNotificationsRow`'s `test` and its labels `test`, `testSent` and
  `testNotDelivered`: `PushDeviceList` has Send test in every row, this
  device's included, so a page that shows both offered the same test twice.
  Drop `test` from the row. It still works and is removed in 3.0; a page
  with the row and no device list can call `push.sendTest()` itself.

## 2.32.2 — 2026-11-27

A patch release: every `SettingsGroup` with `#actions` keeps them whole on a
narrow screen, as the Sessions page has since 2.32.1.

### Fixed

- `SettingsGroup`: when the title, its count and `#actions` do not fit on one
  line, the actions go under the title, still at the head's end, instead of
  squeezing the title to an ellipsis it did not need or drawing a group's
  second button over it. A short title and its actions still share the line,
  on a computer always. The count stays beside the title, also when a long
  title is cut. Sessions' own copy of the rule is gone; the head now has a
  `.ik-settings-group__heading` around the title and the count.

## 2.32.1 — 2026-11-27

A patch release: the rows of Settings → Security → Sessions have one shape.

### Fixed

- `SettingsSessionsPage`: a row no longer lays out by the length of its text
  (on a phone, "This device" wrapped alone under the name in one row and sat
  beside it in the next; the address, last activity and sign-in day were one
  line in one row, two in another; a long browser name ran under Sign out).
  Every row now has the same four lines at every width: the device's name
  (one line, cut with an ellipsis, whole in its tooltip); its chips, "This
  device" first and then the sign-in method (left out when it has neither);
  "address · last active" (one line); "Signed in <date>" (its own line).
  Sign out keeps its column at the row's end, centred. "Sign out all other
  sessions" goes under the group's title when it does not fit beside it,
  still at the head's end, never cut.

## 2.32.0 — 2026-11-27

A minor release: each session in Settings → Security → Sessions says how it
signed in, over backend-kit 2.11.0. Additive: a server without it shows the
rows as before.

### Added

- `SettingsSessionsPage`: a chip by each session's device says how it signed
  in: "Password", or for single sign-on the provider's name as the server
  gives it ("Authentik"; "SSO" when it gives none), with a title that spells
  it out ("Signed in with single sign-on (Authentik)"). It reads
  `auth_method` / `auth_provider` from backend-kit 2.11.0's `/auth/sessions`
  (`BrowserSessionSignInMixin`); a session without them (an older server, a
  session from before the migration, a method the page does not know) has no
  chip rather than "Unknown". `KitBrowserSession` gains both fields,
  optional.

## 2.31.0 — 2026-11-27

A minor release: Preferences moves into the Settings dialog, links in hints
read as the hint, and Settings hints that only repeated their label are gone.

### Added

- Settings → Preferences is a section of the Settings dialog: `settingsSections.preferences`
  (`/settings/preferences`, the Account group after Account, the sliders icon) and
  `SettingsPreferencesPage` to draw it (Date and time with the application's `#preferences` rows,
  then its own groups). The date and time rows are settings a link and the dialog's search reach
  (`PREFERENCES_ANCHORS`: `date-format`, `time-format`, `week-start`, `time-zone`), so
  `settingsLink('preferences', 'time-zone')` opens the zone, focused. An application moves to it
  by listing the section, drawing the page and passing `:preferences="false"` to
  `SettingsAccountPage`; `PreferencesPage` stays for one that has not.
- `.ik-quiet-link`: a link in a line of hint text that reads as the line: its colour, a faint
  underline at rest (still seen as a link where nothing can point at it, WCAG 1.4.1), a full one
  when it is pointed at or focused. A link in a `SettingsRow`'s description has it without the
  class.

### Changed

- Settings hints say what the label does not. General: Name has no line (it said where the name
  shows); Picture says what it takes ("JPEG, PNG, WebP or AVIF up to 10 MB, cropped to a
  square."). Notifications: Quiet hours has the same line off and on ("Push waits until they end;
  the in-app list is never held."), so the row no longer changes height as it is switched; the
  device row's line says each browser and phone is turned on separately, on and off alike.

## 2.30.2 — 2026-11-27

A patch release: YAML written by data-format quotes only what a YAML 1.2
reader would read differently.

### Fixed

- data-format: `stringifyData` no longer quotes what only YAML 1.1 reads as
  a boolean or a base-60 number. A label template's `y: 0.4` was written
  `'y': 0.4` beside a plain `x: 1`; `y`, `n`, `yes`, `no`, `on`, `off` (any
  case) and `1:20` are now plain, as keys and as values. They are words to
  `parseData` and to YAML 1.2, so the text reads back as the same data.
  What a YAML 1.2 reader would read otherwise (`'True'`, `'~'`, `'1.10'`,
  dates) is still quoted. The text written is YAML 1.2: a downloaded file
  (an app's dashboard or classes export) read by a YAML 1.1 reader such as
  PyYAML now has `on`, `off`, `yes` and `no` read as booleans there, and
  `1:20`-style words (`10:30`) as base-60 numbers. Reading it back with
  `parseData`, as the apps do, is unchanged.

## 2.30.1 — 2026-11-27

A patch release: focus after a confirmation over a dialog that was still
opening. Tests of motion and focus no longer depend on a runner's speed.

### Fixed

- ModalCard: a confirmation opened over a dialog before that dialog was in
  (a slow machine, or a quick press) gave focus back to the dialog's *last*
  field when it closed. naive's focus trap parks focus on its own sentinel
  while the body has no control yet; the confirmation remembered that
  sentinel and naive restores it twice, the second time from the dialog's
  first field, which its trap reads as Shift+Tab. The card itself now takes
  focus as it starts to open, so the card is what is remembered and it
  passes focus on to its first control. That control is still focused once
  the card is in, as before: a tip opened on its focus while the card grew
  would stand over it.

### Tests

- `modal-focus`, `floating-panel`: wait until no dialog enters, leaves or
  moves instead of fixed sleeps. `sidebar-collapse-motion`: read the fold
  from its transition (declared timing, held half-way, end) instead of the
  frames a loaded runner draws. `date-calendar-motion`: record a grid as
  Vue gives it its `-to` class, not on `transitionrun`, which a late frame
  delivers after Vue's own leave timer has removed the old grid.

## 2.30.0 — 2026-11-26

A minor release: Settings → Security → Sessions, where the account is
signed in, over backend-kit 2.10.0's `/auth/sessions`. Additive: the
Security group shows only in an application that lists the page.

### Added

- Settings → Security → Sessions: `SettingsSessionsPage` lists where the
  account is signed in, over backend-kit 2.10.0+'s `/auth/sessions`
  (`createKitRoutes().sessions`: `list`, `revoke`, `revokeOthers`;
  `KitBrowserSession`, `KitSessionRoutes`). This device comes first with a
  "This device" badge, then by last activity; each row is the browser and
  system ("Firefox on Linux", "Unknown device" for a session the server could
  not describe), the address, "Active now" / "Active 5 h ago" and the
  sign-in day. Sign out per row ends that session at once; on this device's
  row it asks first and emits `signedOut`. "Sign out all other sessions"
  asks first, naming how many. A list that could not load says so with Try
  again; a refused sign-out is a toast and the row stays.
- `settingsSections.sessions` in the kit's new `security` nav group (headed
  "Security", after Account; not drawn without a section in it) and
  `navIcons.sessions` (a monitor and a phone).

## 2.29.0 — 2026-11-26

A minor release for thinginator's Settings batch: Preferences as a page of
its own, a question before an avatar goes, a reveal without the quick start
for an application that wants none, and one look for the phone bar's icon
buttons. **Visible** in every application: the phone bar's search, ☰ and
avatar fill under the pointer as the bell did, and the bell is the bar's
colour instead of a muted grey; Remove on an avatar asks first.

### Added

- `PreferencesPage`: Preferences as a page (an application's sidebar entry
  `menuItem('Preferences', '/preferences', navIcons.preferences)`), the
  kit's Date and time group (`DateTimePreferencesGroup`) with the
  application's own rows after the kit's (`#preferences`, as on
  `SettingsAccountPage` since 2.28.0), then the application's own groups
  (the default slot). An application that shows it passes
  `:preferences="false"` to `SettingsAccountPage` and moves its
  `#preferences` rows to the page, so they are in one place.
- `SettingsTokensPage` / `TokenRevealModal`: `quickStart` (default true);
  `false` leaves the quick start (the curl whoami line) out of a new token's
  reveal. `#docs` is the application's own line under the token (a link to
  its API documentation).

### Changed

- `navIcons.preferences` draws sliders (`sliders-vertical`) instead of
  Settings' gear: the two entries sit in one sidebar. It is no longer a
  synonym of `settings`.
- `AvatarField` (Settings → Account, Settings → General's workspace
  picture): Remove asks first, "Remove your avatar?" (or "Remove the
  workspace's avatar?"), danger-toned, through `useConfirmAction`; Cancel
  keeps the picture and sends nothing. No undo afterwards.
- The phone bar's icon buttons (☰, search, the account's avatar and the
  `#actions` bell) are one rule (`styles/bar-button.css`): 36px, a 22px
  glyph in the bar's colour, the same fill under the pointer or while open,
  the same focus ring. Before, the search had no hover fill and the bell
  was muted with a ring of another offset.

## 2.28.0 — 2026-11-26

A minor release: Settings → Account's Preferences group takes an
application's own preference rows, after the kit's date and time rows.
Additive; nothing changes for a page that does not use it.

### Added

- `SettingsAccountPage` `#preferences` slot (and `DateTimePreferencesGroup`'s
  default slot): an application's own preference rows (SettingsRows, e.g.
  thinginator's Scanner sound) sit in the Preferences group after the kit's
  date and time rows (and under a refused date or time save's error, which
  stays with the kit's rows), instead of a second group of the same name. With
  `:preferences="false"` they are that group's only rows. Additive: a page
  without the slot is unchanged.

## 2.27.2 — 2026-11-26

A patch release: the account menu at the sidebar's foot fades out laid out
as it was open, instead of laying the user's name out beside the menu's
entries for its last 150ms. Known, separate: its first open still comes in
from 4px above (later opens from 4px below, as it leaves).

### Fixed

- `AppAccount`: the menu's `flex-direction: column` no longer waits for
  `:popover-open`. The panel's fade out (`.ik-popup`, `display` with
  `allow-discrete`) keeps it a flex box to the end, so the closing menu was a
  row: the user's name slid down and aside and the panel widened (seen in
  thinginator since 1.91.0's scrolling workspace list). Only `display: flex`
  still waits for the open state.

## 2.27.1 — 2026-11-26

A patch release: a day without its year in the Dotted format no longer ends
in a dot. **Visible** wherever an application shows this year's day without
its year in Dotted (a thing card's date chip, "expires 20.11" in Settings →
Invites, "Expired 20.11" in Settings → API tokens) and on a
`MeasurementExplorer` chart's axis: "20.11" instead of "20.11.".

### Fixed

- `formatShortDay` (Dotted): this year's day is `DD.MM` ("03.10"), the
  common form in Ukrainian and most other Dotted locales, not the German
  `DD.MM.` ("03.10."). A day of another year is still the full date
  ("03.10.2025"); Named, ISO and Auto are unchanged.
- `MeasurementExplorer` (Dotted): the axis writes a day without its year the
  same way, "24.10" and "24.10 05:59" (were "24.10." and "24.10. 05:59").
  A day with its year stays "01.01.25", a month "10.2026".

## 2.27.0 — 2026-11-26

A minor release: a long Filters panel can be two columns on a desktop
(`FilterColumn`). A panel without them, or with one alone, is unchanged.

### Added
- `FilterColumn` (v2): a column of `FilterField`s in a `FilterToolbar`'s panel. Fields in exactly two of them make the desktop popover 640px wide (no more than the window less 16px), the columns side by side, top-aligned, 12px between fields; the keyboard goes down the first column, then the second; a window too short scrolls the panel inside. The phone's sheet stays one column. A panel without them, or with one alone, is unchanged (320px).

## 2.26.1 — 2026-11-26

A patch release: in a `stickyHeader` DataTable, a row the list's keys move
to (↑, Page Up) comes whole into view below the held header, and a control
a Tab reaches in a row shows below it with its focus ring, instead of under
it (WCAG 2.2 SC 2.4.11 Focus Not Obscured).

### Fixed

- `DataTable` (`stickyHeader`): the rows' contents get a `scroll-margin-top`
  of the header's measured height (`--ik-data-table-head-height` on the
  frame) plus the focus ring's 4px. A Tab brings the control itself into
  view (the browser's focus scroll), not its whole row. A margin on the
  rows, not `scroll-padding` on the box, so a header cell taking the focus
  does not scroll the rows.
- `Checkbox`: the hidden input covers the checkbox — the box, and its label
  when it has one (`inset: 0`; it stays unseen and takes no clicks) — so the
  browser's focus scroll on a Tab brings the box and its ring into view, not
  one pixel of it: in a `stickyHeader` DataTable the selection checkbox too
  stops below the header.
- `useListKeys`: a move to an item inside a table row brings the whole row
  into view (`block: 'nearest'`), not only the item, so the row's padding is
  not left under a held header or past the bottom edge.

## 2.26.0 — 2026-11-26

A minor release: Settings → API tokens says in its table how far off each
token's expiry is, and a time no longer names the reader's own zone.
**Visible** wherever an application shows `SettingsTokensPage`: a new
Expires column (a chip by the name on a phone), the Access column a little
narrower, and no zone name after the times in a token's details.

### Added
- `SettingsTokensPage`: an Expires column between Last used and the application's column: how far off the expiry is and nothing else ("in 5 days", "tomorrow", "expired", "never"; "—" for a revoked token), the full moment in its tooltip and in the row's details. A warning tone with 7 days or less left, danger once expired. A warning counts the calendar days the text does. Sortable, the soonest first, those that never expire and revoked ones last. On a phone the same text is a compact `ToneChip` beside the name.

### Changed
- `formatDateTime`, `formatTime`: `timeZoneName: true` names the zone only when the time is shown in another zone than the reader's (the chosen one, else the browser's). A token's details read "expires 2026-12-24 16:30 (in 29 days)"; a date-only measurement's technical time names its zone only when that is not the reader's.
- `SettingsTokensPage`: the application's column is 30% wide in both modes (was 36%, 34% while selecting); while selecting, the checkboxes take the ID column's place (the ID stays in the row's details), so the list still fits a 566px pane without scrolling sideways.

## 2.24.0 — 2026-11-26

A minor release: `Button` `variant="ghost"`, a quiet button without its
frame (the quiet look before 2.17.0), for a text-like trigger in a heading
or a bar. **Visible** wherever an application shows a `SelectionBar`: its
Select all ("Select all 214") is frameless at rest again.

### Added

- `Button` `variant="ghost"` (and `ActionMenu` `variant="ghost"` for its
  trigger): no frame and no fill at rest; under the pointer, pressed and
  while its menu is open the fills of a quiet button (red in
  `tone="danger"`), the focus ring and the faded disabled state of any
  button. Its border stays, transparent, so it is exactly a quiet button's
  size: one swapped for the other moves nothing. The rule: quiet (framed)
  for an action in a row or a card (Unlink, Remove, Rename), ghost
  (frameless) for an inline trigger in a heading or a toolbar (a saved
  search's "Custom search ▾" over a list, Select all in a selection bar).
  The element carries `ik-button--ghost`.

### Changed

- `SelectionBar`: Select all / Clear is a ghost button, frameless at rest
  (quiet's frame since 2.17.0); ✕ stays as it was.
- `SettingsDialog`: the Workspace switcher is a ghost `ActionMenu` instead
  of a quiet one with a local rule that took its frame away; it looks the
  same.

## 2.23.0 — 2026-11-26

A minor release: a list's keys work from anywhere on its page, as one
composable for every list (`useListKeys`), with a tree's keys, Page Up and
Down, and the selection's Space and Shift+arrows (`useSelectionMode`'s
`listKeys`). The page keys are opt-in (`page`); for every list a move now
scrolls only as far as the item needs, and its items' `aria-keyshortcuts`
name Page Up and Page Down.

### Added
- `useListKeys` keys work from anywhere on a list's page (`page`): an arrow pressed outside a field, with no menu or dialog open, comes to the list. The first only puts the focus on an item, the one worked on last if it is in view (`remember`: Back from an item's page comes back to it), else the first item in view, and nothing scrolls; the next moves. The page's `search`: ↓ in it goes into the list, ↑ from the first item and Esc from an item come back, "/" goes to it from anywhere (ahead of the shell's global search, which keeps Ctrl K / ⌘ K there; by the shell's own rule, the slash key by its place included). `CardRows` takes it as `page-keys` (off by default).
- `useListKeys`: `layout: 'tree'` (→ opens a closed item and goes into an open one, ← closes it or goes up to its parent; `expand`), Page Up and Page Down (a screen at a time, the same column), Shift with a move picks the run (`extend`), Space picks out of selection mode too (`pickable`). `useSelectionMode` returns `listKeys(find)`, the selection's part of those options: Space picks or lets go (entering selection), Shift with a move picks the run from where it began, and moving back gives back what the run picked.

### Changed
- `useListKeys`: a move scrolls only as far as the item needs to be in view (`block: 'nearest'`), never to the middle; in selection mode Enter is the item's own (it picks) rather than `open`; the items' `aria-keyshortcuts` name Page Up and Page Down.

## 2.22.0 — 2026-11-26

A minor release: a wide `DataTable` says when it is scrolled, keeps its
header in sight and holds pinned columns, and `ColumnPicker` pins them.
**Visible** wherever an application shows a `DataTable`: the line beside
the first column is gone until the table is scrolled sideways.

### Added

- `DataTable` `pinned`: that many leading columns stay at the left edge as
  the table scrolls sideways, each after the first capped at
  `min(11rem, 26vw)`. `pinShare` (0.62): on a narrow box a held column that
  would take the held ones past that share of its width scrolls with the
  rest, so on a 390px phone the first alone may stay.
- `DataTable` `stickyHeader`: the table is its own scroll box on both axes,
  at most `--ik-data-table-max-height` tall (`100dvh - 96px`, `- 150px` on a
  phone), and its header stays at its top, with a shadow under it once
  rows pass beneath. At either end the page scrolls on.
- `ColumnPicker` `pinned` (`v-model:pinned`), `maxPinned` (2), `pinLabel`,
  `pinLimitLabel`: a pin toggle on each shown column (44px square on a
  touch screen); the pinned are listed first, a pin moves its column last
  among them and an unpin first among the rest. A `held` option (a list's
  Name) is listed before them all, with no toggle, move or remove. Each
  part moves and drags inside itself. `pinnedOrder(keys, pinned, held)`.
- `icons.pin`, `icons.unpin`.

### Changed

- `DataTable`: the edge after the held columns (a line and a shadow) shows
  only while the table is scrolled sideways; a fade on the right edge says
  more columns are there until the end is reached. The root's attributes
  land on the scrolling region, now inside a `.ik-data-table-frame`.

## 2.21.1 — 2026-11-26

A patch release: Settings → Account → Preferences keeps its height when a
row is switched between Auto and a chosen value.

### Fixed

- `DateTimePreferencesGroup`: switching Time, First day of the week or Time
  zone between Auto and a chosen value no longer changes the card's height.
  A chosen value still shows no hint, but its row keeps the Auto hint's
  line(s), hidden (`visibility: hidden`, so a screen reader skips it too),
  so the rows under it stay where they were — on a phone too, where the
  hint wraps to two lines.

## 2.21.0 — 2026-11-26

A minor release: `FileList`, a form's files as one kind of row with a
picture of each photo and a handle to reorder them; `FileDropzone` lists
its picked files with it. **Visible** wherever an application lists picked
files under a `FileDropzone`: a picked photo shows its picture and rows are
64px tall.

### Added

- `FileList`: a form's files as one kind of row, whether picked a moment ago
  or saved long since (thinginator's Thing form Photos): a 48px square
  picture of a photo (a picked one's own bytes, a saved one's thumbnail
  through `images`), cropped to fill; the document glyph for anything else
  and for a picture the browser cannot draw (HEIC, TIFF, a broken thumbnail);
  the name over its type and size, or the application's `meta` (an upload
  going, one that failed in the danger ink, a file taken off faded); the
  application's actions at the end (`#actions`). With `reorderable` a ⠿
  handle on each row: a mouse drags the row by it, a finger at once (a
  44px target on a touch screen), Alt+↑ / Alt+↓ in a row or ↑ / ↓ on the
  handle move it one place with the focus; `move(from, to)`.
- `FileDropzone`: `listed` (default on; off, the target alone, the
  application listing the files), `compact` (the target one 48px row, the
  hint beside the title, a phone's camera tile beside it) and
  `reorderable` (with `multiple`: the picked files get handles).

### Changed

- `FileDropzone` lists its picked files with `FileList` rows: a picked photo
  shows its own picture in the row's 48px square instead of the document
  glyph, so rows are 64px tall. **Visible** wherever an application lists
  picked files under a dropzone.

## 2.20.1 — 2026-11-26

A patch release: in Settings → Notifications' events table the row under
the pointer, or the keyboard, is lit across its boxes.

### Fixed

- `NotificationPreferences`: a row of the events table is lit under the
  pointer as a list row is (the kit's row hover fill, rounded, across the
  whole row with its App · Push · ntfy cells), so the eye can follow an
  event to its boxes; the head row with the All boxes too. The row whose
  box holds the keyboard's focus is lit as well. A touch screen lights no
  row under a finger; a mouse click does not leave its row lit. **Visible**
  wherever an application shows `NotificationPreferences`.

## 2.20.0 — 2026-11-26

A minor release: the icon registry draws what a kitchen and a coffee
machine show, so an application like cookinator draws every icon from the
kit and imports no icon package of its own. Nothing an application already
draws changes.

### Added

- `navIcons` (and so `icons`): `recipes` (an open book), `coffee` (a cup),
  `history` (a clock turning back). Each draws unlike every other menu entry.
- `icons`, actions: `start`, `stop`, `skip` (what runs: a drink, a cook's
  steps), `undo`, `refresh` (again, or busy again), `onOff` (switch a
  machine on or off; `power` stays a thing's supply, a plug), `link`.
- `icons`, records: `timer` (a step's or a plan's alarm), `journal` (an entry
  written afterwards, a cook logged), `variation` (a version branched off a
  record), `shopping` (a basket: a list to buy from).
- `icons`, kinds: `cook` (a flame), `phone`; a coffee machine and what its
  alarms ask for: `beans`, `water`, `milk`, `waterFilter` (the funnel
  `filter` draws), `empty` (an open box: the grounds, the drip tray; not a
  bin, so it does not read as Delete).
- `icons`, states: `offline` (a cloud struck through), `todo` (the ring of a
  row not done yet; `success` once it is).
- An `IconPicker` offers the new subjects and leaves out the new controls
  (`start`, `stop`, `skip`, `undo`, `refresh`, `onOff`, `link`, `todo`), as it does
  `close` or `drag`.

### Upgrading

- Nothing to change. An application importing `@vicons/ionicons5` for one
  of these swaps `<Icon><PlayOutline /></Icon>` for `<Icon name="start" />`
  (or `icons.start` where a component is passed) and drops the package; the
  kit's lint config (`@inator/ui-kit/lint`) flags any icon package import.

## 2.19.0 — 2026-11-26

A minor release: Settings → Notifications' events become a table with a head
row and an All box per channel. **Visible** wherever an application shows
`NotificationPreferences`.

### Changed

- `NotificationPreferences`: the channel names move out of every row into a
  head row, **App · Push · ntfy**, each with an ⓘ saying where it goes (App:
  the bell in this app; Push: the browsers and phones under Devices; ntfy:
  the user's own topic). The rows' boxes are bare, one column per channel,
  each named "<event> via <channel>" ("Maintenance due via Push") for a
  screen reader. A box is hit anywhere in its column's cell (44px tall on a
  touch screen), not only on its 16px square. On a 360px phone the three
  columns fit beside the names with nothing scrolling sideways.

### Added

- An **All** box under each column head ("All events via Push"): on when
  every event has the channel, off when none does, mixed (a dash) when some
  do. Pressing it turns the whole column on (from mixed or off) or off (from
  on) in one save of every event. ntfy's waits for a topic URL, as its boxes
  do.
- Labels `all`, `allVia`, `eventVia`, `about`, `channelInbox`, `channelPush`,
  `channelNtfy` and their `…Hint`s.

### Upgrading

- A test that found a channel box by its visible label ("Push") finds it by
  its name now: `input[aria-label="Daily maintenance digest via Push"]`, or
  `getByRole('checkbox', { name: '… via Push' })`. The head is App, not the
  server's "In app".
- Nothing else to change: the routes and the saved body of a single box are
  as before.

## 2.18.0 — 2026-11-26

A minor release: a toast can carry one action, such as Undo.

### Added

- Toasts: `action` (`{ label, run }`) in a toast's options adds one thing
  to do about what it says ("Undo"), as a quiet button in the tone's colour
  before its ×. Pressed, the toast goes and `run` runs, once. A toast with
  an action stands at least `TOAST_ACTION_DURATION` (8s), time to reach the
  button, unless it names its own `duration`; the type `ToastAction` is
  exported. A toast without one is unchanged.

### Upgrading

- Nothing to change. To offer an undo after a change, pass
  `{ action: { label: 'Undo', run } }` to `toast.success`.

## 2.17.1 — 2026-11-25

A patch release: the date fields' calendar shows where the pointer is on a
dark theme.

### Fixed

- `DateCalendar`: a day, month or year under the pointer (and the heading
  and the arrows) is filled with `--ik-calendar-hover`, the strong text
  colour at 14% over the popup, so it lightens on a dark theme and darkens
  on a light one: 1.46:1 against the kit's dark popup (`--color-surface-2`)
  and 1.33:1 against a white one. It was `--color-surface-raised`, which in
  the kit's dark theme is a step darker than the popup (1.05:1, all but
  invisible on near-black) and 1.14:1 on light. Hover still adds no ring:
  today's brand ring, the picked day's brand fill (its own hover shade) and
  the keyboard focus ring are unchanged under the pointer.

### Upgrading

- Nothing to change.

## 2.17.0 — 2026-11-25

A minor release: a quiet `Button` with a label reads as a button at rest.
**Visible:** every quiet labelled button gains a thin frame (Unlink, Remove,
Cancel beside a row's main action, a settings row's secondary actions, a
settings list's Clear and Done while selecting). Not the `SettingsDialog`
Workspace switcher: it is a row of the dialog's nav and stays frameless.

### Changed

- `Button` `variant="quiet"`: a 1px frame in `--color-border-strong` and no
  fill at rest, about 1.6:1 on a card, a modal or a popup (the card's own
  border is about 1.2:1). It looked like bold text on the card until the
  pointer reached it: "Remove" did not read as a button. The frame is there
  in every state, so the button keeps its size; the hover and press tints
  go over it, and in the danger tone the frame turns red with them. Focus
  ring and the disabled fade are unchanged. One shown as its icon alone (a
  ⋮, a Move in a `PageHeader`) keeps no frame, nor does the
  `SettingsDialog` Workspace switcher (a quiet `ActionMenu` laid out as a
  row of the dialog's nav). Under 3:1 on purpose: the
  label names the control, and a firmer grey line would outweigh the soft
  and primary buttons beside it.

### Upgrading

- Nothing to change. An application with a light theme sets
  `--color-border-strong` for it (a dark line at about 1.6:1 on its
  surfaces, e.g. `rgba(0, 0, 0, .2)` on white), as the kit's sheet and popup
  dividers already need.

## 2.16.1 — 2026-11-25

A patch release: Settings → Account → Preferences reads as the other
settings cards, with short hints that say what Auto is in this browser.

### Fixed

- `DateTimePreferencesGroup`: Date format's and Time zone's fields sit at
  the end of their row, beside the name and its hint, at the settings field
  width, as Time's and First day of the week's pickers do; they were under
  the name, as wide as the card. On a phone a field still goes under its
  name, as in every settings row.
- `DateTimePreferencesGroup` has no line under its heading by default ("How
  dates and times are written, in every browser you sign in from and in
  notifications."); `description` still gives one.
- `DateTimePreferencesGroup`'s hints are short and say what Auto is in this
  browser: Time "Auto: 24h, from browser's language" (the clock the
  formatters write), First day of the week "Auto: Sunday, from browser's
  language", Time zone "Auto: Europe/Kyiv, from this device". A row set to a
  value other than Auto has no hint (the value is in its control). Date
  format keeps "Now: …".

## 2.16.0 — 2026-11-25

A minor release: the calendar's today stands out (a ring in the brand, a
bold number) without competing with the picked day, and the calendar's
heading goes up to the year's months and the decade's years, as the Windows
calendar's does. It zooms between those views and slides between pages,
or changes at once with reduced motion. The neighbouring months' days are
dimmer, and hover, focus, today and the picked day each look different.
The picked number uses `--color-brand-fg`. An application gets all of
this by repinning; `DateInput`'s calendar is `DateCalendar`.

### Added

- `DateCalendar` (and so `DateInput`'s calendar) goes up a level from its
  heading, as the Windows calendar does: a click on "November 2026" shows
  the twelve months of 2026 (four to a row; the arrows step a year), one on
  "2026" the decade's years with the year either side dimmed (the arrows step
  a decade). A year chosen shows its months, a month its days, on the same
  day of the month as near as `min`–`max` let it; choosing a month or a year
  picks no day. The arrows, Home / End, Page Up / Page Down (a year over the
  months, a decade over the years) and Enter or Space work in each grid, and
  Escape goes back down a level without closing the popup; over the days it
  closes it as before. A month or a year with no day inside `min`–`max` is
  off. Month names and years are the locale's in Auto, English in the other
  date formats, as the heading's month is. The calendar keeps its size over
  the three views. New labels: `previousYearLabel`, `nextYearLabel`,
  `previousDecadeLabel`, `nextDecadeLabel`, `chooseMonthLabel`,
  `chooseYearLabel`.

### Changed

- `DateCalendar` today: a 2px ring in the brand (mixed a third of the way to
  the strong text, 3:1 or more on a dark and on a light surface) and a bold
  number, with no fill, so the picked day stays the one that stands out.
  Before: a 1px line in the border's grey, barely there. Today picked is
  filled as any picked day and keeps a ring of the surface inside the fill.
  Today's month and year carry the same mark.
- `DateCalendar` moves between its views: up a level zooms out (the old grid
  shrinks away, the new one comes in from bigger), down a level zooms in,
  and the arrows (and a key that leaves the page) slide the page 16px in
  their direction, with a fade, in about 180ms. Only transform and opacity
  move and the calendar keeps its size; with `prefers-reduced-motion` the
  change is instant. The keyboard focus lands on its cell in the new grid.
- `DateCalendar`: the days of the months either side (and the years either
  side of the decade) are the day colour at 40%, readable but clearly
  weaker than the month's. Before: the muted text colour.
- `DateCalendar`: hover, keyboard focus, today and picked each look their
  own. Keyboard focus on a day, a month or a year is a 2px ring in the
  strong text colour outside the cell (before: the brand, close to today's
  ring); the heading and the arrows keep the kit's brand ring. Hover only
  fills, and on the picked day it uses `--color-brand-hover`. The
  picked day's number is `--color-brand-fg` (the application's colour for
  text on its brand, as the kit's buttons use), else a dark `#1a1207`:
  before it was white, 2.6:1 on an orange brand. An application whose brand
  is dark and that sets no `--color-brand-fg` should set it.
- `DateCalendar` on its own, outside `DateInput`'s popup: set
  `--ik-calendar-surface` to the surface it sits on (default
  `--color-surface-2`, the popup's), which today picked shows as a ring
  inside its fill. Now documented in docs/v2.md.

## 2.15.0 — 2026-11-25

A minor release: "Send a test" on a device reaches that device only, and
`PushDeviceList` lists the user's devices under the switch. Nothing changes
for a backend before backend-kit 2.9.0 unless the application opts in: the
list needs backend-kit 2.9.0 and `usePushNotifications({ devices: true })`.

### Fixed

- `usePushNotifications().sendTest()` sends this browser's endpoint, so the
  backend tests this device alone. It asked for a test on every device of
  the user: "Send a test" on a phone also rang the laptop. A backend before
  backend-kit 2.9.0 ignores the body and tests every device, as before.

### Added

- `PushDeviceList`: the user's devices under the switch, a row each with the
  device's name (renamable), "Added 3 days ago · last sent today", "This
  device" on this browser, Send test to that device and Remove (quiet, the
  danger tone; asks first for another device, which stays removed even
  while it is offline; this device turns off as the switch does). `labels`,
  `test`, `locale`.
- `usePushNotifications`: `deviceHash`, `listDevices()`,
  `renameDevice(id, name)`, `removeDevice(device)`, `sendTestTo(id)`. With
  the new `devices: true` option (backend-kit 2.9.0+) the subscription it
  sends carries the device's `name` and, from `sync()`, `resume: true`, and a
  removed device's page drops its subscription when the backend refuses the
  resume (409 `push_subscription_removed`). Without it the body is
  unchanged: backend-kit before 2.9.0 answers 422 to unknown fields.
  `PushNotificationsApi` gains optional `patch` and `delete` for the list.
- `pushDeviceName(userAgent?, touchPoints?)`: "Chrome · Android", "Safari ·
  iOS", "Firefox · Windows".
- Types `PushDevice`, `PushTestReport`, `PushDeviceListLabels`.

## 2.14.0 — 2026-11-25

A minor release: a pending person in `AccountIdentity`, an invite, shows an
envelope where the avatar would be instead of a letter that read as
somebody's initial, and rows under a group titled "Pending" can leave the
per-row Pending chip out. An application gets the envelope by repinning;
the chip goes only where it passes `:state-chip="false"`.

### Added

- `AccountIdentity` `stateChip` (default `true`): `false` leaves the state's
  Disabled / Pending chip out, for rows under a group whose title already
  says the state. The muted name, the envelope and the page's `#chips` stay.

### Changed

- `AccountIdentity` `state="pending"`: an envelope (the kit's `mail` glyph,
  60% of the avatar's size) in the muted tone on a faint round tile, as wide
  as an avatar, hidden from a screen reader. Before: a dashed circle with
  the name's first letter, which looked like a person's initial.

## 2.13.0 — 2026-11-25

A minor release: Settings → Account → API tokens says when a token expires
and when it was last used as the whole moment, date, time and zone, with how
far it is from now; `formatRelative` writes that hint for an application.
An application gets it by repinning; nothing else changes.

### Added

- `formatRelative(value, options?)` (`@inator/ui-kit/v2`): "in 29 days",
  "tomorrow", "2 hours ago", "in 12 minutes", "now", "in 4 months",
  "2 years ago". Days are calendar days on the page's zone's clock (the one
  chosen in Settings → Account → Preferences, else the browser's), as the
  date written beside it; a moment of the same day there, or within six
  hours, is told in hours and minutes; a `YYYY-MM-DD` day is that day.
  `now`, `timeZone`, `locale` (default `en`) and `empty` (default `''`).

### Changed

- `SettingsTokensPage`: a token's details say "expires 2026-12-24 16:30 EET
  (in 29 days)", "last used 2026-11-25 06:41 EET (2 hours ago)" in the page's
  date and time preference and zone; an expired one "expired … (10 days
  ago)". Before: the expiry's day alone, and the last use's day with "today"
  or "2 d ago".
- `SettingsTokensPage`: a revoked token's details have no expiry line (before:
  "expires <day>"), and the details give the status as the word alone
  ("Expired", not "Expired 15 Nov"); the row's status dot keeps the date.

## 2.12.0 — 2026-11-25

A minor release: quick picks under a field, as thinginator's purchase dates
use them (Bought on: Today, Yesterday; Warranty until: +1y, +2y from the day
it was bought), and a date that many calendar years on. Additive: no prop or
export is removed.

### Added

- v2 `QuickChips`: quick picks under a field, each a button that sets it in
  one press ("Today", "Yesterday" under a date; "+1y", "+2y" under a
  warranty's end), the one holding the field's value pressed. `v-model`,
  `options` (`label`, `value`, `ariaLabel`, `title`, `disabled`), `label` for
  the group, `hint`, `disabled`. What thinginator's warranty chips were, for
  every form.
- v2 and `/runtime` `addLocalYears(key, years)`: the day that many calendar
  years on (or back), 29 February landing on 28 February; `null` for what is
  not a day or a whole number of years.

## 2.11.0 — 2026-11-25

A minor release: a definition edited as text can be YAML as well as JSON.
The CodeEditor draws and folds YAML, and a new entry,
`@inator/ui-kit/data-format`, reads and writes the same data both ways
(js-yaml, now a dependency of the kit). No prop or export is removed; a
JSON field is as before.

### Added

- `@inator/ui-kit/data-format`: `parseData(text, 'yaml' | 'json')` gives
  the value or the problem with its line and column ("Line 4, column 3:
  bad indentation of a mapping entry"); `stringifyData(value, format)` and
  `convertData(text, from, to)`; `locateKey(text, path)` and
  `lineAt(text, offset)` for a server's problem to name its line. YAML reads
  JSON (text that starts as JSON is `JSON.parse`'s, its problem too). Unquoted, only what JSON writes is a
  number, `true`, `false` or `null`: `no`, `on`, `1.10`, `~` and a date stay
  text. A key given twice, anchors and aliases are refused. Written YAML
  keeps the keys' order, has no anchors, folds no line, and quotes a word
  another reader would take for something else (`'1.10'`, `'no'`).
- `CodeEditor` `language: 'yaml'`: keys, strings, numbers, literals and
  comments in their colours (a word drawn as `data-format` reads it), each
  block folded from the gutter by its indentation, and `format()` writing
  the YAML anew (`false`, nothing changed, when the text has a comment or
  does not read). The `language` prop now changes the field's language
  where it is.
- Comments take `--color-text-dim` in italics; anchors, tags and block-scalar
  marks `--color-brand`.

### Dependencies

- `js-yaml` (`^4.1.0`) is a dependency, external to the kit's build: npm
  installs it with the kit and the application bundles it, in the lazy chunk
  of the code field or `data-format`.

## 2.10.0 — 2026-11-25

A minor release: the keyboard moves over every list the same way (arrows,
Home/End, one Tab stop per list, a grid by its columns), "Select all 214"
picks the whole search a paged list finds and says what an action goes by,
and a settings link opens Settings on one field, marked and focused.
`CardRows` rows that open something become one Tab stop per list on
repinning (`keys: false` keeps one per row). Deprecated, still working:
`loadedOf` and "Select all loaded".

### Added

- `useListKeys`: the keyboard over a list's items, the same in every list.
  One item in the Tab order (a roving tabindex), ↑/↓, Home, End; in a grid
  (`layout: 'grid'`) ←/→ and ↑/↓ by the columns as the width lays them out;
  Enter opens, Space picks in selection mode; the keys stay on their item
  across a new page; the kit's focus ring on the item, for the keyboard
  only. `CardRows` uses it for its rows that open something (`keys`, on by
  default), and the settings lists (API tokens, Invites, Members, Users)
  for their table rows.
- "Select all 214": `useRowSelection` with `matchAll` picks every row a paged
  search finds, loaded or not. Rows let go are left out (`excluded`),
  `count` and `allCount` say how many, `scope` (`SelectionScope`) says what
  an action goes by: the ids, or the search less `excludeIds` with the
  `count` shown, for a server that finds the search again as it applies the
  action. `search` ends it on a new search. `SelectionBar` `allCount` reads
  "Select all 214" (`selectAllCountLabel`). The contract is in
  `docs/selection.md`.
- Settings links: `settingsLink(section, anchor)` is
  `/settings/general#default-search`; a `SettingsRow` (or `SettingsGroup`)
  with that `anchor` is scrolled to, marked a moment and its control focused
  when the link is followed, once its page has drawn it, on a desktop and
  in the phone's sheet. A section's `anchors` let the dialog's search find
  a setting by name and list it under its section; `filterSettingsAnchors`.

### Deprecated

- `useRowSelection`'s `loadedOf` / `loadedOfText` and `SelectionBar`'s
  `loadedOf` / `selectAllLoadedLabel` ("Select all loaded", "8 loaded of
  214"): pass `matchAll` and `allCount` instead. They still work.

## 2.9.0 — 2026-11-25

A minor release: date and time preferences, kept on the account. Settings →
Account → Preferences sets the date format, the clock, the first day of the
week and the time zone, and every v2 date, calendar and notification time
follows them. With a backend on backend-kit 2.8.0+ they are saved on the
account, so every browser and the server's notifications (inbox, push, ntfy)
write dates the same way. Additive: an application gets the group and the
account sync by repinning, and an older backend leaves everything in this
browser as before.

### Added

- `SettingsAccountPage` has a **Preferences** group (`DateTimePreferencesGroup`;
  `:preferences="false"` hides it): Date format (Auto / `24 Oct 2026` /
  `24.10.2026` / `2026-10-24`, each named by today), Time (Auto / 24h / 12h),
  First day of the week (Auto / Mon / Sun / Sat) and Time zone (Auto, the
  browser's, or a searchable IANA zone). Each part saves as it changes; a
  refused save puts the previous choice back and says so.
- `@inator/ui-kit/v2`: `useDateTimePreferences()`, `dateTimePreferences()`,
  `firstDayOfWeek()`, `preferredTimeZone()`, `todayKey()` (today on the
  chosen zone's clock, the day the headings call Today; `localDateKey()`
  stays the device's), `dayRange(start, end?, timeZone?)` (those days'
  `since`/`until` on the same clock; an explicit IANA zone wins over the
  preference; `localDayRange` stays the device's),
  `connectAccountPreferences()`,
  `disconnectAccountPreferences()`, `DateCalendar`, and the formatters
  (`formatDate`, `formatTime`, `formatDateTime`, `formatShortDay`,
  `formatMonth`, `formatDayHeading`) on the v2 entry.
- `kit.me()` reads `/auth/me`'s `preferences` (backend-kit 2.8.0+) and makes
  the page the account's: changes go to `PATCH /auth/preferences`. The first
  signed-in load in a browser moves this browser's own choice (`inator.dateFormat`,
  `inator.timeFormat`, …) to the account, once, for each part the account still
  has on Auto. The browser's zone and locale are reported for the server's
  Auto. Signing out goes back to the browser's choice.

### Changed

- Every v2 date goes through the one formatter, in the chosen zone: the
  credentials' and invites' dates, the sign-in methods, equipment
  diagnostics, the quiet hours' end, the dashboard header and the
  notification list's tooltip, which now names the exact moment.
- `DateInput`'s calendar starts its week on the chosen first day (Auto: the
  locale's), and so does `FilterDateRange`.
- `DateTimeFormatSettings` says "Saved on your account" while signed in.

## 2.8.0 — 2026-11-25

A minor release: a workspace has a picture, as an account has, uploaded on
Settings → Workspace → General and shown in the workspace switcher and on the
account block's workspace chip. Needs backend-kit ≥ 2.7.0 for the routes and
the `avatar` of each workspace (an older backend sends none: the initials
stay). No prop or export is removed.

### Added

- v2 `WorkspaceAvatar`: a workspace's picture (`url`, backend-kit
  `/api/workspaces/<id>/avatar/<version>`) loaded through
  `provideAccountAvatars`' images, always a rounded square, the initials
  until it loads or without one.
- v2 `workspaceAvatarPath(id)`: backend-kit's workspace picture route, for
  `useAvatarUpload`'s `path`.
- v2 `useAvatarUpload`: `path` also takes a ref or a getter, read when each
  request is made (`() => workspaceAvatarPath(current.id)`), so an upload set
  up once follows the workspace in use.
- v2 `AvatarField` / `AvatarCropDialog` `kind` (`user`, the default, or
  `workspace`): a workspace's crop frame and previews are rounded squares,
  the dialog titled "Workspace picture".
- v2 `SettingsGeneralPage`: `avatar` (a `useAvatarUpload`), `avatarUrl`,
  `canChangeAvatar` and `reasons.avatar` draw a Picture row before Name;
  `avatarChanged` says the new URL or `null`. Without `avatar` the page is as
  before.
- `AppWorkspace.avatar` and `SettingsWorkspace.avatar`: the account block's
  workspace badge, its menu's workspaces, the phone's More sheet and the
  Settings dialog's switcher show the picture in place of the initial.

## 2.7.1 — 2026-11-25

A patch release: an avatar in one of the kit's icon places is drawn as
itself, round for a person and a rounded square for a workspace, never
inside the icon's tile. No prop or export changes; an application gets it
by repinning.

### Fixed

- Settings → Account → Profile: the user's round avatar stood inside the
  `SettingsRow` icon tile's rounded-square frame (a brand border and fill,
  hidden under the rounded-square avatar people had before 2.3.0). A
  `SettingsRow` whose `#icon` holds an avatar (`.ik-avatar`: `AccountAvatar`,
  `EntityAvatar`) now draws no frame there; the place keeps its size, so the
  labels still line up. A row with an ordinary icon keeps its tile.
- `RowTile` holding an avatar draws no tile either; with an icon or "+"
  it keeps it.
- `AccountSettingsCard`: its 44px avatar place no longer clips an avatar to
  an 11px rounded square; it is as large as the avatar, so a round avatar
  wider than 44px stays whole with the copy its 13px beside it. An
  application's own picture in `#avatar` is still clipped to the 44px place.
- The account menu's trigger and its "who" line: with the user's picture
  the initial's brand disc is no longer drawn under it.

## 2.7.0 — 2026-11-25

A minor release: Settings → Notifications says when quiet hours are holding
push and ntfy, and until when. Needs backend-kit ≥ 2.6.0 for the note (an
older backend answers no end, and nothing shows). No prop or export is
removed.

### Added

- v2 `NotificationPreferences`: inside quiet hours a muted line under "What
  you are told about" names the held channels some event has ticked, "Push
  and ntfy: Paused until 07:00 · quiet hours" (In app never: it is never
  held). The end is backend-kit's `quiet_hours.active_until`, written on the
  quiet hours' zone in the locale's short time. The open page reads the
  preferences again at the window's end and at the next start
  (`next_start`), so the line comes and goes on time.
- Its `locale` prop (default: the browser's) and `pausedUntil` label
  (`{channels}`, `{time}`); `NotificationPrefs.quiet_hours.active_until` /
  `next_start`.

## 2.6.0 — 2026-11-24

A minor release: Instance → Users on Members' table, and every admin
action in a row's ⋮, one that cannot be done off with its reason. No prop
or export is removed; an application gets it by repinning.

### Changed

- v2 `SettingsUsersPage` is drawn as `SettingsMembersPage`: filters **All**
  (the default) / **Admins** / **Disabled** with counts that follow the
  search, columns Name, Role (an Admin or User chip), Joined, Last seen, the
  ⋮; on a phone the name's sub-line is "Admin · joined …" as Members'
  "Owner · joined …". The Active filter and the Status column are gone; a
  disabled account says so beside its name (`AccountIdentity`).
- v2 `useAdminUserActions` (so `SettingsUsersPage` and `AdminUsersPanel`):
  every action is always in a row's ⋮, as on Members; one that cannot be
  done is off with its reason under it instead of missing. Your own row's
  Reset password ("Your own password: change it under Account → Change
  password"), Disable / Enable and Delete ("That’s you: another admin can
  do this", backend-kit's words) are off whatever the row says, since an
  older backend leaves those flags on. Everything else follows the row's
  flag: off with its `reasons` (a flag without a reason reads "Not
  allowed"), on when the flag is on. Only a row that sends no flag gets the
  kit's own rule, as before: a disabled account's Make admin and Reset
  password are off ("Enable the account first"). `act` runs none of your
  own row's disable, enable or delete and says why in a toast.

## 2.5.1 — 2026-11-24

A patch release: one rule for a button's look, written in `Button`'s
documentation and applied where the settings screens broke it. No prop or
export changes; an application gets it by repinning.

### Fixed

- v2 `Button` documents which look to give a button: `primary` once per
  surface (a dialog's or a form's main action), `soft` a row's or a card's
  main action that changes or adds something (at most one in a row),
  `quiet` whatever is secondary beside it and an icon alone, and a
  destructive action in a row always `quiet` with `tone="danger"`, asking
  first when it cannot be undone. The rendered look is
  `ik-button--{variant}` / `ik-button--{tone}`.
- Settings → Account → Single sign-on: Unlink and the password's Remove are
  quiet and red on hover (were framed); both still ask for the password.
- Settings → Workspace → General: Leave workspace and Delete workspace are
  quiet and red on hover (were framed); both still ask first.
- Settings → Notifications → ntfy: Remove token is quiet and red on hover;
  Open and Send test are quiet beside Save (three framed buttons were in
  one row).
- The invite reveal: the code's Copy is soft, as the link's, leaving Done the
  dialog's one primary.

## 2.5.0 — 2026-11-24

A minor release: `AccountIdentity`, one way to show a person in a list,
and Members, Users and `AdminUsersPanel` drawing their people with it. No
prop or export is removed.

### Added

- v2 `AccountIdentity` (and its `AccountIdentityState` type): a person in a list in one line — the round
  avatar, the name, "you", the account's state and an optional sub-line. `disabled` greys the avatar and the
  name and adds a **Disabled** chip; `pending` draws a dashed circle with the first letter and a **Pending**
  chip. See `docs/avatars.md`.
- `KitAdminUser.avatar` (optional): an account's picture URL where `/admin/users` sends one.

### Changed

- v2 `SettingsMembersPage`: each name is an `AccountIdentity`; on a phone the role and "joined" line sits
  beside the avatar, under the name.
- v2 `SettingsUsersPage` and `AdminUsersPanel`: each account has its avatar (the initials until the server
  sends `avatar`). A disabled account is greyed with its **Disabled** chip beside the name instead of struck
  through, and the Status column (`SettingsUsersPage`) or the row's end (`AdminUsersPanel`) keeps the Admin
  chip only.

## 2.4.1 — 2026-11-24

A fix release: lockout protection for admins. Nothing to change in an
application; repin to get it. backend-kit 2.3.0 and later refuse the same
on the server; with an older backend this page is the only guard.

### Fixed

- Settings → Instance → Users (`SettingsUsersPage`, `AdminUsersPanel`,
  `useAdminUserActions`): your own row no longer offers Reset password. A
  reset code for your own account would sign you out everywhere and could
  get lost before you used it; your own password changes under Account →
  Change password. `act('reset', you)` calls no route and says so in a
  toast. Rows for other accounts are unchanged.

## 2.4.0 — 2026-11-24

A minor release: the notification panel's ✓ and ⚙ stay on its title's row
in every state, and `Modal` gets `#header-actions` for the phone sheet's.
No prop or export is removed; an application gets it by repinning.

### Fixed

- Notification panel: the ✓ "Mark all as read" and the ⚙ are on the title's
  row in every state, right-aligned (⚙ last on a desktop; ✓, ⚙, × in the
  phone sheet's header), so the ⚙ never moves. The Unread / All tabs have a
  row of their own under the title; the row that held only the actions (the
  ⚙ alone under "Notifications" in an empty inbox) is gone.

### Added

- `Modal` `#header-actions`: icon actions on the title's first line, before
  the ×. `NotificationList` `actionsTo`: a selector of where its ✓ and ⚙ go
  when a sheet titles the panel itself.

## 2.3.0 — 2026-11-24

A minor release: an avatar's shape follows whose it is, and the avatar crop
dialog's keys and previews.

### Added

- `EntityAvatar` (v2 and root): `kind`, `'user'` or `'workspace'`. A person's
  avatar is always round and a workspace's always a square with rounded
  corners; with a `kind` it takes that shape over `shape`. Without one,
  `shape` works as before.

### Changed

- v2 `AccountAvatar` is always round; its `shape` is deprecated and ignored.
  Settings → Account (`SettingsAccountPage`) and `AccountSettingsCard` (v2
  and root) showed the user's picture in a rounded square; it is round now.
  The Settings dialog's workspace avatars are `kind="workspace"` and keep
  their rounded square.

### Fixed

- v2 `AvatarCropDialog`: the dimming round the square is black at 55%, so it
  darkens the picture without tinting it; it was a warm brown
  (`rgb(10 8 6 / 55%)`). All three previews are round, as the user's picture
  is wherever it is shown; the 44 one was a rounded square.

- v2 `AvatarCropDialog`: the arrows and + / − work after the mouse. A press
  on the square, a corner or the picture now gives the square the focus;
  before, once focus had left it (a click on the picture), pressing or
  dragging the square never took it back and the keys did nothing.
- v2 `AvatarCropDialog`: the previews are drawn at full brightness. The
  dimming round the square is clipped to the picture; it spread over the
  whole dialog body, previews included.
- v2 `AvatarCropDialog`: the line "Drag the square or its corners. Keyboard:
  arrows, + and −." is gone; the square's accessible name still tells a
  screen reader the keys.

## 2.2.0 — 2026-11-24

A minor release: the notification bell moves beside Search and its panel
gets tabs. No prop or export is removed; an application gets the new look
by repinning, and the gear by listening to `@settings`.

### Changed

- v2 `AppScaffold` `#actions`: beside Search at the sidebar's top (under the
  magnifier when folded); the account block at the foot takes the sidebar's
  whole width again. The phone bar is unchanged.
- v2 `NotificationBell` / `NotificationList`: the panel's head is the
  title, then tabs **Unread (count)** (the default) / **All** with an icon
  ✓ Mark all as read (gone while nothing is unread) and a ⚙ on a hairline;
  rows under Today / Earlier with the event's glyph on a tile, a two-line
  title (whole in its tooltip), a short age ("12m ago", the long one in
  `title`) and one body line with another workspace's name after it
  (" · Office"). No × on a desktop (Escape and a press outside close it);
  the phone sheet keeps its title and ×, and opens on Unread afresh each
  time. Unread counts the server's unread (the badge's number), so unread
  rows past the loaded pages are behind "Show older", and it says "All
  caught up" only when the server has none; one arriving while the panel
  is open is fetched and put on top, the loaded rows staying. Mark all as read zeroes the
  badge at once. The empty text is "No notifications" (`empty`) with an
  optional `emptyHint`.
- The bell's badge: dark text on the brand orange (about 7:1; white was
  2.6:1).

### Added

- `NotificationBell` `@settings` (the ⚙, shown only with a listener) and
  `eventIcons`; `NotificationList` `settings`, `eventIcons`, `tabsLabel` and the labels
  `settings`, `unread`, `all`, `unreadState`, `today`, `earlier`,
  `emptyHint`, `caughtUp`, `caughtUpHint`.
- `useNotificationInbox().refreshNewest()`: the newest page's new rows on
  top of what is loaded (optional on `NotificationInbox`); its failure is
  the new `NotificationInboxError` `newest`, shown with the
  `NotificationList` label `newerFailed`; an Unread count above the loaded
  rows with nothing to fetch is said with the new labels `unreadNotShown` and
  `reload`.
- `notificationAge(iso, now?, locale?, style = 'long' | 'narrow')`: `narrow`
  for "5m ago".

## 2.1.0 — 2026-11-23

A minor release, all additive: account avatars (`src/v2/avatars`:
`AvatarField`, `AccountAvatar`, the picture in the account menu and on
Members) and notifications (`src/v2/notifications`: the bell, its list and
Settings → Notifications with each user's own ntfy topic URL and a
write-only token), and `AppScaffold`'s `#actions` slot. The browser half of
backend-kit 2.1.0's `avatars` and `notifications`; both provisional until
Thinginator3000 runs them.

### Added

- v2 notifications (docs/notifications.md), the browser half of backend-kit's
  `notifications`: `useNotificationInbox` (polled unread count, pages, read
  and unread with rollback, read-all up to the newest row shown;
  `navigate`, or `fullNavigation` after the read is answered),
  `NotificationBell` (badge `9+`, popover on desktop, sheet on phones),
  `NotificationList`, `NotificationPreferences` (event × channel checkboxes
  for the channels the server delivers, quiet hours, and where the
  application has ntfy the user's own topic URL with Generate topic, a
  write-only access token shown as Set, Save, Open and Send test),
  `generateNtfyTopicUrl`, `notificationAge`, `unreadBadge`.
- v2 `AppScaffold` `#actions` slot: shell-wide icon buttons beside the
  account block at the sidebar's foot (above the avatar when collapsed) and at
  the phone bar's end. Additive: nothing renders without it.

- Account avatars (v2, `docs/avatars.md`; backend-kit `avatars`):
  `useAvatarUpload({ api })` (`PUT`/`DELETE /auth/avatar`, a file of another
  type or over 10 MB refused before it is sent), `AvatarCropDialog` (a square
  over the chosen file, dragged, resized by a corner or with the keyboard,
  previews at 72/44/28), `AvatarField` (Upload picture / Change / Remove),
  `AccountAvatar` (a picture through `provideAccountAvatars(images)`, else
  `EntityAvatar`'s initials) and the crop helpers.
- `SettingsAccountPage` `avatar` / `avatarUrl` / `avatarChanged`: the
  profile row uploads, changes and removes the picture. Without `avatar`
  nothing changes.
- `AppAccount.avatar` (`AppScaffold`'s `account`): the picture instead of the
  initial in the block and the menu's header.
- `SettingsMembersPage` `avatars` and `SettingsMember.avatar`: a 24px avatar
  before each name. Off by default.

## 2.0.0 — 2026-11-23

A major release: the invite lifetime is no longer the client's to pick or
send. It is backend-kit 2.0.0's `INVITE_TTL_DAYS` (whole days, at least 1,
7 when unset), and the props, payload fields and settings fields that
carried a lifetime are removed with no compatibility layer. Settings →
Registration takes General's look, and its single sign-on section is one
compact row. Nothing else is removed: the root components stay (v2
becoming the root is 3.0.0), and the deprecations announced for
"2.0" (`AuthBackdrop` `variant` / `AuthPageTemplate` `backdrop`, the token
dialogs' `requireCurrentPassword` / `currentPasswordLabel`,
`TokenCreatePayload.currentPassword`) still work and go in 3.0.0.

### Upgrading from 1.x

- Upgrade backend-kit to 2.0.0 in the same application PR. This kit sends
  `POST /invites` as `{ note }`: backend-kit 1.x accepts it but keeps its
  own lifetime setting, which no page shows any more; and a 1.x ui-kit
  against backend-kit 2.0.0 still sends `expiresIn` and is refused (422).
- Set the lifetime on the server: `INVITE_TTL_DAYS` in the application's
  environment (unset is 7 days). Drop `invite_default_expires_in=` from
  `create_auth_bundle(...)` (see backend-kit's 2.0.0 notes).
- Remove these props where you pass them (TypeScript reports them; Vue
  would pass them on as attributes):
  - `presetExpiries` and `defaultExpiry` on `GenerateInviteModal` (v2 and
    the root's), `InviteSettingsPanel` (v2 and the root's) and
    `SettingsInvitesPage`;
  - `presetExpiries` on `AdminInviteSettings`.
  The token dialogs and panels keep theirs.
- Remove these fields from your code: `InviteCreatePayload.expiresIn`,
  `InviteRevealMeta.expiresIn` (read `InviteRevealMeta.expires`, the
  created invite's expiry, instead), `KitInviteSettings.default_expires_in`
  / `max_expires_in` and `KitAdminSettings.invite_default_expires_in` /
  `invite_max_expires_in` (backend-kit 2.0.0 no longer sends them).
- An `InviteManager` of your own: its `create` receives `{ note }`.
- Nothing to do for `AdminSsoSettings`: its props are unchanged; what it
  shows is described below.

### Changed

- `AdminSsoSettings` is one row: the provider, one line on its state, the
  chip (Off, Not tested, Connected ✓ or Error) and Test, with one line under
  it only when Test failed or the provider signs only with HS256 or `none`
  (now an error). With nothing configured it is one quiet "Not set up" row
  without Test. The issuer, client ID, button label, secret,
  auto-registration, password sign-in, the redirect URI and the other
  warnings (password sign-in off with unlinked accounts) are no longer
  shown, except break-glass: while `PASSWORD_LOGIN_BREAK_GLASS` is on, one
  warning line in the error line's style says "Break-glass password
  sign-in is on. Turn it off once SSO works." (in the "Not set up" state
  too): `docs/settings.md` lists the OIDC_* variables and the
  redirect URI. Props are unchanged; `test()` is exposed beside `reload()`.
- `SettingsRegistrationPage` looks like General: its two sections are
  headed `SettingsGroup`s, not cards, with no line under the heading.
- No invite lifetime to pick anywhere: it is the server's `INVITE_TTL_DAYS`
  (backend-kit: whole days, at least 1, 7 by default). `AdminInviteSettings` (so the
  Registration page) drops "Invites expire after"; `GenerateInviteModal`
  (v2 and the root's) drops "Expires in" and submits `{ note }`. The reveal
  still says when the new code expires, from the created invite's
  `expires`.

### Removed (breaking; needs backend-kit with `INVITE_TTL_DAYS`)

- `InviteCreatePayload.expiresIn`, `InviteRevealMeta.expiresIn`;
  `KitInviteSettings.default_expires_in` / `max_expires_in`;
  `KitAdminSettings.invite_default_expires_in` / `invite_max_expires_in`.
- `presetExpiries` / `defaultExpiry` on `GenerateInviteModal` (v2 and the
  root's), `InviteSettingsPanel` (v2 and the root's) and
  `SettingsInvitesPage`; `presetExpiries` on `AdminInviteSettings`. The
  token dialog and panel keep theirs.

### Added

- `AdminInviteSettings` and `AdminSsoSettings` take `variant`: `section`
  (a card, the default, as before) or `group` (a `SettingsGroup`).
- `InviteRevealMeta.expires`: when the code stops working; the reveal says
  it ("expires in 7 days").

## 1.92.4 — 2026-11-23

A patch release for Android's back in the phone's Settings sheet.

### Fixed

- `SettingsDialog` on a phone: Android's back (Chrome's button and
  gesture) on a section shows the index with the sheet still open, and a
  second back closes it, as the browser's back does in Safari. With a
  modal dialog open Chrome does not go back in the history: it sends the
  dialog a close request (a `cancel`, as for Escape), which the sheet took
  for Escape and closed from any screen. A close request with no Escape
  pressed now goes up one level on a phone's section or screen and closes
  the sheet on the index; one that Chrome does not let be prevented (no
  tap since the last back) still goes up one level, once. Escape, the ×,
  the scrim and the swipe down still close it, and a desktop's close
  request (a tablet's back) still closes it.

## 1.92.3 — 2026-11-23

A patch release for the More sheet's cards.

### Fixed

- The phone More sheet's cards are a form's switch box's colour:
  `#242427`, the "It is a place" row in a modal, where they were white at
  6% over the panel (`#2a2a2d`). A new solid token,
  `--color-surface-raised-card` (`#242427`, one step above surface-2: a
  box's colour, not a layer), paints both, so they are one colour wherever
  they sit. The press pill,
  the current page's pill, the keyboard ring, the hairlines and red Sign
  out are unchanged, and so is the tab bar.
- `ToggleField` (v2 and root) paints its box `--color-surface-raised-card`,
  solid, where it was white at 3% over what it sits on. In a modal or a
  sheet nothing changes (`#242427` both ways). On a card (`#18181c`) the
  box is a step lighter, `#242427` where it was `#1f1f23`, and on the
  canvas `#242427` where it was `#1b1b1d`.

## 1.92.2 — 2026-11-23

A patch release for the phone's top bar and the global search's Tab.

### Fixed

- `AppScaffold` on a phone: the top bar keeps the page's edges. The
  wordmark (or, without the tab bar, the ☰'s glyph) starts where the
  `PageShell`'s cards do, 28px in, and the last button's glyph (the
  search's magnifier, or the account's avatar when there is no More) ends
  where they end; the 36px hit area runs on into the bar's padding. Both
  were 14px from the screen's edges, so the wordmark stood 14px left of the
  cards and the magnifier 7px past them. The bar's padding is the pane's
  inset (`--ik-app-phone-inset`, 16px) plus the page gutter. A desktop has
  no bar and is unchanged.
- `GlobalSearch`: with nothing to complete, `Tab` in the field takes the
  next scope chip and `Shift Tab` the one before, both wrapping, the focus
  and the caret kept in the field, as the key strip's "Tab scope" says;
  `Tab` moved the focus to the chips. With completions `Tab` completes as
  before and the scope stays. A focused chip still moves with ←/→ and a
  click still takes one. On a phone `Tab` goes on to the controls as before.
  A polite status says the scope taken ("Search in: Lists"), as the focus
  stays in the field. The hint chips have a key of their own, since Tab no
  longer reaches them: `→` with the caret at the text's end moves to the
  first, `←`/`→` move between them, `←` from the first or `Esc` is the
  field again, `Enter` takes one; the key strip says `→ chips`.

## 1.92.1 — 2026-11-23

A patch release for the phone's bottom sheets and tab bar, from use on an
iPhone.

### Fixed

- More's profile fold (`AppScaffold` `phoneTabs`) lists a single
  workspace, checked as the one in use, over Manage workspaces, as the
  desktop account menu does; it showed Manage workspaces alone. With one
  workspace and no `workspaceNav` entries the fold lists none, as before.
  Tapping the workspace in use reports nothing (no `selectWorkspace`), as
  the desktop menu does, and More stays open; it emitted
  `selectWorkspace` with the active id and closed the sheet.
- A pull in a kit sheet never refreshes the page under it. An app's
  `SettingsDialog` is drawn inside the phone pane, and the pane's pull to
  refresh took a pull down in its sheet for the page's and reloaded: the
  gesture now takes no touch while a kit dialog is open. While one is open
  (More, Settings, a `Modal`, an action sheet) `html` and `body` get
  `overscroll-behavior-y: none` (from `useDialog`, the page's own values
  back when the last closes), so the browser's pull to refresh has nothing
  to start from either. A drag on a sheet's bar cancels its `touchmove`s
  (`SettingsDialog`, `Modal`), and More's grip takes the touch whole.
- `SettingsDialog` on a phone: in an iOS home screen app
  (`navigator.standalone`, which has no edge swipe of its own) a swipe right
  from the left edge of a screen is its back button. In a browser tab Safari's edge
  swipe is the browser's back, which already showed the index with the sheet
  open and closed it on a second back; that, the ×, Escape and a reload on a
  section are now covered from More too.
- `SettingsDialog`'s phone bar is 56px on the index and on a screen; it grew
  5px when "‹ Settings" came, moving the title, the × and the line under
  them. The back slot is as wide as the ×'s when it is empty.
- `SortChip`: hovered, pressed, open or focused, the field's highlight is the
  whole left part, the ⇅ glyph with it, one inset 2px in from the pill's
  edge that follows its left curve up to the hairline; a pointer on the
  glyph is on the field. Keyboard focus is a ring inside that inset (an
  outline, off with the kit's other rings after a pointer). The arrow keeps
  its own highlight.

### Changed

- The floating tab bar (`phoneTabsStyle="floating"`) and its More panel are
  solid, not glass: the raised surface, no backdrop filter, each with its
  subtle edge, and one soft low shadow on both (`--ik-app-float-shadow`, `0
  4px 12px -2px` at .35) in place of the bar's 30px and the panel's 40px.
- The More panel stands on the bar's edges at every width (it ran to the
  screen's edges past the bar's 420px), and the corners inside them are
  concentric: More's cards 15px (16px), their pills 12px (13px), the tabs
  3px in from every side of the bar (3px 8px). The docked sheet is
  unchanged.

## 1.92.0 — 2026-11-23

A minor release for the global search: completions, saved searches and a
coloured field for apps with a query language, a steadier results area, and
the shortcut on any keyboard layout. All new parts are opt-in; a dialog
whose sources use none of them is unchanged. No API is removed or renamed.

### Added

- Global search hints, all opt-in (docs/global-search.md «Hints, saved searches and pages»):
  - A source's `suggest` adds chips under the field and "Suggestions" rows that complete the
    field. `Enter`, `Tab` or a click puts one in the field and opens nothing.
  - A source's `highlight` colours the field's text, as on an app's own query box. It is a painted
    copy behind a transparent input, so caret, selection, IME and scrolling stay the input's.
  - A source's `empty: true` is asked with the empty text (saved searches).
  - `navSearchSource`'s `empty: 'scope'` keeps the pages off the empty field in All, and `words`
    matches page names by an app's free words.

  A dialog whose sources use none of these is unchanged.

### Fixed

- Global search on other keyboard layouts: the `/` key opens it by its place (`event.code`), so on
  a Ukrainian or Russian layout, where it types `.`, it opens too; `Ctrl K` / `⌘ K` likewise (K types
  `л` there). On a Mac, `Ctrl K` in a text field is left to the system (delete to the line end).
- Global search: while an answer loads, the results area keeps its height instead of collapsing to
  nothing, so the dialog no longer jumps. A long text without spaces no longer stretches "Nothing
  found for …" sideways: it wraps, stops at 2 lines, and the results never scroll horizontally.

## 1.91.1 — 2026-11-23

A patch release for 1.91.0's phone tab bar.

### Fixed

- `SelectionBar` stands over a phone's tab bar (`AppScaffold` `phoneTabs`)
  instead of covering it: while a selection was up no tab and not More
  could be pressed. It sits 16px over `--ik-app-tabs-height`, as the
  page's floating button does; without a tab bar nothing changes.

## 1.91.0 — 2026-11-23

A minor release: an opt-in tab bar for phones, and a desktop account menu
that keeps Sign out in view with many workspaces. The phone frame changes
only for an app that passes `phoneTabs`. No API is removed or renamed.

### Added

- Phone tab bar (docs/phone-tabs.md): `AppScaffold`'s new `phoneTabs`
  replaces the phone's ☰ and drawer with a tab bar at the foot, at most
  five slots. `menuItem(…, { phoneTab: true })` marks the four that get a
  tab when the nav has more than fits; the rest, the account, the
  workspaces, Settings and Sign out are in More's sheet (`AppMoreSheet`):
  the profile row folds the workspaces and `workspaceNav` out, the pages
  without a tab sit in a card of their own (a group folds its pages out),
  Settings and Sign out in the last card, always in view. Long lists
  scroll inside their cards, n+½ rows high. `phoneTabsMore` (`auto` |
  `always`; without an `account` More always stays while `bottomNav` has
  entries), `phoneTabsStyle` (`docked` | `floating`: a glass pill over
  the page, the pane padded by `--ik-app-tabs-height`), `phoneAction` (a
  centre "+"), `moreLabel`. The split is exported as `phoneTabs()` with
  `PHONE_TAB_SLOTS`, and the bar as `AppTabBar`.
- Sign out from More asks first, in the kit's confirm sheet; its words
  are `signOutConfirmTitle`, `signOutConfirmText` and
  `signOutConfirmLabel`.
- `PageShell`'s content comes in with a 160ms fade, opacity only (none
  with reduced motion).
- `.inator-glass` is solid without `backdrop-filter` or with
  `prefers-reduced-transparency`.

### Changed

- Desktop account menu (`AppAccount`): with more than seven workspaces
  the list scrolls on its own, 7½ rows high, and opens with the current
  one in view; Manage workspaces, Settings and Sign out stay under it,
  and in a short window the list gives way first. Up to seven nothing
  changes.

## 1.90.0 — 2026-11-22

A minor release: global search for backend-kit 1.18.0's `GET /search`. The
shell changes only for an app that passes `search`. No API is removed or
renamed.

### Added

- Global search (docs/global-search.md): `AppScaffold`'s new `search` prop
  (with `searchLayout`, `searchNamespace`, `searchLabel`,
  `searchPlaceholder`) shows "Search /" in the sidebar and a magnifier in
  the phone bar, and opens `GlobalSearch` on `/` (outside fields, menus and
  dialogs) or `Ctrl K` / `⌘ K`. A combobox over grouped results: arrows,
  PageUp/PageDown, Enter (Ctrl/⌘ Enter in a new tab), Esc clears then
  closes, `key:` or chips to scope, recents per app and workspace, a top
  hit, 429 and offline notes. Sources: `createApiSearchSource` (the backend
  kit's `GET /search`) and `navSearchSource` (the menu's pages), plus
  `titleScore`, `highlightParts`, `parseScope`, `searchShortcut`,
  `recentSearches` and `isAppPath` (the backend kit's `app_path_problem`:
  hits and recents a browser would read as another origin are never
  opened). While the current text's answer loads, the last one's rows stay
  dimmed and inert, and no row shows as chosen until the user moves to one:
  Enter then waits and opens the answer's first row.
  Without `search` nothing changes.

## 1.89.0 — 2026-11-22

A minor release: the single sign-on parts for backend-kit 1.17.0's
`inator_backend_kit.oidc` routes. The pages change only for an app that
passes `sso`. No API is removed or renamed.

### Added

- Single sign-on for backend-kit's `oidc` routes (backend-kit 1.17.0,
  `inator_backend_kit.oidc`): `createSsoRoutes(api)`,
  `ssoSignInErrorMessage`, `ssoLinkMessage`, and three parts the existing pages
  show when given `sso`: `SignInPage` gets "Sign in with <provider>" above the
  form (`SsoSignIn`; the form goes while password sign-in is off on the
  instance), `SettingsAccountPage` gets the Single sign-on group (linked
  identities, Link / Unlink and Remove password behind the current password:
  `AccountSignInMethods`), and `SettingsRegistrationPage` gets a read-only view
  of the server's single sign-on environment with the redirect URI and Test
  (`AdminSsoSettings`). Without `sso` nothing changes. An answer that is not
  the single sign-on payload counts as a failed load: the login page keeps its
  password form and the account and admin pages say they could not load.

## 1.88.0 — 2026-11-22

A minor release for thinginator's QR codes, labels and Scan.
Additive: a new entry and sheet, two new optional peer dependencies; no
backend-kit change, nothing else moves.

### Added

- `@inator/ui-kit/codes` and `@inator/ui-kit/codes.css` (docs/codes.md):
  `QrCode`, an SVG QR code black on white with its quiet zone, and
  `qrSvg`/`qrPng` for downloads, made in the browser by lean-qr; and
  `CodeScanner`, a camera's picture that reports the codes in it, through the
  browser's `BarcodeDetector` where it reads QR codes and jsQR elsewhere
  (Safari). It opens the back camera, keeps the one chosen in the browser,
  lets go of the camera when inactive, hidden or unmounted, says why there is
  no picture (not HTTPS, refused, none, in use) and places an `overlay` slot's
  cards by each code's box. `lean-qr` and `jsqr` are optional peers, needed
  only by an application that imports the entry.

## 1.87.1 — 2026-11-22

A patch release for thinginator's account block. No API is
removed or renamed; no backend-kit change.

### Fixed

- v2 dialogs, sheets and popovers give the focus back as they were opened.
  Settings opened from the account block with the mouse, a search typed in
  it, Escape to clear it and Escape to close put the focus ring on the block:
  the typing had made the keyboard the last input. Opened by a pointer, and
  with no focus moved inside by the keyboard since, the opener gets the focus
  back unringed (`Modal`, `ConfirmDialog`, `SettingsDialog`, `PhotoViewer`,
  the sheets and the drawer through `useDialog`; `ActionMenu`, the account
  menu, `SelectChip`, `FilterToolbar`, `IconPicker` and `ColumnPicker`); a Tab
  after it rings. Opened by the keyboard (Enter, Space, a shortcut), or with a
  control inside reached by Tab or an arrow, the ring stays as before, and so
  does 1.79.1's unringed return after Ctrl+Enter.
- A menu's or a select's button (`ActionMenu`, the account block,
  `SelectChip`) opens on ArrowDown or ArrowUp only while its focus came from
  the keyboard. With the focus a pointer left on it (a click, a menu or a
  dialog it opened closed after a pointer opened it), the arrows were taken
  to open the menu again and again where the user meant to scroll; they are
  the page's now. Enter and Space open it always; reached with Tab, the
  arrows open it as before.

## 1.87.0 — 2026-11-22

A minor release for thinginator's Maintenance page. Additive;
no backend-kit change. Heights, text sizes and the phone's 36px targets are
unchanged on every page that does not set the new prop.

### Added

- v2 `PageHeader` `reserveDescription` (off by default): the description's
  line stays, one line tall, while `description` is empty. It holds a
  no-break space hidden from a screen reader, so the header is as tall with
  no words as with one line of them and what stands under it does not move
  when they come and go (a count before it is loaded, a spend shown on one
  tab only). Thinginator's Maintenance moved its toolbar 28.69px between
  Upcoming and History and kept an app-local blank line to stop it; this is
  that line in the kit. Without the prop an empty `description` leaves no
  line under the title, as before.

### Tests

- The public pane's sideways test has a row twice as wide as the window, so
  it fails when the pane's `overflow-x: hidden` (1.86.1) is removed: the pane
  then scrolls 252px under a phone's sideways swipe and 400px under a
  sideways wheel. Before, nothing on the page was wider than the window and
  the rule was never exercised.

## 1.86.2 — 2026-11-21

A patch release for thinginator's Edit card. No API change; no
backend-kit change.

### Fixed

- v2 `IconPicker`'s button is a form control's height: 36px on the fields'
  9px radius (`size: 'small'`, 30px on 8px), as a `TextInput` of its size.
  It was a medium button, 32px (small, 28px), so beside a Title field in a
  bottom-aligned row it stood 4px short and its "Icon" caption sat 4px lower
  than "Title". Nothing else about the button or its panel changes.

## 1.86.1 — 2026-11-21

A patch release for thinginator's shared list. No API change;
no backend-kit change.

### Fixed

- v2 `AppScaffold`'s public branch (`publicPage`, or signed out) is the pane
  its page scrolls in, as the frame's `ik-app__scroll` is. The kit's body
  neither scrolls nor grows past the window (`base.css`), and the branch had
  no styles of its own, so a public page taller than the window (a shared
  list on a phone, a sign-in form on a short screen) could not be scrolled at
  all, by a finger or by the wheel. The branch is now the window's height
  (`--ik-app-height`, else `100dvh`), scrolls up and down, keeps an
  overscroll inside it, and never scrolls sideways. A page that fits the
  window looks as before.

## 1.86.0 — 2026-11-21

A minor release for thinginator's Thing header on a phone.
Additive: no change for an application that does not use it. No
backend-kit change.

### Added

- `icons.editMode` (Lucide `text-cursor-input`): a page's fields open for
  typing in place, the glyph of an Edit-mode switch. It draws unlike `edit`
  (the pencil), so a header that has both the switch and an Edit action
  (thinginator's Thing page, where Edit is in the ⋮ menu on a phone) no
  longer shows two pencils, and unlike `options` and `maintenance`, which
  the same app draws elsewhere. Lucide's ISC licence, as for every glyph
  (`src/v2/icons/LICENSE-lucide.txt`); the icon is not one of the
  Feather-derived ones, so that file's list is unchanged. A control, as
  `edit` is: `IconPicker` (`iconControls`) does not offer it as a thing's
  own icon.

## 1.85.0 — 2026-11-20

A minor release for thinginator's dashboard cards: a card's
own icon. No backend-kit change.

### Added

- v2 `IconPicker`: the icon of a thing of the user's own, a name from
  `icons`, one emoji, or null for the thing's `defaultIcon`. A button with
  the icon drawn now and its name ("Icon: Camera") opens a panel under it:
  a search by name and by drawing (`wrench` finds Maintenance), the
  registry's subjects in a grid (each drawing once, controls such as close
  and drag left out, `suggested` first), an "Or an emoji" field that
  applies once it holds exactly one, and Default. A pick closes and puts
  focus back on the button; Escape closes the panel and not the `Modal`
  around it; the grid is one Tab stop the arrows move round by cell and by
  row. Opened by a finger (a coarse pointer), focus goes to the chosen
  icon rather than the search, so the phone's keyboard does not cover the
  grid. Moneyinator's categories, familyinator's places and todoinator's
  lists can take the same field.
- v2 `IconGlyph`: a picked value drawn where a glyph goes. A name fills its
  context's box as a glyph does; an emoji fills the same box at 0.82 of it,
  14px in a 17px card header, as big to the eye as the glyphs beside it; a
  name the registry no longer has draws `fallback`.
- `resolveIcon`, `isEmoji`, `isIconName`, `iconLabel`, `pickerIcons`,
  `searchIcons`, `iconControls`, `ICON_VALUE_MAX` (32): the rules the
  picker keeps, for an application checking a value before it sends it.
  `isEmoji` takes one emoji drawn as one (an emoji by default, one asked to
  be with U+FE0F, a keycap, a ZWJ sequence, a flag of two indicators), not
  a pictograph a font draws as text (`©`, `™`) or half a flag.
- v2 `icons`: the kinds of things a user files, Lucide's drawings as the
  rest (ISC, `LICENSE-lucide.txt`): `car`, `bike`, `tools` (a hammer),
  `power` (a plug), `laptop`, `monitor`, `book`, `clothes` (a shirt),
  `gift`, `kitchen` (a cooking pot), `shipping` (a truck).

## 1.84.0 — 2026-11-20

A minor release for thinginator's Maintenance card. No change to
existing components; no backend-kit change.

### Added

- v2 `TextTabs` (+ type `TextTab`): a card's few views as light text tabs,
  "Scheduled  History 2". No box: each tab is its label (14px, 600) in the
  muted text colour, the open one in the strong colour on a 2px brand
  underline as wide as it. A tab's optional `count` follows its label 5px
  after it, smaller (12.5px) and dimmer, in tabular figures, and is part of
  the tab's name ("History, 2"); `hideZero` leaves a 0 undrawn, so an empty
  tab shows only its word. A `tablist` of `tab`s: ←, →, Home and End open the
  previous, next, first and last tab (wrapping, past disabled tabs) and move
  the focus there (with Alt, Ctrl or Cmd held they stay the browser's:
  Alt+← is Back), Tab reaches the open tab and shows the brand focus ring,
  `aria-selected` marks the open one and `aria-controls` is `panelId`. A tab
  is 32px tall and takes a press 4px above and below it (a 40px target) and
  across half the gap, without moving the layout; tabs that do not fit their
  row wrap rather than overflow a phone, the rows 8px apart so no tab's
  target covers another's. Until now a card's tabs were a
  full-width `SegmentedPicker`, a boxed radiogroup, or the 40px `PageTabs`
  strip with string-only labels.

## 1.83.0 — 2026-11-20

A minor release for thinginator's Things table. Additive: new
optional `ColumnPickerOption` fields; no backend-kit change.

### Added

- v2 `ColumnPicker`: each shown column has a grip (⋮⋮) at its start and is
  dragged by it to its place, a mouse or a pen after 5px, a finger at once
  (no long press, no scroll from the grip), the slot and the others sliding
  aside as `useReorder` does elsewhere. Move up and Move down stay, the
  keyboard's and a screen reader's way; the grip is hidden from it. Across
  eight columns a move was seven presses.
- `ColumnPickerOption.badge`: a short mark beside the name ("auto": the
  application put the column there), in the shown list and among those to
  add. `ColumnPickerOption.note`: a line under the name ("Hidden: all
  Owned"), there too; Add's accessible name reads it after the name.

### Fixed

- `useReorder`: a list inside an open popover lifted its dragged copy into
  the body, under the popover's top layer, so it vanished while held. The
  copy goes into the popover, as it already did into an open dialog.
- `useReorder` / `useReorderLists`: a list counted, measured and picked up
  every `[data-reorder-index]` inside its container, another list's too:
  with a ColumnPicker (now itself a reorderable list) in a table's bar, a
  row's move was told "position 3 of 9" for four rows. Each list's
  `item(index)` now also carries `data-reorder-list`, its own mark, and the
  list sees only its own items. Bind `item(index)` whole, as before.

## 1.82.5 — 2026-11-20

A patch release for thinginator's Add thing dialog. No API
change; no backend-kit change.

### Fixed

- v2 `ModalFooter`: a `Button` in the `#meta` slot took the slot's count
  styling, the 10.5px monospace in the muted colour, and the default 32px
  height beside 36px actions (44px on a phone), so an "Import from a file"
  at the footer's left edge read as a status, and on a phone sat centred and
  short over full-width actions. A button there now has the dialog's type and
  the actions' height, and on a sheet (or a card at 520px and below) spans the
  footer on its own row over the actions. Text in `#meta` is unchanged.

## 1.82.4 — 2026-11-20

A patch release for thinginator's sort pill. No API change; no
backend-kit change.

### Fixed

- v2 `SortChip`: the pill's two ends were not alike. The glyph sat pressed
  against the field, its end 24px (28px at medium), while the arrow past the
  hairline had a 32px end on a desktop and 38px on a phone, so the pill read
  lopsided, the arrow off on its own. Both ends are now one square as tall
  as the pill (30px small, 36px medium, 36px on a phone), each icon at its
  end's centre; the hairline stays where the field stops, only before the
  arrow. On a phone the chip between the ends keeps its insides tight (no
  inset before its text, 3px to the chevron and 5px after it, the chevron
  counted by its drawn 7px), so the small pill stays 124.5px across and a
  320px phone's toolbar line still holds it and three icons; a medium pill
  on a phone is 126px (was 130px). On a desktop the small pill is 125.5px
  (was 124.5px) and the medium 139px (was 136px). A manual order's pill (no
  arrow) gets the same glyph's end, so it is 96px at medium (was 91px).
  Heights, text sizes and the phone's 36px targets are unchanged.

## 1.82.3 — 2026-11-20

A patch release for thinginator's dashboard on a phone. No API
change; no backend-kit change.

### Fixed

- `DashboardHeader`: the date line could wrap between "week" and its number,
  leaving "47" alone on a line at 390px when Customize puts Done beside the
  greeting. `dashboardDateLabel` (v1 and v2) now joins the date's last word,
  the dot, "week" and the number with no-break spaces, so a narrow header
  wraps inside the date ("Fri, November 20," / "2026 · week 47"). The text
  is unchanged but for those spaces, which are U+00A0 now.

## 1.82.2 — 2026-11-20

A patch release for thinginator's sort pill at 320px. No API
change; no backend-kit change.

### Fixed

- v2 `SortChip` on a phone: 1.82.0 made the pill 36px tall there and also
  gave it the medium size's 16px glyph and 11px inset, so a small pill grew
  from 123 to 135px across. On a 320px phone thinginator's Things toolbar
  line (242px) no longer held the pill sorted by Added and the view's three
  icons, and the icons went to a line of their own. On a phone the pill now
  keeps its size's glyph and inset, and before the hairline the chip's
  insides are tight (5px and 4px, 3px to the chevron; the arrow's room is on
  the hairline's other side): 124.5px, and the line holds both again. The
  height and the 36px targets are unchanged.

## 1.82.1 — 2026-11-20

A patch release for thinginator's Things page on a phone. No
backend-kit change. `useSelectionMode`'s `press` takes the pointerdown
event as an optional second argument; a call without it works as before.

### Fixed

- `useSelectionMode` on a phone: after a long press picked a row, the next
  row wanted two taps. The long press kept one flag to drop the click its
  lift would send, but a phone sends none as a long press lifts, so the flag
  dropped the next row's first click instead. The click dropped is now only
  the pressed row's, only within a second of its lift, and only until the
  next press: a tap on the long-pressed row right after lets it go at once.
- `useSelectionMode` with two fingers: tapping two rows at once, one finger
  down before the other was up, picked one of them or neither, and a row
  held a moment later could be picked by a long press nobody made. All
  presses shared one timer, so one finger's lift stopped the other's and
  left its own running; and a browser sends no click for a tap made with
  another finger down. With the pointerdown event (`press(item, event)`)
  each pointer is its own press: a second finger down, on a row or not,
  makes no long press of either; in selection mode each finger's tap picks
  its row (or lets it go) as it lifts, once; a finger that moves more than
  10px picks nothing. A finger alone still picks through the row's click.
- The settings lists (Members, Users, API tokens, Invites) pass the event.

## 1.82.0 — 2026-11-20

A minor release for thinginator's sort pill. No backend-kit
change.

### Changed

- v2 `SortChip`: the pill is as tall as the view picker it stands beside,
  its text that picker's size. It was a SelectChip's 28px with 12px text
  beside a toolbar's 30px `SegmentedPicker` at 12.5px, and on a phone beside
  the picker's 36px icon squares (`iconOnly`), where it read as a smaller,
  lesser control and its chip and arrow were 26px targets. A new `size`, a
  `SegmentedPicker`'s, with its default: `medium` (the default) 36px at 13px,
  `small` 30px at 12.5px, so a pill and a picker given no size match too; a
  toolbar's small picker wants `size="small"` on its pill. Upgrading from
  1.81.x, a SortChip given no `size` grows from 28 to 36px: beside a small
  picker (30px) give it `size="small"`, as thinginator's repin does at both
  of its call sites. On a phone (up to 767px) the pill is 36px at either size, the chip
  and the arrow each filling its height, a 36px target for a finger.

## 1.81.2 — 2026-11-20

A patch release for thinginator's dashboard dialogs. No API
change; no backend-kit change.

### Fixed

- v2 `Modal`: a body re-rendered as the dialog opens (the form left from the
  last time swapped for a `Loading` while its record is read again, a field
  swapped for another as the draft is set) took away the control the dialog
  had just focused, and the browser dropped the focus to the page's `<body>`
  behind the dialog, where it stayed: Tab and a screen reader started
  outside it. The control that comes now takes the focus, as for a body
  still loading. Only the control the kit placed the focus on counts, and
  only until the user moves on: a control the user moved to and that goes
  leaves the focus where the browser puts it, as before. Seen in
  thinginator's Add card, Edit card, group, chart, Edit JSON and Mark done
  dialogs.

## 1.81.1 — 2026-11-20

A patch release for thinginator's dashboard JSON editor. No
API change; no backend-kit change.

### Fixed

- `CodeEditor` (`@inator/ui-kit/code-editor`): a field drawn while a dialog
  around it grows in (the Modal, from half its size) measures again when that
  transition ends. CodeMirror reads its scale when it measures, and a
  transform tells it nothing when it changes: drawn half-way through, the
  field went on placing presses as at that smaller scale once the dialog
  stood still, and a press on a block's fold arrow folded another line or
  none (thinginator's Edit all pages as JSON, CI's "folds a page from the
  gutter" in 7 of 224 runs). A transition elsewhere on the page changes
  nothing.

## 1.81.0 — 2026-11-19

A minor release for thinginator's sort controls (thinginator #292).
Backward compatible; no backend-kit change.

### Added

- v2 `SortChip`: a list's sort as one pill, a sort glyph, the field's chip
  and, past a hairline, the direction's arrow (`[⇅ Added ▾ │ ↓]`), where a
  "Sort" caption, a `SelectChip` and a `SortDirectionButton` stood apart.
  `v-model:field` (`options` as a SelectChip's) and `v-model:direction`
  (`'asc'` / `'desc'`; without it, a manual order, the pill is the field
  alone). A `group` named by `label` ("Sort"); the chip keeps `fieldLabel`
  ("Sort by: Added") and the arrow its own names. One 1px frame, 28px tall;
  the chip and the arrow have none of their own. The field's list is a sheet
  on a phone, as a SelectChip's. `class`, `style` and a `title` land on the
  pill.
- `icons.sort` (Lucide `arrow-up-down`): a sort as such, SortChip's glyph.

## 1.80.0 — 2026-11-19

A minor release for thinginator's Things toolbar on a phone.
Backward compatible; no backend-kit change.

### Added

- v2 `SegmentedPicker` `iconOnly` (`boolean | 'phone'`, default `false`): a
  segment that has an `icon` is drawn as the icon alone on a 36px square,
  its label (and any count) kept for screen readers, the radio named
  (`aria-label`) and titled by the label, a count after it in both
  (`"Tokens, 4"`). The picker loses its
  inset and is a control's 36px tall; the thumb is the chosen square. A
  segment without an icon keeps its words. `'phone'` does this only up to
  767px (`IK_MOBILE_BREAKPOINT`) and a desktop keeps the words, untitled.
  A Rows / Cards / Table switch at 390 so fits one line beside a sort and a
  Select, where the words pushed the toolbar to a third line.

## 1.79.5 — 2026-11-18

A patch release for thinginator's dashboard JSON editor. No
API change; no backend-kit change.

### Fixed

- `useKeyboardInset` (ModalCard, v2 Modal and SettingsDialog sheets): a
  focused field taller than its own scroll container (CodeEditor's text,
  scrolled inside the field's box) is no longer "revealed" by scrolling that
  container to the text's top. The box around it is revealed in the sheet
  instead, and the text stays where the user scrolled it. At 390 every tap
  in thinginator's "Edit all pages as JSON" field jumped it back to line 1,
  on focus and again when the keyboard settled; a tap on a folded block's
  "…" opened it out of view and left a selection from where the finger
  landed after the jump.

## 1.79.4 — 2026-11-18

A patch release for thinginator's dashboard JSON editor. No
API change; no backend-kit change.

### Fixed

- `CodeEditor` (`@inator/ui-kit/code-editor`): a press on the "…" of a
  folded block opens it when it is let go where it went down (within 10px),
  whatever is under the pointer then. 1.79.3 opened it only when the release
  landed on the "…" of the line pressed; while the field was not focused
  the text could move under the pointer during the press (the field went
  back to its top), and in thinginator at 390 about one press in five
  (4 of 22) left the block folded. A press that strays further, or becomes
  a scroll, still opens nothing.

## 1.79.3 — 2026-11-18

A patch release for thinginator's dashboard JSON editor. No
API change; no backend-kit change.

### Fixed

- `CodeEditor` (`@inator/ui-kit/code-editor`): the "…" of a folded block
  opens on the release of a press that went down on it, as well as on its
  click. A press on it while the field was not focused focuses the field,
  CodeMirror draws the pressed line afresh, and a press held a moment (a
  finger's tap) was let go over the new "…": the click went nowhere and the
  block stayed folded.

## 1.79.2 — 2026-11-18

A patch release for thinginator's Thing page. No API change;
no backend-kit change. It changes how every application's `CardAction`
looks.

### Fixed

- v2 `CardAction`: a 14px glyph (16px since 1.77.4) in a round 28px box,
  so a card's pencil looks like a page header's: a quiet round icon-only
  `Button` holding a 14px pencil (thinginator's dashboard Customize, its
  Thing page Edit). Under the pointer, pressed and focused it is a disc,
  not a rounded square. Every glyph in a `CardAction` shrinks with it (the
  "+" of Photos, Parts & slots and Documents, a row's chevron, a timeline
  entry's delete, familyinator's and moneyinator's adds), so a card's
  actions stay one size. The glyph still sits on the card's inset: the
  actions reach 7px past it (`--ik-card-action-overhang`, 6px before), and
  a header is as tall with its actions as without them.

## 1.79.1 — 2026-11-18

A patch release for thinginator's Thing form. No API change;
no backend-kit change.

### Fixed

- v2 `Modal` (any dialog on `useDialog`) saved with Ctrl+Enter / ⌘+Enter:
  the focus still goes back to the button that opened it, but unringed, as
  after a Save clicked. The field typed in before had made the opener
  `:focus-visible`, so its ring looked stuck. `focus({ focusVisible: false })`
  where the browser has it; elsewhere the document goes back to `pointer`
  modality, whose rings stay off until the next Tab or arrow. A Tab after
  the save rings as ever; a Save reached with Tab and pressed with Enter, or
  a key or press after a Ctrl+Enter the dialog stayed open for, keeps the
  ring.

## 1.79.0 — 2026-11-18

A minor release for thinginator's Settings → Workspace → General.
No API removed; no backend-kit change.

### Added

- v2 `SettingsGeneralPage` `#groups`: the application's own
  `SettingsGroup`s, each in its own frame under its heading, after the
  workspace's group (Name and `#rows`) and before the danger zone. An
  application whose settings outgrow one frame (thinginator: Warranties,
  Search, Contents) splits them there instead of piling them into `#rows`.

## 1.78.0 — 2026-11-18

A minor release for thinginator's dashboard JSON. No
backend-kit change.

### Added

- `@inator/ui-kit/code-editor`: `CodeEditor`, a code field on CodeMirror 6
  for JSON: line numbers, objects and arrays folded from the gutter,
  matching brackets, the syntax in the kit's tones, `format()` (two spaces,
  the caret kept at its key or value, one step of Undo; Shift+Alt+F),
  `foldAll()`/`unfoldAll()`, read-only. Format changes only the layout: it
  refuses JSON that laying out would change (a key twice, a number past
  2^53 or written another way, an escape written another way). It fills its
  box and scrolls inside it, so a long line never widens the page. Its own
  entry, best loaded lazily: CodeMirror (`@codemirror/*`,
  `@lezer/highlight`, new peer dependencies, external to the kit's build)
  reaches only the pages that show one. Helpers `formatJson` and
  `relayoutOffset`. See `docs/code-editor.md`.

## 1.77.4 — 2026-11-18

A patch release for thinginator's Thing page. No API change;
no backend-kit change.

### Fixed

- v2 `SectionHeader`: the heading is as tall with its actions as without
  them. The actions' box is the title's line (its size on the kit's 1.5
  leading, now set on the title rather than inherited), and an action
  taller than the line (a 28px `CardAction` beside a 15px title) is centred
  on it and reaches over it, so "Parts & slots" no longer grows 5.5px when
  edit mode shows its "+".
- v2 `CardHeader`: the same for a card's header: the actions' box is the
  title's 28px line, so a 30px toggle or a 32px button no longer makes one
  card's header taller than the next.
- v2 `CardAction`: a 16px glyph, an icon-only `Button`'s, not 17px; a
  card's pencil is the size of the app's other icon buttons. Its glyph
  still sits on the card's inset (the overhang is now exactly 6px).

## 1.77.3 — 2026-11-18

A patch release for thinginator's dashboard pages. No API
change; no backend-kit change.

### Fixed

- v2 `PageTabs` chevrons: no sliver of a tab's name shows on the outer
  side of a chevron at the strip's edge ("› r"). The tablist reaches 3px
  past the strip (room for a focus ring); the chevron's backdrop now
  covers those 3px too, without taking them as its hit (they stay a
  neighbouring tool's touch reach).

## 1.77.2 — 2026-11-18

A patch release for thinginator's dashboard pages. No API
change; no backend-kit change.

### Changed

- v2 `PageTabs` chevrons: a plain chevron over the edge fade, without the
  bordered round face (chosen from the prototypes). The button stays
  the hit, 49px wide inside the strip (44px tall on a touch screen) with
  no visible chrome, so it takes nothing of a tool's touch reach; the fade
  is solid a little further (58%). A mouse over it turns the chevron the
  brand colour (a tap leaves it as it was); a focus-visible ring is drawn
  round the glyph, within the strip. The open tab is brought 52px clear of the edge (was 48).

## 1.77.1 — 2026-11-18

A patch release for thinginator's dashboard pages. No API
change; no backend-kit change.

### Fixed

- v2 `PageTabs` chevrons: on a touch screen a tapped chevron no longer
  stays lit with the brand-coloured ring a mouse's hover draws (the hover
  is a mouse's only, `(hover: hover) and (pointer: fine)`, as `Button`'s).

## 1.77.0 — 2026-11-18

A minor release for thinginator's dashboard pages: a page
strip with more pages than it shows says so with a chevron. Additive; no
backend-kit change.

### Added

- v2 `PageTabs`: a side of the strip that hides tabs shows a chevron
  button, "Previous pages" or "More pages", over a gradient of the canvas's
  colour (`--ik-page-tabs-backdrop`, default `--color-surface-0`). A click
  or a tap moves the strip by about its width, so the tab cut at that side
  stays in view (at once under `prefers-reduced-motion`). Hit 40px wide, 44px
  square on a touch screen, without the strip growing; out of the Tab order
  (the tablist's arrow keys move along it). The chevrons update on scroll,
  resize and a change of tabs, leave the open tab's underline and the
  `tools` uncovered, and step aside while a tab is dragged. The open tab is
  brought into view clear of a chevron. Before, only a 24px fade said there
  were more pages, hard to see on a phone.

## 1.76.1 — 2026-11-18

A patch release for thinginator's dashboard in Customize: a
card taken out of its list and held back where it was goes back there. No
API change; no backend-kit change.

### Fixed

- `useReorderLists` looks for the dragged item's own list where it was when
  the drag began, moved only by the scroll of the page and of the boxes
  around it (up to a fixed one, a modal dialog or a sheet, which the
  page's scroll does not move). It was moved by wherever its container had
  gone, so a list above that grew to make room for the slot, pushing the
  own list down, or an application moving the emptied list aside, took the
  item's place with it. Held back where it was, the item stayed in the
  other list and a drop there moved it.

## 1.76.0 — 2026-11-18

A minor release for thinginator's dashboard pages: Add page
is a + alone, "Add page" in its tooltip. Additive; no backend-kit change.

### Added

- v2 `ActionMenu` `title`: the trigger button's tooltip (a + or ⋮ alone
  says nothing in words). Before, a `title` given to an `ActionMenu` fell
  through to its wrapper, which also holds the menu, so every row of the
  open menu showed that tooltip too. With words on the button, `title`
  replaces the whole label a cut one shows there, one given after mount
  (late-loaded words, `busy ? 'Exporting…' : ''`) too.

### Fixed

- `v-cut-title` turned off takes away only a tooltip it set itself, not a
  `title` the element was given meanwhile.

## 1.75.2 — 2026-11-17

A patch release for thinginator's dashboard in Customize:
lists laid out one under another, as its cards across the row are. No API
change; no backend-kit change.

### Fixed

- `useReorderLists` finds the list under a dragged item by the other
  lists' boxes as they are now, not as large as they were when the drag
  began, moved by the page's scroll. An application that closes the
  dragged item's place while another list takes it (the lists below come
  up), or grows a list to make room for the slot, has its lists measured as
  they are drawn. The item's own list is still measured as it was, moved by
  the scroll, so held where it was, the item goes back. Before, the item
  held still over the list below its own went back and forth between the
  two at each frame.
- A list of one item, or none, takes the gap between two of its items from
  its own row gap when it lays them out as a grid or a flex box, instead of
  the dragged item's list's (none for an item alone in its list): a card
  dragged in above a list's only card goes that gap above it, not right on
  it.

## 1.75.1 — 2026-11-17

A patch release for thinginator's dashboards: a page strip
with long page names. No API change; no backend-kit change.

### Fixed

- `PageTabs` with tabs longer than the row: the open tab is brought into
  view as the strip appears, whenever another one opens (a click, ←, →,
  Home, End or the application) and when the strip grows narrower (the
  `#tools` appearing), clear of the edge; a tab reached by the keyboard
  while partly in view scrolls wholly into view. A plain mouse wheel
  over the strip scrolls it sideways (a trackpad, Shift+wheel and a swipe
  already did), and a side with tabs out of view fades out. Before, a
  mouse could not reach the tabs past the row's end at all.
- A tab's name is cut with an ellipsis at `--ik-page-tabs-tab-max-width`
  (15rem), so one long name no longer takes the whole strip; the whole
  name stays the tab's accessible name and is the `title` of a tab whose
  name is cut. The strip re-measures when its tabs change width (the
  fonts swapping in, an icon, the `#tab` slot) and brings the open tab
  back as a face finishes loading, unless the user has moved the strip
  since (a wheel, a swipe, a drag), which a face loading later leaves.
- A dragged tab's slot (the dashed frame where it will land), a focus ring
  and the open tab's underline are drawn whole at either end of the strip:
  it clips what it scrolls, and drew them flush with its edge, a pixel cut
  off, and the underline a pixel taller than the strip (which so scrolled
  up and down by a pixel).

### Changed

- The `#tools` (Add page, the page's ⋮) stand right after the last tab, as
  a browser's new-tab button, instead of at the row's end; with more tabs
  than the row holds they stay beside the strip while it scrolls. On a
  touch screen (`pointer: coarse`) a tool button is hit at least 44px
  square (it reaches past its edges, 6px for a 32px one), 12px apart
  and 6px after the last tab, so no reach takes a piece of another.

## 1.75.0 — 2026-11-17

A minor release for thinginator's Settings. Additive: no
change for an application that does not use it. No backend-kit change.

### Added

- `navIcons.notifications` (and `icons.notifications`): a bell, so a nav
  entry or a Settings section named "Notifications" gets a glyph of its own.
- `settingsSections.notifications`: a Settings section in the Account
  group at `/settings/notifications`, found by "push", "alerts" and
  "devices". The page is the application's own (docs/settings-dialog.md).

## 1.74.1 — 2026-11-17

A patch release for 1.74.0, whose tag was never published (its run stopped
at `npm audit` on GHSA-fc5q-39xc-vjpf, picomatch, a build tool's
dependency). Take this one instead. No backend-kit change.

### Fixed

- `useReorder` reads its `handle` at each press and render again, as before
  1.74.0: given as a getter (thinginator's list rows: a handle on a wide
  screen, the whole row on a phone), it follows the screen. 1.74.0 read it
  once, when the list was made, so a list opened on one width kept that
  width's way of picking a row up after the screen turned.
  `enabled` and `label` are read through at each press too, and a `label`
  getter that returns `undefined` no longer throws on the drop.

### CI

- The publish workflow's `npm audit --audit-level=high` runs through ci-kit's
  `actions/npm-audit` 1.1.0 (`1a84ae5a`), which applies the kit's dated
  advisory exceptions. GHSA-fc5q-39xc-vjpf (picomatch ≤ 4.0.7, no patched
  release, reached only through Vite, vue-tsc, vue-router's macros and other
  build tools) is excepted there until 2026-12-17; every other advisory at
  High or above still fails, and so does the exception once it expires. No
  package change.

## 1.74.0 — 2026-11-17

A minor release for thinginator's Dashboard v2: cards dragged
between the dashboard's columns, and its pages as tabs. Additive: no
existing export changes behaviour. No backend-kit change.

### Added

- `useReorderLists` (with `ReorderLists`, `ReorderListsOptions`,
  `ReorderPlace`): `useReorder` over several containers an item also goes
  between. Held over another list, the item makes room there and its own
  list closes the gap; the slot shows where it lands, as wide as that
  list's items (an empty list: its content), after the last item too.
  The list under the pointer is one spanning it across, the nearest from
  above or below, so a phone's stacked columns work. `accepts` keeps an
  item out of a list; `move(from, to)` and `listLabel` for the keyboard and
  the screen reader ("Lamp moved to Side, position 2 of 3"). `useReorder`
  is now the same engine with one list; its API and behaviour are
  unchanged (its 18 browser tests pass as they were).
- `PageTabs` (with `PageTab`): a dashboard's pages as a tablist under its
  header (arrows, Home, End; wraps), not drawn for one tab unless
  `showSingle`, with `#tools` for an editing mode, grouped tabs with a
  divider and an icon (shared pages, then a member's own), sideways scroll,
  and `reorderable` tabs dragged or moved with Alt+arrows within their
  group (`reorder(group, ids)`); a tab held at the strip's left or right
  edge scrolls it sideways, as a list's edge scrolls the page (a list laid
  out in a row only: a column of rows in a table that scrolls sideways
  never scrolls sideways). The tablist
  carries the name (`ariaLabel`); the strip is no landmark. Extracted from
  dashinator3000's two app-local strips.

## 1.73.3 — 2026-11-17

A patch release for thinginator's Account settings. No
backend-kit change.

### Fixed

- `PushNotificationsRow` is a `SettingsRow` with a switch, not a
  `ToggleField`: in a `SettingsGroup` (Account → Profile) it had a faint
  surface and a frame of its own that the rows around it do not. It is now
  one of the rows, its name on their inset and its switch at their end. The
  note still describes the switch; "Send a test" stands under the note.
- An `InlineNotice` among a card's or a settings group's rows stood from
  one side of the frame to the other; it is now on the rows' text inset, from
  their text to their controls' end.

## 1.73.2 — 2026-11-17

A patch release for thinginator's dashboard on a phone. No
backend-kit change.

### Fixed

- A v2 `Row` pressed on a phone, held, then dragged into a scroll stayed
  lit after the scroll (the dashboard's "Warranties ending"): a touch screen
  keeps `:hover` on the element a finger last pressed, and the row's
  underlay was drawn on bare `:hover`. The hover looks of pressable things
  are now drawn only for a pointer that hovers (`(hover: hover) and
  (pointer: fine)`): a `Row`'s underlay and its actions, the add row's
  dashed `RowTile`, a `CardEmpty` add line, a table row's `ik-row-action`
  at full strength, an `AppNav` row, the `AppScaffold` account block, and
  the settings lists' Select, Reset and "Unused 90+ days". A keyboard's
  focus lights them as before, and a mouse still does. Every device without
  that pointer (a touch screen, and now also one whose pointer hovers but is
  coarse: a stylus, a remote) gets the always-shown actions and the stronger
  ⋮ that a touch screen had (`@media not ((hover: hover) and (pointer:
  fine))`), so none is left with neither.

## 1.73.1 — 2026-11-17

A patch release for thinginator's Move. No backend-kit change.

### Fixed

- v2 `icons.move` draws Lucide's `folder-input`, a folder with an arrow
  going in: "put it into another place". The two arrows it drew before read
  as a swap and were the drawing of `transactions` and `trades`. Only the
  drawing changes; the name and its box are as before.

## 1.73.0 — 2026-11-16

A minor release for thinginator's Things table: with several
`sort:` terms every sorted column shows its arrow. No backend-kit change.

### Added

- v2 `DataTable` `thenBy`: the sorts after `sort` that order its ties,
  first one first. Each of their headers shows its arrow, fainter than the
  first sort's (3.4:1 over the header, past WCAG's 3:1) and turned its own
  way, and its button tells a screen reader "then by, descending"
  (`aria-description`, `thenByLabel(direction)` for another language); `aria-sort` stays on the first sort's header
  alone. An entry for `sort`'s own column is ignored. A press on one asks
  for its `firstDirection` like any other header. Without `thenBy` a table
  looks as before.

## 1.72.0 — 2026-11-16

A minor release for thinginator's public list: its dialog's
"Buy at <site> ↗" is a kit button. No backend-kit change.

### Added

- v2 `Button` `href`: a link to an address outside the router in the
  button's look (thinginator's "Buy at <site> ↗" on a public list), where
  `to` only takes a route. `newTab` opens it in a new tab, always with
  `rel="noopener noreferrer"`; `nofollow` adds `nofollow`. Disabled or
  loading it has no address and no Tab stop. The kit does not judge the
  address: an application passes only one it checked.

## 1.71.0 — 2026-11-16

A minor release for the selection bar's variant B, adopted by
thinginator. No backend-kit change.

### Changed

- v2 `SelectionBar` (variant B): on a desktop one row as wide as
  what it holds, centred in its column and at most the column less 24px a
  side, no longer a 760px slab: the count and Select all, a rule, the
  `#actions` borderless with icon and word, a `tone="danger"` action red at
  rest after a rule of its own, a rule, and ✕ in place of the Done word (still
  named `doneLabel`, "Done", and still the `done` event). A column too narrow
  for the one row stacks it as on a phone, never a wrapped row with a rule
  left hanging. The count keeps the room of `countText(9999)` and Select all
  the room of Clear (and `loadedOf` of four-digit numbers), so nothing moves
  between 1 and 1234 selected; the room is generated content, not the bar's
  text or a button's name. On a phone the icon-over-word grid stays, 6px
  between columns, each at least as wide as its longest word (a label of
  several words on two lines, the icons on one line), so six actions on a
  390px phone cut or split no word (#255); when they cannot all fit so, the
  widest labels break their words inside their own buttons, widest first and
  only as many as it takes for each broken word to fit in at most three lines
  (on a narrow phone with long words, as in Ukrainian, that can include
  ordinary ones); the bound holds for up to six actions, a seventh can push a
  long word past three lines below about 360px; ✕ beside the count. A
  focused button in the bar has its ring at 70% of its colour (3:1 on the
  raised surface). No API change: apps keep passing small Buttons in
  `#actions`, marking Delete with `tone="danger"`.
- v2 `SelectionBar`: ✕ has no words, only its name: a test that finds Done
  by its text finds it by role and name now (`aria-label="Done"`).
- v2 `FilterToolbar`: the funnel alone is 18px (was 16) and its count a
  14px badge (was 16) in tabular figures, on the funnel's top right corner,
  1px inside the button's: it covers the funnel's corner only, not its
  middle, and stays inside the button with two digits too.
- v2 `FilterToolbar`: opening Filters puts focus on the panel itself (the
  popover, named "Filters", or the phone's sheet), not on its first field,
  and draws no ring. A clicked Filters lit the first field with the
  keyboard's ring: a field one types into (a `ComboBox`, cookinator's and
  thinginator's Class) is `:focus-visible` on a script's focus as well, so
  the 1.61.0 fix, which covered only a sheet opened by a finger, never
  reached the desktop popover. Tab goes to the first field, Escape closes
  the panel and puts focus back on Filters; after Reset focus goes to the
  panel too. An app's test that expected the first field focused on open
  presses Tab first.

## 1.70.0 — 2026-11-16

A minor release for ui-kit#258 and ui-kit#252 (thinginator's
search help and a viewer's refused save). No backend-kit change.

### Added

- v2 `InfoTip` `width`: the most the tip is wide (a number of pixels or a CSS
  length; 280px by default, never past the screen less 16px), also settable
  as `--ik-info-tip-max-width` from an application's CSS. A reference card of
  examples no longer needs an override of the kit's private class (#258).
- v2 `InfoTip`: a tip capped by its room scrolls with a sign of it, its cut
  edge fading into the surface (the bottom while there is more below, the
  top once scrolled), so the last visible line does not read as cut off
  (#258).
- `isWorkspaceRoleRefusal` and `ROLE_REFUSAL_MESSAGE`: a request the user's
  workspace role refuses (403, backend-kit's `workspace_read_only` or
  `workspace_role_invalid`) reads "Your role in this workspace does not allow
  this." in `requestFailureMessage`, on every kit page too; `roleRefusal`
  replaces it (an application whose only such refusal is a viewer's change
  may say so). The code does not name the needed role (an editor at an
  owner-only route gets it as well), so the kit's words do not either (#252).

## 1.69.0 — 2026-11-16

A minor release: moving to
another workspace happens in place, and a workspace invite opened signed
in is a small dialog over the app. No backend-kit change.

### Added

- Workspace scope: `AppScaffold`'s `activeWorkspace` is the scope of the
  pages. When it changes the `PageRouterView` page and a `SettingsDialog`'s
  screen mount again and load the new workspace's data, while the shell, an
  open dialog and its animation stay (creating or deleting a
  workspace froze its animation, the app reloaded the page to switch).
  `WorkspaceScoped` draws its slot anew the same way; a component under the
  scaffold reads `useWorkspaceScope()` (it is provided by the scaffold, not
  app-wide: a Pinia store gets `''`, so a component hands it the value);
  `provideWorkspaceScope()` sets one outside a scaffold. An application that
  reloaded the page to switch drops it: route first (closing a dialog, e.g.
  to `/`), then set the active workspace, so a closing `SettingsDialog`
  goes out as it was.
- v2 `JoinWorkspaceDialog`: a workspace invite's link as a narrow dialog over
  the page (make the link a `modalRoute`): "Join <workspace> as <role>?"
  with who invited, Decline and Accept (`accept`); `member` offers
  "Open <workspace>" (`open`: switch, nothing to join);
  `unavailable` (expired, revoked or used) says so with a single Close;
  `loading` while the invite is read. `busy` and `error` for the join.

## 1.68.0 — 2026-11-15

A minor release. The browser half of
backend-kit 1.12.0. Lists and controls: a multiselect bar of its own
(`SelectionBar`), a sort direction as one arrow, an icon-only Filters
button, a press on every Button, round buttons, and `DataTable` rows a
reorder can tell ("position N of M") and pick. Settings: the invites'
lifetime and revoked state as the server has them, a token quick start
that works as shown, and no password to create an API token. Look changes:
the Filters button, the Button press, and a phone's floating `PageAction`
stepping aside while a `SelectionBar` stands. Upgrade backend-kit to 1.12
in the same change (token create without a password; `GET /tokens/whoami`).

### Added

- v2 `Button` and `ActionMenu` `shape="round"`: a full radius at any size,
  so a ⋮ on a round disc has a round hover, press and focus ring
  (thinginator's list cards set an undocumented token for it).
- v2 `SelectionBar`: the bar of a list while rows are picked, a raised
  surface of its own inset from its column and fixed to the window's bottom
  however short the list (the bar blended into the page and rode up
  with a short list). In a `PageShell` the phone's floating `PageAction`
  steps aside while it stands, instead of lying under it.
- v2 `SortDirectionButton`: a sort's direction as one ↑/↓ arrow named
  "Sort ascending" / "Sort descending", instead of an Asc/Desc pair.
- v2 `DataTable` `rowAttrs(row, index)` on each `<tr>` (`useReorder`'s
  `item(index)`: a Table view's move is told "position 3 of 12"), and
  `selection` (a `useRowSelection`): a checkbox column first, a Shift-click
  the run, the header's box all; held at the left edge with the first
  column (`--ik-data-table-check-width`, 36px, on the table).
- v2 `useRowSelection(found, shown, canPick, { total })`: `partial` and
  `loadedOf` ("8 loaded of 214") while the server finds more than is loaded.
- v2 `useSelectionMode(..., { checkSelector })`: an application's own check
  cell; by default the settings lists', `DataTable`'s and any
  `[data-selection-check]` (`SELECTION_CHECK_SELECTOR`).
- v2 `useConfirmAction({ body })`: rich words (a list, bold names) in the
  dialog in `content`'s place; `content` stays the plain text. The dialog is
  described by its words (`aria-describedby`).
- v2 `InlineNotice` `reveal` and `revealElement`: a failed save is scrolled
  into view and focused (docs/v2.md, "A failed save"); the kit's Create
  token, Generate invite and Change password dialogs reveal their errors.
- v2 `FilterToolbar` `filterButton` (`icon` | `label`) and `activeCountText`.
- v2 `SettingsInvitesPage` `settings` (backend-kit's `GET /invites/settings`,
  `createKitRoutes(...).inviteSettings`): read as the page opens and each
  time "+ New invite" opens, so the Generate dialog starts on the admin's
  "Invites expire after" ("it doesn't seem to work": an application
  that read it once kept the old value), offers nothing past the server's
  maximum, and an account the server refuses gets no "+ New invite".
- v2 `TokenRevealModal` `whoamiPath` and a Copy for the quick start's command.
- `InviteListItem.revoked_at` / `KitInvite.revoked_at` (backend-kit 1.12).

### Changed

- v2 `FilterToolbar`: the Filters button is a quiet funnel alone by default,
  named "Filters" ("Filters, 2 active" while set, its title the same), the
  count in a badge on its corner; `filterButton="label"` keeps the framed
  button with the word.
- v2 `Button`: every look and tone shows a press: a firmer fill and frame
  than its hover (the soft and the red soft and quiet ones had none, and a
  primary's was hidden under its hover) and a sink to 97%, without the
  movement under reduced motion.
- v2 `SettingsInvitesPage`: a revoked invite reads "revoked" (its status,
  title and details), and an expired invite deleted afterwards leaves the
  list; before, both showed in All as "expired today".
- The token quick start (v2 `TokenRevealModal` and the root's) is a command
  that works as shown: `curl -H "X-API-Token: <the new token>"
  <origin>/api/tokens/whoami` (backend-kit 1.12) instead of `/api/example`,
  which no backend had.
- v2 `GenerateInviteModal` takes a `defaultExpiry` that arrives after it
  opened, while the user has not picked another.
- v2 `AdminInviteSettings` (Settings → Registration): "Admins only" first and
  said to be the default (backend-kit 1.12); "Invites expire after" says what
  it is for.
- Creating an API token asks for no password (an account that signs
  in through OIDC has none). The v1 and v2 `CreateTokenModal`,
  `TokenSettingsPanel` and v2 `SettingsTokensPage` have no current-password
  field and send no `currentPassword`; `requireCurrentPassword` and
  `currentPasswordLabel` are accepted and ignored (deprecated, removed in
  2.0), and `TokenCreatePayload.currentPassword` is deprecated. v2
  `SettingsTokensPage`'s `requireCurrentPassword` defaults to `false` (it
  was `true`), like every other token component's, so an app that never
  set it sends no password either (backend-kit #106). Needs
  backend-kit 1.12 where the application had `token_requires_password` on
  (every inator did): an older backend answers the payload without the
  password with 422. The password change still asks for the current password.

## 1.67.1 — 2026-11-15

A patch release: the slot of a reorder appears under the lifted item.

### Fixed

- v2 `useReorder`: as a drag began, the dashed slot slid in from the
  list's top left corner to the lifted item (thinginator's Cards and Rows):
  it was shown before its place was set, and reading the list's
  layout to set it drew it at the corner first. It is placed before it is
  shown, so it appears at the item's own place from the first frame and
  slides from there as the item goes elsewhere, as before; under reduced
  motion nothing changes.

## 1.67.0 — 2026-11-15

A minor release: one way to drag rows and tiles into another order,
`useReorder`. Nothing changes for an application that does not call it.

### Added

- v2 `useReorder({ container, onMove, enabled?, handle?, label? })`: drag
  the items of a list or a grid (each bound with `v-bind="reorder.item(index)"`)
  into another order, on pointer events rather than the browser's drag and
  drop, which carried a link's text or a stray image, showed no slot and
  had no touch. The item is lifted under the pointer (raised, a shadow, the
  same for a row and a tile: a copy fixed to the screen with the item's own
  look, so a `Card`, which clips what overflows it, does not cut it; the item
  keeps its place unseen), a dashed slot in the brand shows where it will
  land, the others slide aside in 180ms (at once under
  `prefers-reduced-motion`), and on the drop it settles into the slot and
  the application gets `onMove(from, to)`, to put the order on the screen at
  once and save it after. A mouse or a pen drags after 5px, so a click still
  clicks and a link in the item still goes; the drop is not a click. A
  finger picks the item up after a 350ms press (moving sooner scrolls; such
  an item has `-webkit-touch-callout: none`, so iOS opens no link callout),
  or at once on a `handle` (`.ik-reorder-handle` keeps a finger on it from
  scrolling). A press on a control inside the item (its ⋮, a field, a menu
  it opens) is the control's. Escape or the browser taking the gesture puts
  it back; held at the scroller's edge the page scrolls. While a press may
  become a drag no text is selected and no picture or link is dragged on its
  own. `move(from, to)` is the same move for Move up and Move down, the
  keyboard's way; either kind of move is told to a screen reader in a polite
  live region ("Lens moved to position 3 of 8"). `dragging` and `target`
  say what is held and where it would land. Tokens:
  `--ik-reorder-radius` (the item's corner), `--ik-reorder-lift-background`,
  `--ik-reorder-duration` (the slide, and how long the drop settles before
  `onMove`). A list unmounted while a drop settles is not told of it.
- v2 `setLiftedDragImage(event, element)`: in a `dragstart` of the browser's
  own drag and drop (a drag between two different places, such as a Thing
  into a slot), the browser carries a copy of `element` lifted as
  `useReorder` lifts an item, held where the pointer took it.

## 1.66.2 — 2026-11-15

A patch release: a card's last row keeps its half step from the card's
edge when an `AutoLoadMore` follows it.

### Fixed

- v2 `CardRows`: an `AutoLoadMore` after the rows with nothing to show
  (the last page is in; its sentinel takes no room) no longer counts as
  content after them, so the rows keep their half step at the card's end
  and the last row's hover underlay no longer touches the card's bottom
  edge (thinginator's Inside card out of edit mode). One that shows
  something (loading, an error, Load more) is kept the same half step
  below the last row. The rule still weighs two classes.

## 1.66.1 — 2026-11-15

A patch release: Change password's fields are one control tall again.

### Fixed

- v2 `SettingsRow`: what it does to its own field (280px wide at the row's
  end; on a phone, under the label as wide as the row) is no longer done to
  a field in a dialog a button in the row opens. A `Modal` is a `<dialog>`
  in its button's DOM, so since 1.64.0 Account's Change password
  (`PasswordChangeButton` in a row) drew each password as a 280px-tall box
  and the dialog scrolled; on a phone the row also put its button under the
  label as if it held a field. The row's field is the control slot's child,
  or its grandchild in a wrapper (a form with a Save beside it), never one
  in a `<dialog>` or a popover. Every other kit host a dialog opens from (a
  row's trailing, a card's actions, a page header, a toolbar, a list
  section, another dialog) was checked and leaves it as it is.
- v2 `SettingsRow`: a field in a `Field` in the control slot is one control
  tall too. The `Field` is the row's field: 280px at the row's end, the
  row's width when stacked, its control across it (1.64.0 drew the control
  280px tall). A `Field` of radios or of a switch is not a field and keeps
  its own size at the row's end. Each field of a stacked row's small form (`FormStack` of
  `Field`s) is one control tall across the row again, as it was before
  1.64.0.

## 1.66.0 — 2026-11-15

A minor release: a page header's ⋮ and icon buttons are quiet, and the ⋮
stands in the corner. No application change is needed; what an
application sees without asking is the look and the ⋮'s place (see
Upgrading).

### Changed

- v2 `PageHeader`: an icon-only `Button` and an `ActionMenu`'s ⋮ in
  `#actions` are `quiet` by default: no frame or fill at rest, the same
  32px box on the primary action's line, a faint fill under the pointer,
  a firmer one pressed and while the menu is open, the focus ring as
  before. A `variant` given on the button keeps it; a labelled menu stays
  soft; a ⋮ outside a header is unchanged, and so is what a `Modal`,
  `ConfirmDialog`, `PhotoViewer` or `SettingsDialog` declared among the
  actions holds.
- v2 `PageHeader`: a kit `ActionMenu` among the actions is rendered after
  the others, so the ⋮ stands in the corner after the primary action
  wherever it is declared, and Tab reaches it last. Only one at the
  slot's top level: one inside an application's own component, a `v-for`,
  a `<template v-if>` of several actions or a forwarded slot keeps its
  place.
- v2 `Button` `quiet`: filled a little more than under the pointer while
  pressed, and while the menu it opens is open (`aria-haspopup` with
  `aria-expanded="true"`), a row's ⋮ included.

### Upgrading

- Nothing to change. A header ⋮ an application declared before its
  primary action moves after it; one that wants the soft frame back in a
  header passes `variant="soft"`.

## 1.65.0 — 2026-11-15

A minor release: the settings pages say what failed where it failed, ask
for what the server wants, and focus has somewhere to go when a row's card
goes with it. Additive: every existing prop keeps its meaning; Account's
token switch is the one thing an application sees without asking (see
Upgrading).

### Added

- v2 `SettingsTokensPage` `requireCurrentPassword` (and
  `currentPasswordLabel`): the kit's own Create dialog asks for the current
  password and sends it as `currentPassword`. On by default, as
  backend-kit's `token_requires_password` is (a backend that opted out
  ignores the field; pass `false` there to hide it). An application's own
  dialog behind `onCreate` is no longer needed for that.
- v2 `SettingsTokensPage`, `SettingsInvitesPage`: a list that could not load
  says so in an error `InlineNotice` with Try again where the rows would be,
  from the manager's `loadError`, instead of "No active tokens"; a refused
  create is said in its dialog, which stays open with what was typed
  (`createError`); a refused revoke stays a toast, the row kept.
  `CreateTokenModal` and `GenerateInviteModal` take that `error`.
- v2 `SettingsAccountPage`: the password dialog offers "Also revoke all API
  tokens", off until ticked, sent as `revoke_api_tokens`
  (`offerTokenRevocation`, true by default); `passwordChanged` carries
  `{ revokedApiTokens }`; `revokesTokens` (a backend that revokes them on
  every change: no switch, the dialog says so) is passed through.
- v2 `SettingsGeneralPage` `leaveConsequences`: sentences the Leave question
  says after its own ("API tokens that act in Home stop working.").

### Fixed

- v2 dialogs (`Modal`, `ConfirmDialog`, every `useDialog`): a row deleted
  from its ⋮ whose card goes with it (a card drawn only while it has rows)
  no longer drops focus to the page's body: it goes to the nearest heading
  still there of what held the row, the section's over that card, not a
  card's beside it.
- The same fallback knows the kit's own rows: a `Row` (and so `TokenList`'s
  and `InviteList`'s rows), with a table's `tr` and the credential rows,
  hands focus to the row in its place without the application marking it
  `data-row-id`. An application's own row element marked `data-row-id`
  works as before.

### Upgrading

- An application on `SettingsAccountPage` with `password` shows the token
  switch now; one without API tokens passes `:offer-token-revocation="false"`.
  An application on `SettingsTokensPage` gets the password field in the
  kit's dialog; one whose backend set `token_requires_password=False`
  passes `:require-current-password="false"`. Thinginator is the only one
  on either page today and wants both.
- An application that drew its own load notice over `SettingsTokensPage` /
  `SettingsInvitesPage`, toasted their `createError`, or opened its own
  token dialog only to ask for the password drops it.
- `data-row-id` on a kit `Row` can go; keep it on an application's own row
  element.

## 1.64.1 — 2026-11-15

A patch release: a long workspace name is cut, not scrolled sideways.

### Fixed

- v2 `SettingsDialog`'s workspace switcher: a name of one long unbroken
  word (Name takes 80 characters) no longer widens its menu past the panel
  into a horizontal scrollbar that does not work. The name is cut with an
  ellipsis on the switcher and on its row, the avatar and the check keep
  their size, and the tooltip says it whole (the accessible name was and is
  the whole name). The menu hangs from the switcher's left end, as wide as
  the switcher at the least and `min(360px, 100vw - 32px)` at the most; on a
  phone the sheet fits the screen. The phone's index no longer grows past
  the screen with such a name either: the dialog's body is one column no
  wider than its pane.
- v2 `ActionMenu` (and the account menu, `AppAccount`): a label too long
  for the menu is cut with an ellipsis instead of widening the menu's one
  column past its panel, and says itself whole in a tooltip; so does a cut
  `label` on the button. `align="start"` hangs the menu from the button's
  left end. `--ik-action-menu-trigger-width` on the open menu is its
  button's width.
- v2 `AppAccount`: the sidebar's block with a name cut short says it whole
  in its tooltip, as the collapsed block does.
- v2 `SettingsGroup`: its title is a label, one line cut with an ellipsis
  and whole in a tooltip (General's heading is the workspace's name). Its
  description, a `SettingsRow`'s and `SettingsPageHead`'s ("Who can see and
  change {name}.") are prose and wrap a long word anywhere.

## 1.64.0 — 2026-11-15

Settings as one grouped dialog over the kit's own pages: Account,
Workspace and Instance groups, flat URLs, and the settings lists for tokens,
invites, members and users, with what a row may do decided by the server.

### Added

- v2 `SettingsDialog` groups: a section's `group` (`account`, `workspace`,
  `instance`, or the application's own, named by the dialog's `groups`)
  draws the nav in groups, a small-capitals heading over each, on a desktop
  and in a phone's index; with no grouped section the nav is the flat list
  it was. The Workspace group carries a switcher (`workspaces`,
  `activeWorkspace`, `workspaceActions`, `select-workspace`).
  `settingsSections` are the kit's pages (account, tokens, invites,
  general, members, users, registration), each at one flat URL. Every row
  of the grouped nav has an 18px icon place in one column with the
  switcher's avatar; `navIcons` `general`, `members` (one concept with
  `people`), `users` and `registration`.
- v2 `SettingsDialog` `#actions` and `#description`: what a screen adds
  ("+ Create token") at the end of its header's title line, and a line under
  the title, in the new `SettingsPageHead` (its title line one 32px Button
  tall, so content starts at one place with or without an action); on a
  phone both open the screen's body. `SettingsHeadParts` sends a page's own
  into them.
- v2 settings pages, each over an adapter of the application's routes:
  `SettingsAccountPage` (`#rows`, `#danger`), `SettingsGeneralPage` (Name;
  the application's rows in `#rows` after it; leave and delete; `#danger`;
  a Name the caller may not change says the server's reason under it),
  `SettingsMembersPage` (`SettingsMemberRoutes`; backend-kit's workspace
  roles Owner / Editor / Viewer, `DEFAULT_SETTINGS_ROLES`, a filter per
  role with counts; an application's own through `roles`),
  `SettingsUsersPage` (`AdminUserRoutes`), `SettingsRegistrationPage`,
  `SettingsTokensPage` (a `TokenManager`: Active / Expired / All, `statuses`
  adds Revoked; "Unused 90+ days"; sortable Name and Last used with the
  order in the footer; a row's details; Revoke N / Delete N / Remove N; an
  application's own column `#column`, details `#details`, ⋮ items `menu`,
  create dialog `onCreate`, dead-token delete `remove`) and
  `SettingsInvitesPage` (an `InviteManager`: Active / Expired / Used / All,
  a used one never picked, a hashed code whole in its shape with
  `codePrefix`, `maskCode` for an older shape). `TokenListItem.expires` and
  `InviteListItem.created_by` are read when the server sends them.
- The settings list behind them: search, filters with counts that follow
  the search, sortable heads, 15 rows then 25 more, Select with bulk
  actions (`useSettingsList`, `useRowSelection`, `useSelectionMode`,
  `SettingsListTools`).
- Per-row flags: a member's `can_remove` / `can_change_role`, an account's
  `can_disable` / `can_delete` / `can_change_admin` / `can_reset_password`,
  with `reasons`. `false` switches the action off, says why under it and in
  its tooltip, and keeps the row out of a bulk action; the pages apply no
  role rules of their own. `ActionMenu` items take a `reason`.
- v2 `useAdminUserActions` and `PasswordResetRevealModal`:
  `AdminUsersPanel`'s row menu and its once-shown reset link, for an
  application that draws its own users list; the panel uses them, its
  props, events and look unchanged.
- v2 `SettingsGroupAction`: a group's or a page's one action, small and
  primary.
- v2 `TextInput` / `SearchInput` `size: 'small'` and `Button`
  `size: 'toolbar'`: 30px on an 8px radius, a small `SegmentedPicker`'s
  height, for a list's tools row.
- v2 `SegmentedPicker` segments carry a `count` after the label, in a width
  kept for `countDigits`, so a changing count moves nothing; the radio is
  named "Active, 61".
- v2 `TextInput` with `maxlength` shows its limit: "n / max" from 80% of it
  (always with `counter`) at the right end of its Field's caption line,
  amber at the limit; a refused key pulses it; "Cut to N characters" for 2s
  after a cut paste; announced once at the limit. The form never changes
  size.
- v2 `InviteRevealModal` `shownOnce`: for a server that keeps only the
  code's hash, the warning that this is the only time it is shown; off by
  default.
- v2 `ik-row-action`: a table row's ⋮ as quiet as a `Row`'s actions, muted
  at rest, full under the pointer, with the keyboard in the row, while
  expanded or its menu is open (`--ik-row-actions-rest`,
  `--ik-row-action-touch`).

### Changed

- v2 `SettingsRow`: a text input, Select or ComboBox is one width in every
  row (`--ik-settings-control-width`, 280px) at the row's end, a button its
  own; on a phone under the label, as wide as the row.
  `AdminInviteSettings`' Selects lose their own 180px.
- v2 disabled field controls look disabled: a disabled `TextInput`,
  `Select` or `ComboBox` is sunken (`--color-surface-inset`), its boundary
  fainter, its value in `--color-text-dim`, no focus ring, a not-allowed
  pointer, no chevron (`--ik-control-background-disabled`,
  `--ik-control-boundary-disabled`, `--ik-control-text-disabled`).
- v2 `Modal`: the line over the footer shows only while the body scrolls;
  `ConfirmDialog` has none over its actions; the lines that stay (and the
  `SettingsDialog` phone sheet's under its top bar) are in
  `--color-border`.
- v2 `CreateTokenModal`, `GenerateInviteModal`, `PasswordChangeButton`,
  `RevokeTokenModal`, `RevokeInviteModal`: no "esc to close" / "esc to
  cancel" in the footer; its place shows only the status while busy.
- v2 `CreateTokenModal`: Create is no longer disabled until the form is
  filled; a submit with a missing name or password says so as the field's
  error and sends nothing.
- v2 `SettingsDialog`'s body keeps the scrollbar's room
  (`scrollbar-gutter: stable`), so a screen that grows past the height
  does not narrow.

### Fixed

- v2 `SettingsTokensPage` and `SettingsInvitesPage`: a single row's
  Revoke or Delete question names the row, as Members' does: "Revoke
  deploy-bot?", "Revoke invite for laptop?", an invite with no note by its
  masked code ("Delete invite THING-••••-••••-K7Q2?"). Bulk questions keep
  their counts ("Revoke 3 tokens?").
- v2 dialogs (`Modal`, `ConfirmDialog`, every `useDialog`): focus no longer
  falls to the page's body when the control that opened the dialog is gone
  after it closes (a row deleted from its ⋮): it goes to the same control
  of the row that took its place, else the row before, else the list's
  search box or the screen's heading.
- v2 `ConfirmDialog`: a title or text with one long unbroken word (a URL)
  wraps it instead of pushing the panel sideways.
- v2 `installInputModality`: Escape leaves the input modality as it was,
  so a menu or dialog opened by a pointer and closed with Escape gives the
  focus back to its trigger without a ring.
- v2 `Button`: a disabled danger primary is grey as any disabled primary
  ("Revoke 0" looked live).
- The date-format browser test waits for what it checks instead of a fixed
  50 ms (1 run in 8 failed).

## 1.63.0 — 2026-11-14

Icons by meaning, drawn from Lucide: the first step of moving
the applications off Ionicons.

### Added

- v2 `icons`: every icon an application draws, by what it means — the
  menu entries (`navIcons`), actions (`edit`, `delete`, `move`, `drag`,
  `options`, …), the parts of a record (`photo`, `document`,
  `maintenance`, `warranty`, …) and states (`success`, `info`, `warning`,
  `help`), with `IconName`. Lucide's drawings (ISC, `lucide` bundled into
  the build, so v2 still needs nothing but Vue) at a 1.75 stroke: 1.31px
  at the nav's 18px, the stem of Inter 14/500 beside it. A glyph has no
  width or height of its own, as an Ionicons component had none, so it
  fills the box its context sizes and `<AddOutline />` → `<icons.add />`
  moves nothing (a browser test lays each beside an Ionicons-like `<svg>`
  in a block, a 16px box, a nav-like row and a `Button`). Decorative
  unless it has an `aria-label`.
- v2 `Icon` takes `name` (one of `icons`); the slot still holds any
  `<svg>`.
- `navIcons.sources` (familyinator's Sources: an archive box).
- `lint/biome.json`: Biome's `noRestrictedImports` on icon packages and
  nothing else (scripts only), added to an application's `lint` script
  once it has moved (`biome lint --config-path=node_modules/@inator/ui-kit/lint src tests`,
  after anything the script runs already,
  with `node.run_lint` in its `.ci/app.json`); its `biome.json` stays the
  fleet's. `docs/v2.md` § Icons.

### Changed

- v2 `navIcons` draw Lucide's glyphs (the root's keep Ionicons until the
  last application moves): `storage` is a shelving unit (thinginator's
  Places), `inventory` a box, `places` a map pin, `lists` a list and
  `tasks` a checklist (the two drew alike in Lucide's plain list), the rest
  the nearest Lucide drawing of the same thing. The scaffold's ☰ and a nav
  group's chevron are Lucide's too. No two entries draw alike unless they
  are one concept; the test now compares the rendered shapes, not names.
- The root's `navIcons.storage` comment no longer says thinginator's
  Places draw it (they draw v2's).

## 1.62.1 — 2026-11-14

A patch release: a field is as tall with "optional" or a hint after its
name as without.

### Fixed

- v2 `SettingsRow`: a field (a text input, a Select, a ComboBox) is one
  width in every row (`--ik-settings-control-width`, 280px), at the row's
  end, so a page's fields line up and "UAH · ₴ · Ukrainian Hryvnia" reads
  whole; a button keeps its own width. On a phone a row with a field puts it
  under the label, as wide as the row. `AdminInviteSettings`' Selects lose
  their own 180px.

- v2 dialogs (`Modal`, `ConfirmDialog`, every `useDialog`): focus no longer
  falls to the page's body when the control that opened the dialog is gone
  after it closes (a row deleted from its ⋮, now or after its request): it
  goes to the same control of the row that took its place, else the row
  before, else the list's search box or the screen's heading; a control
  that stays but is switched off (a bulk "Delete 2" now "Delete 0") hands it
  to the next control (Done). Cancel and Escape still give it back to the ⋮.

- v2 `ConfirmDialog` (`useConfirmAction`): a title or text with one long
  unbroken word ("Remove https://…/grafana-deploy from Office?") wraps it,
  whole, instead of pushing the panel sideways into a horizontal scrollbar;
  the × and the buttons stay in place.

- v2 `Field` and the root `FormField`: the smaller "optional" or hint
  after a caption sits on a line of 1. It took the caption's line-height,
  and at a fractional pixel ratio (Windows at 125%, or 150% browser zoom
  on it: 1.25 and 1.875) Chromium's font metrics, rounded to device
  pixels, set its line 0.2px out of the caption's, so the field grew by
  that much. thinginator's maintenance form swaps "Due on · optional" for
  "Done on" when its State changes, and Cost, Currency, Cancel and Save
  moved by a pixel each time. The dialog's width was never the
  cause: a Modal's panel is its size's width whatever it holds. The
  browser tests can now open a page on a Chromium started at a scale
  (`openDistPage(html, { scale })`): Playwright's `deviceScaleFactor` only
  emulates the ratio and lays out as at 1.

## 1.62.0 — 2026-11-14

A minor release: a nav icon for storage places, rooms and boxes.

### Added

- `navIcons.storage`, from the root and from v2 alike: `ArchiveOutline`
  (a box with its lid), for the rooms and boxes things are kept in.
  thinginator's Places pass it (`menuItem('Places', '/places',
  navIcons.storage)`); `navIcons.places` stays the map pin
  (`LocationOutline`), right for familyinator's places on a map.
  No other entry draws the box; Things keep `CubeOutline` (`inventory`).

## 1.61.0 — 2026-11-14

A minor release: Ctrl/⌘+Enter submits a form or a dialog, the desktop
sidebar folds and unfolds with a short animation, no two `navIcons`
entries look alike unless they name one concept, and two fixes: a filter
sheet under a finger and the SettingsDialog's search.

### Added

- Ctrl+Enter (⌘+Enter on a Mac) anywhere in a form or a dialog does what
  its main button does: the form's own submit button (inside it or tied
  to it by `form=`; never a danger one), else the dialog's primary footer
  button (never a danger one), else the form; from a text
  area too, where Shift+Enter stays a new line. A disabled or busy button
  does nothing. AppScaffold, AppLayout and the auth pages install it;
  a frame of an application's own calls `installSubmitShortcut()` from
  `@inator/ui-kit/v2` (`submitShortcutAction(element)` says what it would
  do).
- `navIcons.places` (a map pin), for a Places entry that until now borrowed
  `home`, the Dashboard's house.

### Changed

- The desktop sidebar (the nav and the account block) folds and unfolds
  over 180ms instead of jumping; at once under `prefers-reduced-motion`.
- `navIcons` entries that named different things and shared a drawing now
  each have their own: `accounts` (a person in a circle; `people` keeps
  the group), `invites` (a ticket; `mail` keeps the envelope), `farm` (a
  leaf; `workspaces` keeps the layers), `lists` (stacked cards; `tasks`
  keeps the list), `watchlist` (an eye), `reviews` (a star; `logs` keeps
  the document). An application using one of these names gets the new
  drawing on upgrade. Names for one concept share a drawing on purpose and
  are listed in `navIconSynonyms`: `dashboard`/`home`, `add`/`newWorkspace`,
  `envelopes`/`wallets`, `library`/`movies`, `trades`/`transactions`, and in
  v2 `settings`/`preferences`, `profile`/`account`, `secrets`/`tokens`.

### Fixed

- A filter sheet opened by a finger (a coarse pointer) puts focus on the
  sheet, not its first field, so no keyboard comes up over the filters; a
  mouse, in a narrow window too, still starts in the first field.
- The v2 SettingsDialog's search lines up with the title and the section
  rows under it; it sat 2px to the right of them, on a desktop and on a
  phone.

## 1.60.1 — 2026-11-14

A patch release: a dialog asked for again just as its leave ended went
away anyway, and the kit's timing tests stop failing on a busy CI runner
(one or two reruns on almost every release).

### Fixed

- v2 `Modal` and `ConfirmDialog` (`useDialog`): a dialog opened again in
  the task its 220ms leave closes it in stays open. The leave's own
  `close()` queues a `close` event; arriving with the dialog up again, it
  was taken for the browser closing it, and a clean dialog was dismissed.
  An application that opens a dialog again as the last one finishes going
  out saw it vanish; CI saw it as "the reopen held" failing under load.

### Changed

- Tests only: the tests that caught a transition or a timer with a fixed
  wait from Node, which a round trip on a loaded runner outlasts, now run
  the ActionMenu flyout's timers on the page's paused clock, slow the
  page's animations down while they catch the Select's fade and the
  SegmentedPicker's slide (`slowMotion`), read a dialog's opening and its
  transitions on the page in the frame they start, check that an Escape
  meant to land inside a transition did, and wait for a state rather than a
  time (`until`; `settled` waits until no transition runs) where they need
  it reached; the toasts' durations run on node:test's mock timers. Each
  still fails when what it guards breaks.

## 1.60.0 — 2026-11-14

A minor release: an icon for a Lists menu entry, for thinginator's Lists
page (saved searches and hand-picked lists of Things).

### Added

- `navIcons.lists` (`ListOutline`), from the root and from v2 alike:
  `menuItem('Lists', '/lists')` finds it by its key or its label, as the
  other entries do.

## 1.59.0 — 2026-11-14

A minor release: a table and its column picker, for thinginator's Things
table (a Table view beside Rows and Cards, columns from class
fields, sorted on the server, the name held while it scrolls sideways).

### Added

- v2 `DataTable`: rows under a header of named columns. A `sortable`
  header is a button that emits `update:sort` (the column's
  `firstDirection` first, then the other way) and carries `aria-sort`; an
  empty cell shows "—" (`emptyMark`), the `cell` slot draws the others.
  Wider than its box it scrolls sideways inside it with the first column
  held at the left edge (`stickyFirst`), at a desktop's width and a
  phone's alike; only then is its region a Tab stop.
- v2 `ColumnPicker`: a "Columns" pill (`SelectChip`'s pill) whose panel lists the shown columns
  with Move up, Move down and Remove (a `locked` one stays), and the
  others under their `group`, found by a search; each change emits the
  whole new order.

## 1.58.0 — 2026-11-13

A minor release: the frontend of backend-kit 1.10.0's admin panel, hashed
invites and registration modes (invites `THING-XXXX-XXXX-XXXX`,
hashed at rest; an admin panel in Settings; the first account the admin,
by `BOOTSTRAP_CODE`). 1.56.0 is skipped: it was held for this release, and
1.57.0 came out first, so `latest` never moves back to an older number.

### Added

- `createKitRoutes(api)` gains `admin` (`users`, `disable`, `enable`,
  `setAdmin`, `passwordReset`, `remove`, `settings`, `updateSettings`: the
  `/admin` routes), `inviteSettings` (`GET /invites/settings`),
  `registration` (`GET /auth/registration`) and `resetPassword`
  (`POST /auth/password-reset`), with their types (`KitAdminUser`,
  `KitAdminSettings`, `KitInviteSettings`, `KitPasswordReset`,
  `KitRegistration`). The admin routes need a client with `patch()`, which
  the kit's `ApiClient` has.
- v2 `AdminUsersPanel`: Settings → Admin → Users. A row per account
  ("joined · last seen", admin and disabled chips) with a ⋮ to make or
  remove an admin, reset a password (a one-time code shown once, as a link
  to `resetPath` on `baseUrl`), disable, enable, and delete with
  `canDelete`. Disabling, deleting and removing your own admin role ask
  first; the caller's own row has no disable or delete; a refusal (the last
  admin, an account that owns data) is a toast with the server's words.
- v2 `AdminInviteSettings`: the registration mode (invite only, open,
  closed), who may create invites (everyone, admins) and a new invite's
  default lifetime, saved on change; the lifetimes stop at the server's
  maximum.
- v2 `ResetPasswordPage`: the page a reset link opens. The code from the
  link leaves the address bar once read; a used or expired code and a weak
  password each say so.
- v2 `SignUpPage` `registration` (`createKitRoutes(api).registration`): open
  registration drops the invite field, a closed instance shows `closedText`
  instead of the form, an invite instance shows its own prefix in the
  placeholder, and with no account yet the field is the setup code
  (`BOOTSTRAP_CODE`) and the page says the account becomes the admin.
  Without `registration`, or while it fails, the page asks for an invite as
  before. `SignUpForm` gains `showInvite` (the focus goes on to the username
  when the invite field goes), `inviteLabel` and `badInviteMessage`; `registrationError` reads `bootstrap_code_invalid` as
  a wrong code.

### Changed

- Invites of a table that keeps only hashes (backend-kit
  `InviteCodeHintMixin`): `createKitRoutes(...).invites` lists them with
  `code: ''`, `id` and `hint`, and revokes them by id
  (`DELETE /invites/by-id/{id}`); the reveal after New invite still carries
  the code, once. `InviteList` shows such a row as `<codePrefix>-••••-••••-K7Q2`
  without Copy, and `RevokeInviteModal` names it by its last four
  characters. `useInviteManager` keys invites by `id` when they have one.
  Plaintext invites are unchanged. `InviteSettingsPanel` passes `codePrefix`
  through.
- v2 `InviteSettingsPanel` `inviteSettings` (`createKitRoutes(api).inviteSettings`,
  `GET /invites/settings`): New invite only with `can_create`, the admin's
  default lifetime preselected and the lifetimes within the server's maximum.
  The dialog always sends a lifetime, so without it the admin's default never
  reaches an invite made there.

## 1.57.0 — 2026-11-13

A minor release: in the account menu Sign out stood right under
Settings, one press away by a slip.

### Changed

- The v2 `AppScaffold`'s account menu (`AppAccount`): Sign out (`__logout`)
  is a group of its own, under the same line as the one between the
  workspaces and Settings (and over one, when an entry follows it). Where
  the application already drew a line there, it is the one line; a line at
  the start or the end of the entries, or two in a row, is drawn once, in a
  menu without `__logout` too; otherwise such a menu is as before. Every
  application with an account gets it on the repin; nothing to change in
  its code.

## 1.55.0 — 2026-11-13

A minor release: in thinginator's account menu "New workspace" and
"Manage workspaces" had no glyph and their words stood left of Settings'
and Sign out's.

### Added

- `navIcons.newWorkspace` (a +) in the root's and v2's maps, and
  `navIcons.workspaces` (layers, v2's already) in the root's: the account
  menu's "New workspace" and "Manage workspaces".

### Fixed

- `ActionMenu` and the v2 `AppScaffold`'s account menu: when one row has a
  glyph, a row without one keeps its place empty, so every row's words
  stand in one column. A menu with no glyphs is as before.

## 1.54.0 — 2026-11-13

A minor release: thinginator's Things search becomes a query language, and
its field needs highlighting and suggestions the kit's search does not draw.

### Added

- `FilterToolbar` (v2): a `#search` slot. The application's own search
  control stands where the `SearchInput` does, before the Filters button,
  stretched across the same width (flexible from 200px; a plain `<input>`
  fills it too); `v-model:search` and the search props then go unused.
  Without the slot nothing changes.

## 1.53.1 — 2026-11-13

A patch release: an avatar's initials sat a little left of the
middle.

### Fixed

- `EntityAvatar` (the root's and v2): the initials stand in the middle of
  the frame. They were tracked .02em apart, and Chromium sets that space
  after the last letter too, so the letters sat about a quarter of a pixel
  left of the middle ("KI" in thinginator's rows looked pushed left, and
  centred once zoomed in). They are untracked now and stand where
  the browser centres the same letters in a box of the same size, at pixel
  ratios 1, 1.25, 1.5 and 2; they stood 0.24-0.28px left of that on
  average, up to half a pixel in one avatar.

## 1.53.0 — 2026-11-13

A minor release: settings as a dialog over the page, as Claude's
(thinginator's settings and workspaces first). It is a routed dialog: every
screen is a URL, so a reload, a deep link and the browser's back work.

### Added

- `SettingsDialog` (v2): the application's settings on a modal route
  (`/settings/<section>/<sub>`) over the page the user is on. A desktop: a
  900×680 card with the sections in a 232px nav column (40px rows like the
  sidebar's, an optional search over labels and keywords) and the section's
  screen beside it (a "Section › name" heading for a screen under it). A
  phone: a sheet over the whole height, the sections' index, then a section's
  screen with one back button that is the browser's back when it can be.
  Escape, the ×, the scrim and a swipe close it, back through the history to
  the page. Focus stays inside. See `docs/settings-dialog.md`.
- `modalRoute`, `installModalRoutes`, `PageRouterView`, `useModalRoute`,
  `isModalRoute`: a route whose page is a dialog over the page the user was
  on. The page stays mounted under it, keeps its own route in `useRoute()`
  and its scroll; a deep link opens over the route's `fallback` page; a
  reload keeps the page it was opened over.
- `SettingsGroup` (a heading line with a count and actions over rows in a
  frame, as `ListSection`'s; `tone="danger"`) and `SettingsDangerZone`.
- `AppScaffold`'s `workspaceNav` and `AppAccount`'s `workspaceEntries`:
  rows under the workspaces in the account menu ("New workspace",
  "Manage workspaces"). With them the group shows a single workspace too.
- `navIcons.account`, `.workspaces`, `.tokens`, `.invites`, `.preferences`
  (and the lookup by those keys and labels).
- `TokenSettingsPanel` (v2) passes `TokenList`'s `#extraColumn` through: a
  line per token row, e.g. the workspace a token acts in. `TokenListItem`
  carries backend-kit's optional `workspace_id`.

### Changed

- The scroll restoration leaves the page where it was when a modal route
  opens over it (it scrolled the page under the dialog to the top).
- `useDiscardGuard`'s route guard lets a modal route open over a page with
  unsaved changes without asking: nothing is left. A navigation from the
  dialog to another page still asks (a router guard while the page is
  mounted: the route is the dialog's then, so the page's own leave guard
  does not run).

### Migrating

Nothing to change. To use the dialog: add `modalRoute(...)` to the routes,
call `installModalRoutes(router)` before mounting, and put `PageRouterView`
where the `<RouterView>` was (`docs/settings-dialog.md`).

## 1.52.1 — 2026-11-12

A patch release: the v2 wordmark's "3000" sat a little higher and
smaller than the root's.

### Fixed

- `InatorLogo` (v2): the "3000" is set as the root's is, 55% of the size
  in whole pixels (10px at 18, 11px at 20, 12px at 22; 9px at the least)
  on the wordmark's 1.1 line. It was an unrounded 55% (9.9px at 18) on a
  line of 1, so the glyph was smaller and about half a pixel higher, in
  the sidebar's brand, on the sign-in card and wherever an app draws it.
  The prefix and "inator" already matched, at every size.

## 1.52.0 — 2026-11-12

A minor release: the kit accepts vue-router 5, so an application can move to
it (and to pinia 4, which the kit does not use) without a peer conflict.

### Changed

- The `vue-router` peer range is `>=4.6 <6` (was `>=4.6 <5`). vue-router 5 is
  a transition release with no breaking change for an application on
  vue-router 4 without file-based routing (its migration guide); the kit's
  `RouterLink` users (`ActionMenu`, `ActionMenuList`, `AppAccount`, `Row`,
  `Button`, `CardAction`, the auth pages, the legacy `ActionButton`,
  `SoftButton` and `InteractiveRow`) and the v2 runtime's router helpers
  (scroll restoration among them) pass their tests on 5.4.0. An application on vue-router 4.6 keeps working with
  this release unchanged, and CI holds it so: after the suite on 5.4.0 it
  installs vue-router 4.6.4 in its place, type-checks the sources against it
  and runs the suite again against the same `dist`.
- Development dependencies: vue-router 5.4.0, @types/node 26, Vite 8.3.7,
  @vitejs/plugin-vue 6.0.10, vue 3.5.45, vue-tsc and @vue/language-core
  3.3.14, vite-plugin-dts 5.1.2, playwright-core 1.65.0. TypeScript stays on
  5.9: vue-tsc 3.3.14 cannot load TypeScript 7.
- The browser tests build their fixtures with the flags an application's
  production build gets from @vitejs/plugin-vue (`__VUE_PROD_DEVTOOLS__`
  false among them). vue-router 5 depends on @vue/devtools-api 8, whose kit
  reads `localStorage` when it loads; with the flag off that code is not in
  the bundle, as in an application's build, and the tests' `about:blank`
  page (which denies storage) loads them again.

## 1.51.3 — 2026-11-11

A patch release: the sidebar's collapse button stood out against
the credits beside it.

### Fixed

- `AppScaffold` (v2): the « (and the collapsed sidebar's ») is drawn in the
  credits' colour, the version line's (`--ik-app-footer-color`, `#555`),
  as quiet as they are; it was the muted text colour (`#a0a0a8`). Under
  the pointer it still lights (the strong text on a faint ground), and the
  keyboard's ring is unchanged. At rest the glyph is 2.55:1 on the
  sidebar's chrome, under WCAG's 3:1 for a control: the price of matching
  the credits, taken knowingly.

## 1.51.2 — 2026-11-11

A patch release: in thinginator, a sidebar link clicked, then Shift
pressed alone, and the link took the orange focus ring.

### Fixed

- A focus ring is the keyboard's, everywhere the kit draws one. Chromium
  lights the element a click focused as `:focus-visible` once any key is
  pressed, Shift alone included, so a clicked nav row, button, toggle,
  checkbox or legacy menu entry took the ring for a Shift (1.51.1 kept it
  off the menus' rows only). `AppScaffold` (v2), `AppLayout` (and the
  legacy `AppScaffold` on it) and the auth pages now follow the
  document's input modality on `<html>`, as `data-inator-modality`:
  `pointer` after a press of a mouse, a finger or a pen, `keyboard` after a
  key that does something; a modifier alone and a shortcut (Control, Alt
  or Meta held) leave it. Under `pointer` the kit's rings are off: every
  outline drawn on a `:focus-visible` element, its `::before` or `::after`
  (an application's own outline rings with them), the box beside a
  `Checkbox` or `Radio`, and the box-shadow rings (`Toggle`, the `Modal`'s
  ×, a sheet's Cancel, the legacy action sheet, `FloatingPanel`,
  `MeasurementExplorer`'s chart, the naive close button). Tab, Shift+Tab,
  an arrow or Enter makes it `keyboard`, and the ring shows at once. A text
  field keeps its ring on a click: it says where the typing goes. Nothing
  for an application to wire; one that renders its own frame calls
  `installInputModality()` (`@inator/ui-kit/v2`).

## 1.51.1 — 2026-11-11

A patch release: two things seen in thinginator's account menu.

### Fixed

- `ActionMenu`, `AppScaffold`'s account menu, `SelectChip` (v2): a list
  opened with a click or a tap shows the row focus landed on without the
  ring until a key is pressed in it, and Shift pressed alone counted as
  one: it lit the first row (the account menu's Settings). A modifier on
  its own (Shift, Control, Alt, Meta, Caps Lock and their kin) no longer
  does; a key with it does (Shift+Tab, Shift+ArrowDown), as does any other.
- The lines in a v2 menu are seen now: between an `ActionMenu`'s groups
  (the popover, a flyout, a drilled-in submenu's line, the phone's sheet
  and its line above Cancel), under the name in the account menu, and
  above the `SelectChip` sheet's Cancel. They were `--color-divider`
  (`#1f1f23`), about 1.02:1 on the menu's surface (surface-2) and on the
  sheet; they are a new token, `--inator-popup-divider` (`base.css`, the
  same `--color-border-strong` as the sheets' footer line), about 1.67:1
  on the menu and 1.66:1 on the sheet. `--color-divider` itself is
  unchanged.

## 1.51.0 — 2026-11-11

A minor release: photos shown whole, on a plain surface, everywhere
(the blurred copy behind a cut-out product photo made a grey smudge round
it, and "don't crop thumbnails"), the v2 `InfoTip` wrapping beside a
card's title (thinginator's Class → Fields → (i)), and roomier v2 nav rows
(1.50.0's were too dense).

### Changed

- `AppScaffold` (v2): the nav rows are the coffee design's (Claude design,
  `CoffeeDesktop`'s sidebar): 40px tall and 4px apart (34px and 2px in
  1.50.0), the pill 10px in from the sidebar's edges as before on a 10px
  radius (8px) with 12px inside it (10px), the icon 18px (20px) and the
  label 12px after it (10px), 14px at weight 500, the current page's at
  600. The same rows collapsed (the icon centred on its pill) and in the
  phone's drawer; a group's entries keep their 32px indent; the sidebar
  stays 200px. A sidebar of many entries is taller by 6px a row. The
  account menu's glyphs (Settings, Sign out) and its workspaces' badges
  are 18px with them (20px).

- `PhotoThumb`, `PhotoGallery`, `PhotoViewer` (v2 and the root's): no
  blurred, darkened copy of the photo behind it any more. Over a
  transparent PNG it showed through as a grey smudge round the object, and
  beside a photo of nearly the frame's shape as a dirty vignette. A whole
  photo now sits on the frame's own ground: the card's surface
  (`--ik-card-background`, the first surface outside a card) in the v2
  gallery's cover and tiles, the inset surface in the root's, the stage's
  dark ground in the viewer (the phone's too: the blurred photo behind the
  bar and the info is gone, the panel's first surface shows there).
- Thumbnails are never cropped: `PhotoThumb` (v2 and the root's) and the
  viewer's filmstrip thumbs show the whole photo fitted inside their frame
  (`object-fit: contain`). The frames keep their sizes, so a grid stays
  even: the phone's three 4:3 tiles under the gallery's cover, which were
  cropped, now show their photos whole too.

### Deprecated

- `PhotoBackdrop` (v2 and the root's) draws nothing. It stays exported so
  an application that places it keeps building, and gets the plain ground
  as well; drop it from the template. familyinator's `MediaTile` places
  the root's.
- `PhotoThumb`'s `whole` (v2 and the root's): every tile is whole; the prop
  changes nothing.

### Fixed

- `InfoTip` (v2): a long tip beside a card's title was one line scrolling
  sideways. The tip is on the top layer but still a DOM child of the
  title, so it inherited the title's `white-space: nowrap` (and its
  weight); with its `width: max-content` it never wrapped. The tip sets
  its own text now (wrapping, a word longer than the box broken, the
  normal weight) and never scrolls sideways: 280px at the most (the screen
  less 16px on a phone), in a `Modal` too.

## 1.50.0 — 2026-11-11

A minor release: the v2 shell's new sidebar (chosen from the prototypes:
"D2 with A's rows"): an account menu with the workspaces at the sidebar's foot,
compact rounded nav rows, and a small collapse button beside the credits.
Only thinginator renders the v2 `AppScaffold`; nothing changes for an
application until it passes `account`, apart from the rows' look and the
collapse button.

### Added

- `AppScaffold` (v2): `account` (`{ name, subtitle? }`, the `AppAccount`
  type), `workspaces` (`{ id, name }[]`, `AppWorkspace`),
  `activeWorkspace`, `accountLabel` ("Account"), `workspacesLabel`
  ("Workspaces") and the `selectWorkspace(id)` event. With `account`, the
  sidebar's foot (and the phone drawer's) is an account block in place of
  the `bottomNav` rows: a bordered 52px block on the first surface (a 10px
  radius, 10px in from the sidebar's edges) with the active workspace's
  badge (a 28px rounded square, its initial in the brand colour on the
  brand's tint) over two lines, the workspace's name and the user's, and a
  ↕ at its end; with no active workspace, the user's avatar (a 28px
  circle) and the name, over `subtitle` when given. The block opens a menu,
  `ActionMenu`'s (the kit's list panel on the top layer, its keyboard,
  Escape back to the block, a press outside closes it): the user and
  `subtitle`, then the workspaces under their heading with a check on the
  one in use (with two or more; choosing another emits `selectWorkspace`
  with its id, the one in use nothing), then the `bottomNav` entries,
  a line between the parts. Settings stays a link the router follows;
  `__logout` still signs out through `signOut`; an entry's badge (an
  unread count) stands at its row's end, and while any entry has one the
  block's badge (or avatar) carries a dot, as a collapsed nav icon does,
  and the block's name says it ("Settings 2", out of sight); a group's own
  badge is not shown in the menu (its heading has none), its entries' are.
  In the collapsed sidebar the block is the badge (or avatar) alone, in a
  36px button, and the menu opens beside the sidebar, its foot on the
  button's. For thinginator: `account`
  from `auth.user`, `workspaces` from the workspace store, and
  `@select-workspace` calls `auth.setActiveWorkspace`.
- `ActionMenu` (v2): an item's `checked` makes its row a `menuitemradio`
  (`aria-checked`) with a check at its end in the brand colour, the row of
  one choice among several (the account menu's workspaces); an item's
  `badge` is short text at its row's end, in the monospace and the brand
  colour, as a nav entry's.
- `useAnchoredPopover` (v2, internal): `beside`, a popover right of its
  anchor with its foot on the anchor's, kept inside the viewport.

### Changed

- `AppScaffold` (v2): the nav rows are 34px tall and 2px apart (were 42px
  and 6px), the pill 10px in from the sidebar's edges on an 8px radius
  (was 8px in on 3px), the icon 20px, 20px in, the label 10px after it; a
  group's entries keep their 32px indent. The same rows in the collapsed
  sidebar, icon alone and centred on the pill, and in the phone's drawer
  (its icons were 24px).
- `AppScaffold` (v2): the collapse control is a 28px button with a muted «
  at the credits' right end, centred on them (it was a 42px row of its own
  over them, with "Collapse sidebar" written out); its name, title,
  `aria-expanded` and the remembered choice are unchanged. Collapsed, a »
  centred under the account's badge (or the bottom nav). The credits start
  20px in, left-aligned, the version in the monospace over "built by", on
  one line beside the button.

## 1.49.0 — 2026-11-11

A minor release: the v2 `ComboBox`'s chevron under a finger, and the v2
`FileDropzone` on a phone (thinginator's Add thing on a phone).

### Added

- `FileDropzone` (v2): `camera` and `cameraLabel` ("Take a photo"). On a
  phone (the kit's 767px rule, as `PhotoGallery`'s) a second target stands
  beside the first, the same dashed tile 96px wide (40% of the row at the
  most) and as tall, the camera glyph over its words: it opens the camera
  (`accept="image/*" capture="environment"`), and the photo it takes goes
  the way a picked file does (`accept`, `multiple`). A desktop has none.
- `FileDropzone` (v2): `phoneTitle`. Nothing is dragged in on a phone, so
  there the target says `phoneTitle` instead of `title` ("Choose a file",
  "Choose files" with `multiple`, unless given) and never `activeTitle`;
  `moreTitle` is unchanged. An application whose `title` speaks of a drop
  ("Drop or choose photos") passes its own words for the phone
  (`phone-title="Choose photos"`), or gets the default.

### Fixed

- `ComboBox` (v2): on a phone a tap on the chevron (▾) of an open list
  left it open. A finger's contact is wider than the 16px glyph, and the
  browser's touch adjustment moved the tap onto the input beside it, where
  a tap only opens (to keep the list for typing). The chevron is now a
  target of its own, the control's height and 39px wide (12px before the
  glyph, which stays where it was), with a click listener of its own: a
  tap on it shuts an open list and opens a shut one, for a finger as for
  the mouse; a tap in the text keeps an open list open. The input is 12px
  narrower for it.

## 1.48.1 — 2026-11-11

A patch release: a v2 list that opened under a finger starting a scroll.

### Fixed

- `ComboBox` (v2): on a touch screen the list opened, and the input took
  the focus and raised the keyboard, the moment a finger touched the field,
  even when the touch was the start of a scroll of the page or the modal
  (thinginator's Add thing, its Classes field). The control acted on
  `pointerdown`, which a scroll starts with too. A finger or a pen now acts
  on the tap's click, which only a tap ends in: a scroll begun on the field
  opens nothing and focuses nothing; a tap on the input opens the list, a
  tap on the rest of the control (a chip's text, the chevron) toggles it
  with the focus kept in the input. Tapping an option still picks it with
  the input focused, and a chip's × still takes the chip away without
  opening the list. The mouse is unchanged: the list opens as the button
  goes down.
- `ComboBox`, and every v2 popover placed by `useAnchoredPopover`
  (`ActionMenu`, `SelectChip`, `FilterToolbar`'s panel, `InfoTip`): a
  finger going down outside an open list or panel closes it only once it
  lifts as a tap (a pointerup with no pointercancel before it: not the
  tap's click, which iOS makes none of on what has no click handler of its
  own), so a scroll begun beside it keeps it open,
  following its anchor (and closing once the anchor has scrolled out of
  sight, as before). A press of the mouse outside closes it as it goes
  down, as before.

## 1.48.0 — 2026-11-10

A minor release: a second batch of v2 fixes asked for on
thinginator's v2 shell, and `ActionMenu` submenus that open beside the
menu.

### Added

- `ActionMenu` (v2): `submenu`, `flyout` (the default) or `drill`. With
  `flyout` an item's `children` open beside the menu, which stays shown: a
  second list panel 4px to the right of the menu, its first row level with
  the submenu's row, on the left of the menu where the right has no room,
  kept 8px inside the viewport. It opens under the mouse after 150ms on the
  row and at once on a click, Enter, Space or ArrowRight (those focus its
  first child). The row stays lit with `aria-expanded="true"` and
  `aria-controls`; the flyout is a `role="menu"` named after it. Resting
  on another row closes it; the mouse may cross the rows below on its way
  into it, and the flyout waits 300ms while the mouse heads its way.
  ArrowLeft or Escape close it with focus on its row, a second Escape
  closes the menu, and a child chosen closes everything and emits `select`
  with the child's key. `submenu="drill"` keeps 1.47.0's drill-in under a
  Back row, and the phone's action sheet always drills in.

### Fixed

- `Modal` (v2): dismissing a file input's picker inside it (thinginator's
  Add thing, its Photos field) no longer closes the dialog. Chromium fires
  `cancel` at the file input when its picker is dismissed, the event
  bubbles to the `<dialog>`, and the kit took it for an Escape: the form
  closed, or asked "Discard changes?" when dirty. Only the dialog's own
  `cancel` and `close` count now (`useDialog`), so the same holds for
  `ConfirmDialog`, `PhotoViewer`, the `AppScaffold` drawer and the
  `ActionMenu` and `SelectChip` sheets. Escape still closes, through the
  busy and discard guards.
- `PhotoViewer` (v2): the backdrop around the photo, which a click closes
  since 1.47.0, shows the plain cursor. The zoom-in, or the grab once
  zoomed, is over the photo's painted box only; it used to cover the
  whole stage.
- `Modal` (v2): a Modal opened inside another one (thinginator's "Where
  it lives" picker in the Add/Edit thing form) comes in and goes out
  again. The outer dialog's open class reached the inner panel through
  descendant selectors, so that panel was always at rest: it appeared at
  once and, on close, stayed whole for 220ms before vanishing. The
  modal's open, sheet, tall and dragging states now reach its own panel,
  header, body and footer by child combinators, and so do the open states
  of `ConfirmDialog`, `PhotoViewer`, the `AppScaffold` drawer and the
  `ActionMenu` and `SelectChip` sheets. Specificity is unchanged.

## 1.47.0 — 2026-11-10

A minor release: a batch of v2 fixes asked for on thinginator's v2
shell, and submenus in the `ActionMenu`.

### Added

- `ActionMenu` (v2): an item's `children` make it a submenu ("Mark as…" →
  Wanted, Gone). Its row has `aria-haspopup="menu"` and a chevron at its
  end. Choosing it (a click, Enter, Space or ArrowRight) shows its children
  in the same panel under a Back row (`backLabel`, "Back") and a line, with
  focus on the first child. Back, ArrowLeft or Escape go up a level with
  focus on the row again. A child chosen closes the menu and emits
  `select` with the child's key. The phone's action sheet drills in the
  same way.

### Changed

- `PageHeader` (v2): `#actions` stand at the header's top right on every
  page. With an `eyebrow` they are on the eyebrow's line, as high as on a
  page without one; they used to sit 18px lower, on the title's line.
  Actions that do not fit still drop under the copy.
- `AppScaffold` (v2): the sidebar's collapse toggle is a 42px row at its
  foot, under the bottom nav and over the credits: a « and "Collapse
  sidebar" laid out like a nav row; collapsed, a » centred. It used to be a
  24px round button halfway down the sidebar's edge. Its names,
  `aria-expanded` and the remembered choice are unchanged.
- `PhotoViewer` (v2): a click or a tap on the blurred backdrop around the
  photo closes the viewer, as Escape does. These do not: a busy viewer, a
  click on the photo, the bar, the info panel, the arrows or the
  filmstrip, the end of a drag, pan or pinch, and a press that only closes
  the ⋯ menu.

### Fixed

- v2 popovers: a menu or list whose rows all fit showed a scrollbar.
  Its `max-height` was the element's `scrollHeight`, which leaves out the
  1px border (and rounds a fractional row), so the `border-box` panel was
  capped 2px short of its content. This affected `ActionMenu`,
  `SelectChip`, the `FilterToolbar` panel, `InfoTip` and the `ComboBox`
  list, which also showed 2px less than its `maxRows`. A panel taller than
  the room it has still scrolls, and keeps its scroll position as the page
  scrolls.
- `ActionMenu`, `SelectChip` (v2): opening with a mouse click drew the
  keyboard's focus ring on the first row. Chromium keeps `:focus-visible`
  on a row focused by script after a click on a trigger that already had
  keyboard focus (for example after an Escape). A pointer open now leaves
  the focused row unringed and unlit until a key is pressed in the menu. A
  keyboard open (Enter, Space, ArrowDown) keeps the ring.

## 1.46.0 — 2026-11-10

A minor release: the v2 `AppScaffold`'s pane.

### Changed

- `AppScaffold` (v2): the page's pane is 12px in on a desktop, not 24px.
  With the `PageShell`'s own 26px that put 50px over the title; it is 38px
  now, and 28px at each side. The phone's 16px is unchanged.

### Fixed

- `AppScaffold` (v2): a page that grows past the pane (a form opened, an
  edit mode) no longer moves sideways. The pane keeps the scrollbar's room
  while the page is short too (`scrollbar-gutter: stable`), and the bar is
  thin, its thumb `--color-border-strong`. The root's naive scrollbar drew over the
  page; the native one took 15px when it appeared. A `contentMode: 'surface'`
  pane keeps no room.

## 1.45.0 — 2026-11-10

A minor release: an application on v2 alone needs no naive-ui. thinginator3000
had no naive-ui import of its own left, and no naive chunk in its bundle,
but it still imported a few naive-free things from the root (its loaders,
pager, polling, stored choices, two date helpers, `PageCard`,
`SectionHeader`). The root entry re-exports modules that import naive-ui,
so its build needed naive-ui installed. Each of those now has a v2 import,
and the two packages are optional peers.

### Added

- `SectionHeader` (v2): a heading between cards, on the page: `title` /
  `#title`, `hint`, `size` (sm · md · lg: 15, 16, 22px), `#actions`. It
  draws the same as the root's (flush) `SectionHeader`. The band inside a
  card is a `CardHeader`.
- `CardContent` `padding` (v2): `even` (the inset on all four sides) for a
  form alone in its card, `compact` (10px by 14px, 8px by 10px up to
  560px) for one row of controls, a search or a `FilterToolbar`. These are
  the root `PageCard`'s padding and its `compact`. The default `step` is
  unchanged.
- From `@inator/ui-kit/v2`: `useScopedLoader`, `useRequestGate`,
  `createAbortableRequestGate`, `useCursorPager` (+ `CursorPager`,
  `CursorPage`, `CountedCursorPage` and their option and result types),
  `usePolling`, `useStoredChoice`, `readStoredChoice`, `writeStoredChoice`,
  `localDateKey`, `parseLocalDate`, `addLocalDays`, `localDayRange` and
  their types. They are the root's modules, moved under `src/v2`
  unchanged; the root and `/runtime` re-export them, so a root application
  changes nothing.
- docs/v2.md "Leaving naive-ui": when an application may remove `naive-ui`
  (and `@vicons/ionicons5`) and how to check it.

### Changed

- `naive-ui` and `@vicons/ionicons5` are optional peers
  (`peerDependenciesMeta`). The root entry still needs both installed; an
  application that imports only `/v2`, `/api`, `/runtime` and the
  stylesheets does not. `tests/no-naive-app.test.mjs` builds such an
  application with both unresolvable.
- docs/v2.md: the `PageCard` + `SectionHeader` row no longer says those two
  stay on the root. New rows for the search and form cards, the heading
  outside a card, each moved helper and `EntityId` (a `string`; `/api`
  exports the name). The docs-site status and Card pages say the same.

## 1.44.0 — 2026-11-10

A minor release: the unsaved-changes question on the v2 shell. The v2
`AppScaffold` mounts no naive provider, so the root's `useDiscardGuard`
under it asked through the browser's own `confirm()` (thinginator's class
editors). v2 now has its own, asking with the kit's `ConfirmDialog`.

### Added

- `useDiscardGuard` (v2): the root's options (`dirty`, `active`, `prompt`,
  `warnOnUnload`, `route`), API (`confirmDiscard`, `guarding`) and words
  ("Discard changes?", Discard red, Keep editing first), with
  `DEFAULT_DISCARD_PROMPT` and the `DiscardGuard`, `DiscardGuardOptions`
  types. `route: true` asks before the router leaves the page or moves it
  to another path (a query alone does not ask); a reload or closing the tab
  asks the browser while dirty. The question is a v2 `ConfirmDialog`
  (Escape, the ×, a click outside: Keep editing); a second ask while one is
  open is false at once. An application on the root's composable switches
  the import.
- `useConfirmAction` (v2) and `ConfirmHost`: the root's function and
  options (`title`, `content`, `confirmLabel`, `cancelLabel`, `tone`,
  `mobileSheet`, resolving true or false), with no naive dialog provider:
  the questions are the module's own queue, as the toasts are, and a
  `ConfirmHost` shows them as `ConfirmDialog`s, one at a time, oldest
  first. `AppScaffold` renders one on both branches; an application on no
  scaffold mounts one at its root (two show each question once). A
  question standing when the last host goes is answered Cancel, so no
  router guard waits on it; with no host at all the browser's `confirm()`
  asks, as the root's did with no provider.

### Changed

- The v2 `Modal`'s "Discard changes?" words and the root's
  `DEFAULT_DISCARD_PROMPT` are the v2 composable's (the same words; the
  root re-exports them). `DiscardPrompt` from `@inator/ui-kit/v2` is the
  composable's type, the same shape.
- docs/v2.md: `useDiscardGuard` and `useConfirmAction` have rows; the
  `AppScaffold` row no longer says thinginator had no naive component
  inside the shell (it had `useDiscardGuard`).

## 1.43.0 — 2026-11-10

A minor release: the application's frame on v2. Thinginator3000 is on
`/v2` everywhere but its shell (`App.vue`, `router.ts`); with these it
imports the whole frame from `@inator/ui-kit/v2`. The root's `AppScaffold`
and everything around it stay as they were for the other applications.

### Added

- `AppScaffold` (v2): the root's frame on native elements, without
  naive-ui. Signed out or on a public route, the `#public` slot alone (with
  the notice of an unconfirmed sign-out over it); signed in, on a desktop a
  200px sidebar in the chrome colour (the wordmark a link home, the nav,
  the credits) that a 24px round button on its edge collapses to 64px
  ("Collapse sidebar" / "Expand sidebar", `aria-expanded`; remembered
  under the root's storage key), the page in its own pane 24px in and 1200px
  at the widest; on a phone a 57px bar with the ☰ and the wordmark, the
  page 16px in with the pull to refresh, the nav in a 280px drawer on a
  native `<dialog>` (the browser keeps the page inert and focus inside, and
  gives it back to the ☰; Escape, the scrim or a choice closes it). The
  nav is a `<nav>` of lists: a route entry is an `<a href>` the scaffold
  follows (a Ctrl, Cmd or middle click opens a tab), the current page's
  `aria-current="page"` on the brand's pill; an action entry and a group's
  header are buttons (`aria-expanded` on a group). `focusMode`,
  `desktopFocus`, `compactHeightFocus`, `contentMode`, `contentMaxWidth`,
  the favicon, `signOut` with `loginPath` and `signOutFailedMessage`,
  `toastDismissLabel`, the `Toaster` on both branches and the sign-out
  report for the v2 `SignInPage`, as on the root. `brandColors` sets
  `--color-brand` (and `-hover`, `-pressed`) on the document. New:
  `navLabel`, `openMenuLabel`, `collapseLabel`, `expandLabel`.
- `menuItem`, `menuGroup`, `menuDivider`, `navIcons`, `resolveNavIcon`
  (v2): the root's signatures returning plain data (`NavItem`, `NavDivider`,
  `NavEntry`), the icons the same Ionicons outlines drawn inline.
- `NotFoundPage` (v2): the root's props and `#actions` on `PageShell`,
  `PageHeader`, `Card`, `EmptyState` and `Button`.
- `installInatorRouterLifecycle`, `installScrollRestoration`,
  `INATOR_SCROLL_ROOT_SELECTOR`, `activeMenuKey` exported from v2.

### Changed

- `installInatorRouterLifecycle` and `installScrollRestoration` moved under
  `src/v2/runtime/`, `activeMenuKey` under `src/v2/shell/` (typed over any
  `{ key, children }`), the pull-to-refresh gesture under
  `src/v2/composables/`: unchanged, the root re-exporting them. The scroll
  restoration also finds the v2 scaffold's pane (`.ik-app__scroll`).

### Migrating

From the root `AppScaffold` to the v2 one (thinginator3000 first; the other
applications whenever they move, none has to):

- `import { AppScaffold, menuItem, menuGroup, menuDivider, navIcons,
  NotFoundPage, installInatorRouterLifecycle } from '@inator/ui-kit'` →
  `from '@inator/ui-kit/v2'`; `firstQueryValue` too (v2's since 1.40.0).
- On `<AppScaffold>`: `:menu-options` → `:nav`, `:bottom-menu-options` →
  `:bottom-nav`, `:menu-value` → `:current`, `:menu-expanded-keys` →
  `:expanded`. Vue drops an unknown prop without a word, so these go with
  the path.
- `@menu-select` → `@select`, and it is called for action keys only: a
  handler that did `router.push(key)` for a route key goes (the entry is a
  link the scaffold follows). An application that passes `:sign-out` gets
  no `__logout` either; one that signs out in its handler keeps that branch.
- `:theme-overrides="createInatorTheme({ primary, primaryHover,
  primaryPressed })"` → `:brand-colors="{ primary, primaryHover,
  primaryPressed }"` (the same object, without the call). `createInatorTheme`
  stays on the root.
- `:locale` and `:date-locale` go, and with them naive's providers around
  the page: nothing naive may be left inside (a naive component there
  renders in naive's light theme), or the application wraps its own
  `NConfigProvider`.
- `NotFoundPage`: the same props and `#actions`; a root `SoftButton` in
  `#actions` becomes a v2 `Button`.
- `@inator/ui-kit/style/core.css` (or `style.css`) stays: the shared
  tokens (`--color-*`) and base rules are there, not in `v2.css`.
- The page's text inherits the kit's line-height (1.5) again: naive-ui
  wrote `body { line-height: 1.6 }` once one of its components (the root
  scaffold's menu) had mounted, so a line of inherited text is 1.4px
  shorter under the v2 scaffold.

## 1.42.0 — 2026-11-10

A minor release: v2's second field shape, the floating label, and the v2
sign-in and create-account forms on it. Side by side, the root sign-in
(dashinator) and the v2 one (thinginator) were not the same page; the
auth forms keep the root's look. Every other v2 form keeps the
caption over the control.

### Added

- `Field` (v2) `floating`: the caption inside a 46px box as its
  placeholder, 14px in and 15px down at 14px, moving up to the box's top
  edge (7px down, 11px monospace capitals, the brand colour while focused)
  while the input has the focus or a value (an autofilled one too); the
  input's own `placeholder` shows only once the caption is up; the text 19px
  down and 13px in; the error 5px under the box at 13px after a dot. For a
  `TextInput` (text, email, password with `revealable`'s eye, `mono`). The
  1.40.0 contract holds: the input is named by the caption alone, in its
  own letters (the capitals are CSS, which Chromium would read into the
  name, so a copy out of sight names it), described by the error and
  `aria-invalid` while there is one. A press on the caption lands in the
  input. The root's `FloatingField` is ported as this variant.

### Changed

- `SignInForm`, `SignUpForm` (v2): every field floating; the submit
  `Button` 40px, as the root's. The sign-in form is the root's 160px (two
  46px boxes 14px apart, the button 14px under them) and its card the
  root's 375px. The email's "optional" is the line "Optional." under its
  box, describing it (the input's name is "Email", no longer "Email
  optional"), and the help lines are 13px, 5px under their box, as the
  root's: the create-account card is the root's 560px too (587px with a
  password and its meter). The footer's link stays without an underline.
- `AuthPageTemplate` (v2): the eyebrow 12px on a 19.2px line, the footer
  line 20.8px, the logo a box of its own height (it stood on a line 1.2px
  taller): the root template's head and footer heights.
- `PasswordStrengthMeter` (v2): its word on a 19.2px line, as the root's.

## 1.41.0 — 2026-11-10

A minor release: three v2 additions the cookinator migration asked for: a
`DateGroupHeader` for a list grouped by day, a `Card` whose content can
stick, and the show-password eyes on the `PasswordChangeButton`.

### Added

- `DateGroupHeader` (v2): a day's band between the day's `CardRows` in one
  v2 `Card` (a history, a log by date; #187). Edge to edge, tinted, a line
  above and below (none against the card's edge), 10px above and below its
  text; `title` / `#title` and `count` / `#meta` beside it on its baseline,
  on the card's inset, as the root's; `#actions` at the right end, wrapping
  under the title where the line is short; `sticky`
  (`--ik-date-group-sticky-top`). `CardRows` keeps half a step from a band
  on either side, so a day's first and last rows are a step from its
  header and the next one; with the root header there they were flush
  against it.
- `PasswordChangeButton` (v2): each password has the `TextInput`'s eye, a
  toggle named after its field ("Show Current password"; `revealLabel`,
  `"Show {label}"`), as the root's fields had; hidden again on the next
  opening (#191).

### Changed

- `Card` (v2): clips with `overflow: clip` instead of `hidden` (#192). The
  rounded clip is the same, but the card is no longer a scroll container,
  so a `position: sticky` child sticks to the page's scroll while the card
  is in view (cookinator's ingredients beside the steps had to turn the
  clipping off); nothing to set.

## 1.40.1 — 2026-11-10

A patch release: five v2 fixes the cookinator migration ran into: the
`ComboBox` in a clipping card and on focus moved by a script, the token and
invite reveals on a phone, and the `PhotoViewer`'s Escape.

### Fixed

- `ComboBox` (v2): in a `FilterToolbar` inside a clipping box (a v2
  `Card`, a root `PageCard`) the list stays up and takes a pick (#186).
  The check that closes the list once its control has scrolled out of
  sight counted every clipping ancestor of the control, and the toolbar's
  panel is on the top layer below the card while its DOM parent is still
  inside it, so the list closed in the frame it opened. The check now ends
  at the control's nearest ancestor on the top layer (an open popover, a
  modal dialog).
- `ComboBox` (v2): the list opens on what the user does, a press on the
  control, typing, ArrowDown or ArrowUp, Alt+ArrowDown (only opening,
  nothing made active), and no longer on focus (#188). Opening a
  `FilterToolbar` panel or a `Modal` puts focus on its first control,
  and a ComboBox there covered the filters beside it at once (cookinator's
  Tag list over Sort and Reset). Focus by Tab leaves the list shut too, as
  a native select's; a click on a `Field`'s caption focuses the input
  without opening it. Every other key is as before.
- `TokenRevealModal` (v2): on a phone the sheet is no wider than the
  screen with a real-length token, and Copy is on it (#183). The
  quick-start line (`white-space: pre`) widened its grid row to the whole
  line; its block (`.ik-credential-snippet`) is now no wider than the form
  and the line scrolls inside the snippet.
- `TokenRevealModal`, `InviteRevealModal` (v2): a Copy button beside a
  long value keeps its words (#185: Copy link was 47px for 59px of words
  at 360); the value wraps instead.
- `PhotoViewer` (v2): an Escape pressed in the viewer, or in the
  confirmation or the ⋯ menu over it, stops at the viewer, so a drawer or
  sheet under it that listens for Escape on the window no longer closes as
  well (#189). The viewer still closes on the dialog's `cancel`.

## 1.40.0 — 2026-11-10

A minor release: the auth layer has v2 twins. The public sign-in and
create-account pages (`SignInPage`, `SignUpPage`), their frame
(`AuthPageTemplate`, `AuthBackdrop`), their forms (`SignInForm`,
`SignUpForm`, `PasswordStrengthMeter`) and the wordmark and credits they
draw (`InatorLogo`, `BrandFooter`) are v2 components on the v2 `Card`,
`Field`, `TextInput`, `Button` and `InlineNotice`, with no naive-ui; the
controller and the error words under them (`useAuthPageController`,
`signInError`, `registrationError`, `safeNextPath`, the form types) moved
under `src/v2`, the root re-exporting them.

### Added

- `SignInPage`, `SignUpPage` (v2): the root's pages, the same flow (the
  safe `?next=`, the saved-session retry, the invite from `?invite=`, the
  created-but-not-signed-in toast, the notice held back after an
  `AppScaffold` sign-out), the same props an application passes
  (`logoName`, `login` / `register`, `retrySession`, `sessionError`,
  `hasCredentials`, `homePath`, `registerPath` / `loginPath`,
  `inviteHint`, `invitePlaceholder`), `#background` and `#footer`;
  attributes go to the template. `autofocus` (on, as the root's) is new.
  Not ported: `submitLabel`, `errorOptions`, `createdMessage`,
  `showInvite`, `showEmail`, `requireEmail`, `emailHint`,
  `minPasswordLength`, `#brand` (no application passed them).
- `SignInForm`, `SignUpForm` (v2): `Field`s with `TextInput`s, each input
  named by its caption; the password with an eye; a failure that is not
  about a field as an error `InlineNotice` over the button; the primary
  36px `Button` as wide as the form, off until the form is complete and
  busy (spinner, "Signing in…", inert) while `loading`. Enter submits. The
  new password has the strength meter under it and, while shorter than 6
  characters, a line saying so; the help lines describe their input
  (`aria-describedby`) instead of adding to its name. `FloatingField` is
  not ported: a v2 field is the caption over the control.
- `AuthPageTemplate` (v2): the stage the viewport's height
  (`--ik-auth-min-height`), the card a v2 `Card` (340px, glass, 32px from
  a phone's sides) with the logo, eyebrow, the `<h1>` naming the card and
  `description` (the root's `tagline`; `headline` is `title`), the credits
  under it. Not ported: `backdrop`, `logoSize`, `logoColor`, `#brand`;
  `AuthLayout` and `AuthCard` (this is them).
- `AuthBackdrop` (v2): the glow, the application's art (`art` field ·
  lines · trace), the vignette. Not ported: `variant` and the nine kit
  arts, deprecated since 1.14.0: an application draws its own.
- `PasswordStrengthMeter`, `passwordStrength`, `usePasswordStrength`,
  `PASSWORD_MIN_LENGTH` (v2): the five steps in the kit's tones, a
  `meter`; under 6 characters "too short" whatever else the password has
  (the root's scorer called "Ab1" good while the form refused it; the
  root's is unchanged).
- `InatorLogo`, `BrandFooter` (v2): the wordmark and the version over
  "built by misaka, asuka & rei", with `ik-*` classes.
- `TextInput` (v2) `revealable` (and `revealLabel`, "Show password"): on
  a password, an eye that shows the text, a toggle button in the tab order.

### Changed

- `TextInput` (v2) in a `Field` is named by the field's caption alone
  (`aria-labelledby`): the `<label>`'s whole text named it before, so the
  × of a `clearable` input ("Clear"), an eye, the error and anything else
  in the field were read as part of its name. An `aria-label` or
  `aria-labelledby` the application sets still wins. While the field shows
  an error, the error describes the input (`aria-describedby`, after the
  application's own) and the input is `aria-invalid` (unless the
  application sets it), so the reason is heard again on a return to the
  field; before, only the red boundary said so once the alert had been
  read.
- `useAuthPageController`, `signInError`, `registrationError`,
  `retryAfterSeconds`, `safeNextPath`, `firstQueryValue`,
  `createLatestRequestGate`, `SignInCredentials`, `SignUpDetails` and
  AppScaffold's sign-out key moved under `src/v2` unchanged; the root
  re-exports them from there (one module whichever entry imports them).
  All but the key are exported from `@inator/ui-kit/v2`.

## 1.39.1 — 2026-11-09

A patch release: a v2 `CardHeader` hint keeps its words beside an aside.

### Fixed

- `CardHeader` (v2): a `hint` beside an `aside` keeps its words. The hint
  was capped at 40% of the titles' width, and while the titles share the
  line with the aside they are, at the narrowest, exactly title, gap and
  hint wide, so the cap cut the hint in a band of widths just before the
  aside wrapped under the title (cookinator3000 #63: "Wed, 30 Sep" beside
  "Today" cut by up to 24px at 504–560 and 768–790px; the kit's own docs
  "Aside" example at 460–490px). Beside an aside the hint is now whole
  while the titles share the line with the aside: the aside goes under the
  title first, the title gives way with its ellipsis only alone on its
  line, and the hint is cut only when the title is alone on its line at
  its floor and the hint and badge still do not fit. Without an aside a hint that fits
  the line beside its title is not cut either (a range beside "This week"
  on a phone was). What is cut is a hint longer than the line itself: the
  title keeps its first two letters and ellipsis, a `badge` beside the
  hint keeps its words (the hint and the badge sit in one `.ik-card__beside`
  span now), and nothing sticks out of the row. A title narrower than two
  letters and an ellipsis ("Go") takes that width beside a hint or badge
  and an aside; a title alone in its row, with an aside, is laid out as
  before.

## 1.39.0 — 2026-11-09

A minor release: the settings layer has v2 twins. A Settings page's shared
blocks (who is signed in and the password change, the API tokens and the
invites with their create → reveal → revoke dialogs, the sections of rows an
application's own settings sit in) are v2 components on the v2 `Card`,
`Row`, `Modal` and controls, and the composables under them (the credential
managers, the password change, `requestFailureMessage` with the client's
`ApiError`) moved under `src/v2`, the root re-exporting them.

### Added

- `SettingsSection` (v2): a `Card` whose `CardHeader` is the section's
  heading (`title`, `description`, `#icon`, `#actions`), its body a
  `CardRows` of `SettingsRow`s (their text on the card's inset) or a
  `CardContent` with `padded` for an application's own form, `#footer` a
  row of buttons at the right end; a `<section>` named by its heading
  (`headingId` or one of its own), `aria-busy` with `busy`. `description`
  is the root's `subtitle`, named as on every v2 component. Not ported:
  `eyebrow` and `#eyebrow` (one use, fitnessinator's "Healthinator": a
  `CardHeader` has a `badge` beside the title and nothing above it),
  `#subtitle` (the prop; no application passed the slot).
- `SettingsRow` (v2): one setting as a `Row` that only shows: `label` (a
  `<label for>` with `controlId`), `description`, `#meta` in the monospace,
  a 34px `#icon` tile, the control at the row's end (`layout="inline"`) or
  under the copy as wide as the row (`stacked`); `#control` or the default
  slot, `#label`, `#description`.
- `AccountSettingsCard` (v2): a `Card` with the 44px rounded v2
  `EntityAvatar` in the brand colour (the initials of `username` without
  `avatarSrc`), `caption`, the username as the heading, `secondary`,
  `#meta`, `#actions` beside the identity and on a row of their own on a
  phone, each button at least its words wide and sharing the rest (two
  that do not fit take two rows; no label is cut); `#avatar`, `#username`,
  `#secondary`;
  `ariaLabel` ("Account"). Not ported: `initials` (the v2 avatar takes
  them from the name; no application passed it).
- `PasswordChangeButton` (v2): the v2 `Button` opening a v2 `Modal` (a
  sheet on a phone) with the three password `TextInput`s in `Field`s, the
  "Also revoke all API tokens" switch as a `ToggleField`, the server's
  refusal as an `InlineNotice` inside the dialog; every prop and event of
  the root's (`manager`, `username`, `revokesTokens`,
  `offerTokenRevocation`, the labels, `changed`, `failed`). Submit is
  disabled until the fields are filled and the confirmation matches (the
  mismatch is the confirm field's error); Escape, the ×, a click outside
  and Cancel forget what was typed and are refused while the request is in
  flight; the dialog's focus starts on the current password. Not ported:
  naive's show-password eye on the fields.
- `TokenSettingsPanel`, `InviteSettingsPanel` (v2): the root's props,
  slots and events over a `TokenManager` / `InviteManager`; the recovery
  surfaces are a `Card` with a compact `EmptyState` and Try again when the
  list could not load and is empty, and an `InlineNotice` with a small
  Retry `Button` in `#actions` when it could not reload.
- `TokenList`, `InviteList` (v2): a `Card` of `Row`s instead of a table: a
  `CardHeader` with the count as its hint ("1 active", "3") and the one
  action as a small primary `Button` ending on the inset; `Loading` while
  loading; a `CardEmpty` row with nothing in it, which adds the first when
  the action is allowed and only says so otherwise; a row per item with the
  name and its `MaskedToken` / `InviteCodeChip`, "last used · created" or
  "created · expires" under them in the monospace, the status chip at the
  row's end and a quiet small ⋮ `ActionMenu` (shown on hover, always on a
  touch screen) with Revoke or Delete in red, Copy code and Copy share
  link; the token list's `rowActions` items first and `#extraColumn` as a
  line of the row under the meta line. The invite list's copies write the
  clipboard and say "Invite code copied" / "Invite link copied" as a v2
  toast themselves (`copiedCodeText`, `copiedLinkText`), then emit
  `copy-code` / `copy-link`. Not ported: the table and its column headings,
  `extraColumnTitle` (a line has no heading: the slot's words name it).
- `CreateTokenModal`, `GenerateInviteModal`, `TokenRevealModal`,
  `InviteRevealModal`, `RevokeTokenModal`, `RevokeInviteModal` (v2): the
  same dialogs on the v2 `Modal`, rendered while wanted (`v-if`) with
  `close` and `submit` / `confirm` as the root's: `FormStack`s of `Field`s
  with a `TextInput` and `SegmentedPicker`s and their help lines, Enter
  submits, nothing dismisses a dialog while `loading`; the reveals show
  the secret in the monospace beside a Copy that toasts "Token copied" /
  "Invite code copied" (a refused clipboard says so as an error), the
  token's with a warning `InlineNotice` and the quick-start snippet
  (`#quickStart`), not closed by a click outside; the invite's with the
  share link and Copy link; the revokes narrow, with the type-to-confirm
  field on the token's (Delete and `deleteConfirmWord` for an expired
  token), the red primary button disabled until the word is typed. A
  `Modal`, not a `ConfirmDialog`: the request runs with the dialog open.
- `MaskedToken`, `TokenStatusChip`, `InviteCodeChip`, `InviteStatusChip`
  (v2): 24px framed monospace chips, and the statuses as compact
  `ToneChip`s with their dot.
- Exported from v2 too: `useTokenManager`, `useInviteManager`,
  `useCredentialManager`, `usePasswordChange`, `PASSWORD_CHANGE_PATH`,
  `requestFailureMessage` and the `is*Failure` helpers, `apiErrorCode`,
  `errorMessage`, `ApiError`, `formatCredentialTime`,
  `buildInviteShareUrl`, and the types (`TokenListItem`, `InviteListItem`,
  `TokenCreatePayload`, `InviteCreatePayload`, `TokenScopeOption`,
  `CredentialExpiryPreset`, the managers', the panels' results,
  `PasswordTransport`).

### Changed

- The credential and password composables moved under `src/v2` unchanged
  (`credentials/types.ts`, `credentials/manager.ts`,
  `credentials/settings.ts`, `composables/useCredentialManager.ts`,
  `composables/usePasswordChange.ts`), and with them the API client's
  `ApiError` (`v2/api/error.ts`) and `requestFailureMessage` with its
  helpers (`v2/api/errors.ts`), which the manager and the password change
  import; the root re-exports them from there, as it did `usePageAutoLoad`
  and the photo helpers, so an application on either entry sees one
  module and one `ApiError` class. `usePasswordChange`'s `api` is a
  `PasswordTransport` (structural: `post(path, json, options)`), which the
  kit's `ApiClient` is; `TokenListItem.id` is `string`, which `EntityId`
  is. `buildInviteShareUrl` and `normalizeCredentialBaseUrl` have one copy
  (v2's); the root's `formatCredentialTime` keeps writing an old day in
  the page's date-format preference, v2's as the ISO day. The root
  settings components are untouched.

## 1.38.0 — 2026-11-09

A minor release: the photo stack has v2 twins, the last root components on
thinginator's Thing page (its photos, its documents' dropzone, its avatars),
and the helpers they load images and files with moved under v2, the root
re-exporting them. A phone's filter toolbar wraps a trailing part its line
cannot hold, and the v2 equipment empty state stacks by its own width, not
the viewport's.

### Added

- `PhotoViewer` (v2): one photo at a time, full screen, on a native
  `<dialog>` on the top layer: the page behind it inert, focus on the stage
  as it opens and back on the opener when it closes. The same stage as
  the root's (the photo fitting a frame that never changes size, over a
  blurred copy of itself), the glass bar 52px tall 12px in from the top
  (the counter and the × glyph 18px in), the zoom group (−, the percent,
  +, Fit; wheel, pinch, double-click or double-tap, `+` `-` `0`, to 6×),
  the application's actions as 32px quiet v2 `Button`s with `label` as
  the browser's tooltip and the name, those that do not fit the row in a
  ⋯ v2 `ActionMenu` (an action sheet on a phone), the Details toggle (the
  info panel, 300px at the right: title, meta lines, description, `#info`;
  open or closed remembered under one key), the × (`busy` disables it);
  44px arrows; a filmstrip of 56px thumbs centred under the photo, left
  of the panel, scrolled by a vertical wheel and its own glass arrows.
  ←/→ page (and a sideways swipe on a phone), wrapping at the ends, and
  pan once zoomed with ↑/↓; paging keeps the photo on screen until the
  next has decoded and preloads both neighbours; `originalUrl` loads once
  zoomed in (`originals: 'zoom'`) or at once (`'open'`), held only while
  shown. An action with `confirm` opens the v2 `ConfirmDialog` centred over
  the viewer (on a phone too) and is emitted only once confirmed, for the
  item it named and never for another on screen by then; `busy` holds the
  actions; `actionError` is a v2 `InlineNotice` until the viewer moves on.
  Escape is the dialog's `cancel`, prevented and handled: a busy viewer
  stays, and a confirmation or the ⋯ menu over it takes Escape alone; a
  key in a field of the info, in the menu or in a dialog over the viewer
  is theirs. On a phone (767px and under) the bar is a sticky 60px row
  with a drag handle (a swipe down closes), the photo pinned under it at
  56dvh over the blurred photo, the info scrolling below; an item without
  a preview shows a placeholder in the same frame (`placeholder`,
  `noPreviewText`), a failed one `failedText`. Not ported: `infoKey` (no
  application passed one), the ids as `EntityId` (strings), naive's
  tooltips and dialog provider.
- `PhotoGallery` (v2): the photos of one record on the v2 `Card`: a
  `CardHeader` with the count as its hint and Add photos (and Take a photo
  on a phone) as `CardAction`s; the cover 4:3 shown whole, up to two more
  beside it sharing its height (three cropped 4:3 tiles under it on a
  phone), the last saying "+n"; one alone 16:10, two side by side; a
  `CardEmpty` row with no photos; `Loading`, an `InlineNotice` for an
  error, the refused files and the failed uploads. Files from the picker,
  the camera or a drop from outside the page, filtered by `accept`
  (`PHOTO_ACCEPT`) and cut to `max`; the viewer with Set as cover,
  Download (through `images`, or a same-origin fetch, saved under the
  photo's name) and Delete, asked first; `uploads`, `busy`, `actionError`
  as the root's; the words as props (`addLabel`, `cameraLabel`,
  `emptyText`, `addWord`, `coverWord`, `setCoverLabel`, `downloadLabel`,
  `deleteLabel`, `deleteTitle`, `deleteText`).
- `PhotoThumb` (v2, new to the public API: the root's was internal): one
  small photo as a button "Open `label`" on the inset surface under a 1px
  border on a 10px radius, the brand border under the pointer, the brand
  ring on keyboard focus; the image out of the flow so the parent sizes
  the tile; `whole` shows it entire over a `PhotoBackdrop` (thinginator's
  own `PhotoThumb.vue` was this), `more` writes "+n" over it; `images`.
- `PhotoBackdrop` (v2): the blurred, darkened copy of a photo filling the
  room it leaves in its frame, as the root's.
- `FileDropzone` (v2): the 74px dashed target that is a button (a click
  opens the picker) and takes files dragged in from outside the page, lit
  while they are over it; `title` in bold over `hint` in the monospace;
  `accept` (a MIME type, `type/*`, an extension; everything without one),
  `multiple` (the first replaces otherwise), `activeTitle`, `moreTitle`
  ("Add more files"); the picked files in a `<ul>` under it, 190px at the
  most, each with its type and size and a small quiet danger `Button`
  named "Remove `name`" (`removeLabel`).
- `EntityAvatar` (v2): the picture in a round (or `rounded`, 24% of the
  size) frame, or the name's initials (first and last word; two letters
  of one) in the monospace at 36% of the size; `size` a number (36),
  `tone` neutral · brand, `color`; an image that fails gives way to the
  initials, a new `src` tries again; named `alt` or `name`. Not ported:
  `initials`, the `sm` · `md` · `lg` sizes (no application passed them).
- Exported from v2 too: `PHOTO_ACCEPT`, `matchesAccept` (new to the
  public API), `isOutsideFileDrag`, `trackInPageDrags`, `createAuthedImages`
  (its transport an `ImageTransport`: anything with `request(path, {
  responseType: 'blob' })`, which the kit's `ApiClient` is),
  `useAuthedImage`, `useOwnedObjectUrl`, `formatBytes`, `usePhotoZoom`,
  `PHOTO_ZOOM_MAX`, `decodePhoto`, and the types `PhotoViewerItem`,
  `PhotoViewerAction`, `PhotoViewerConfirm`, `PhotoGalleryPhoto`,
  `PhotoGalleryUpload`, `PhotoGalleryUploadState`, `AuthedImages`,
  `AuthedImagesOptions`, `FormatBytesOptions`.

### Changed

- The photo helpers moved under `src/v2` unchanged (`photos/files.ts`,
  `photos/photoZoom.ts`, `photos/photoDecode.ts`, `photos/types.ts`,
  `composables/useAuthedImage.ts`, `format.ts`); the root re-exports them
  from there, as it did `usePageAutoLoad` in 1.36.0, so an application on
  the root sees the same functions and one module: one drag tracker, one
  decode cache, one image cache whichever entry it imports from. The root
  `PhotoViewer`, `PhotoGallery`, `FileDropzone` and `EntityAvatar` are
  untouched.

### Fixed

- `FilterToolbar` (v2): on a phone a trailing part wider than its line
  (thinginator's sort chip and view toggle, 394px of a 312px line) wraps
  onto another line, 8px below, instead of running past the card's edge
  with the toggle cut off (thinginator3000 #132 wrapped it app-side in
  `.t-toolbar-controls`; it need not now).
- `EquipmentEmptyState` (v2) stacks its glyph over its words when its own
  box is narrower than 560px (a container query), not when the viewport is:
  in a card's side column or a 340px frame on a desktop its two columns
  (540px at the least) overflowed and the words were cut off at the right.
  The title's size follows the box's width as well. As a container it has
  no width of its own: it takes its parent's, so give it a block or a
  stretched parent (as `EquipmentPage` and `PageShell` do), not one that
  sizes itself to its content (an inline-block, an `auto` grid track), where
  it would collapse to its border. In a flex row or a centring flex column
  it takes the full width. Markup: the two parts now sit in
  `.ik-equipment-empty__body` inside the section.

## 1.37.0 — 2026-11-09

A minor release: a v2 card header can carry a summary at the right end of
its title's line. A header without one is laid out as before.

### Added

- `CardHeader` (v2) `aside` and `#aside` (the slot wins): a summary at the
  right end of the title's line ("8 drinks", "1 drink today · 0.1 L water ·
  ★ 5.0"), muted, in the kit's monospace at 12px like the hint, its right
  edge on the card's inset and on the title's baseline; before `#actions`,
  which keep their overhang. Markup in the slot may colour a part. When the
  line cannot hold the title (with its hint or badge) and the aside, the
  aside goes onto a line of its own under the title and the description,
  from the inset, every word kept and wrapped if one line is not enough;
  the title is cut with its ellipsis only when it is alone on its line.
  Nothing overlaps or scrolls sideways. A header without an aside is laid
  out as before.

## 1.36.0 — 2026-11-09

A minor release: the list page's filter layer has v2 twins, the last root
components on thinginator's Things page and in a list page of every other
application.

### Added

- `FilterToolbar` (v2): the row over a list. The v2 `SearchInput` (200px
  at the least, `enterkeyhint="search"` so a phone's keyboard says Search,
  `autocomplete="off"`) takes the width the Filters button and the
  trailing part leave, 10px between the parts; the button is the search's
  height (36px) with a funnel, `filterLabel`'s words ("Filters") and,
  while `activeCount` is above zero, the count in a 16px brand pill;
  `#trailing` (a sort chip, a view toggle) stands at the right end. The
  row is rendered once whatever the width: on a phone (767px and under)
  the trailing part takes a line of its own under the search, 10px below,
  so a page keeps one toolbar and one set of controls (the root hid
  `#trailing` there, and thinginator drew its sort twice to have one on
  each width). Without filter fields there is no button. On a desktop the
  button opens a popover on the top layer under its right end, 6px below,
  320px wide on a 14px radius with the kit's second surface: the fields
  12px apart and a "Reset filters" button (`resetLabel`, disabled at zero)
  under them; focus goes to the first control, Escape closes it and puts
  focus back on the button, a press or focus outside closes it; a Reset
  pressed from the keyboard puts focus on the first control again, since
  it disables itself once the count is zero and a disabled button would
  drop focus to the page with the panel still open; it flips
  above where the screen below is short, slides inside the viewport and
  closes when the button scrolls away. On a phone the panel is a `Modal`,
  which is a bottom sheet there, with Reset and "Done" (`doneLabel`) in
  its footer. `v-model:search`, `v-model:show-filters`, `searchPlaceholder`,
  `searchAriaLabel`, `searchDisabled`; `reset` is emitted by either Reset
  and the application clears its filters (the panel stays open, so the
  user sees them clear). The button is a disclosure (`aria-expanded`,
  `aria-controls`; `aria-haspopup="dialog"` on a phone only, where the
  panel is one). Not ported: `searchInputProps` (the search sets
  `enterkeyhint` and `autocomplete` itself, which is all any application
  passed), `popoverWidth` (the panel is 320px; two columns are two fields
  in a `FormGrid`), `buttonSize` (the button is the search's height, so
  the row is one height), `placement`. The root's `FilterPopover` on its
  own, a filter button without a search (healthinator's
  `ConditionActivityPanel`, movieinator's library), is not offered yet.
- `FilterField` (v2): a filter's caption over its control, the kit's
  monospace at 10px, bold, spaced capitals, muted, 6px above the control.
  A `<label>`, so a click on the caption focuses the one control it holds
  (a `Select`, a `ComboBox`, a `DateInput`) and names it; `group` makes
  it a `<fieldset>` with the caption as its legend, for controls a label
  must not wrap (a `SegmentedPicker`'s buttons, two dates). Not ported:
  `columns` (one application passed it once, healthinator's Symptoms, for
  a min and a max select under one caption: that is `group` around a
  `FormGrid` of the two; a `<label>` around two selects would name and
  focus only the first).
- `SelectChip` (v2): one choice among a few as a pill with the chosen
  one's word and a chevron, 28px tall in the monospace at 12px bold on a
  faint fill under a 1px frame, named for a screen reader as
  "`ariaLabel`: the word" (`placeholder` on the pill while no option has
  the value; a value may be null). Pressing it opens the kit's list panel
  as a popover on the top layer under its right end, 4px below, 160px wide
  at the least, 34px rows with the chosen one in the brand colour and a
  check at its end, a `listbox` of `option`s: Enter, Space or an arrow on
  the pill opens it with the chosen row focused (ArrowUp the last), the
  arrows move, wrapping and skipping a disabled row, Home and End, Enter
  or Space chooses, Escape closes and refocuses the pill, Tab closes and
  moves on. Choosing closes the list and puts focus back on the pill
  first, then emits `update:modelValue` (nothing for the option already
  chosen). On a phone the list is the kit's action sheet on a native
  `<dialog>`: titled with the chip's name, 48px rows, a Cancel row
  (`cancelLabel`), closed at once by a choice; `mobileSheet: false` keeps
  the popover. An option is `{ value, label, menuLabel?, disabled? }`,
  type `SelectChipOption`: `menuLabel` is the row's words when the pill's
  are short for them ("Recently added" for "Added"). The root rendered the
  root `ActionMenu` with a `#trigger` and naive-ui's menu; this one has a
  list of its own, a listbox rather than a menu.
- `AutoLoadMore` (v2): the end of a list that grows with the page, on the
  v2 `Button`. `usePageAutoLoad` watches the row (the composable moved
  under `src/v2`, unchanged, and is exported from v2 too; the root
  re-exports it): the next page is asked for once the row comes within
  `aheadPx` (600) of the bottom of the box the list scrolls in, never
  while a page loads, past the last page, or after a failed one until it
  is retried; a page that added nothing pauses it until the button is
  pressed. While a page loads a 14px spinner and `loadingLabel` in the dim
  text at 13px, the row 48px tall, the words in a `status`; a failed page
  is the pager's error in the danger colour as an `alert` and a small soft
  "Try again" (`retryLabel`); "Load more" (`label`) is shown without an
  observer, after a pause and after a failure, and otherwise kept for the
  keyboard, shown while it has focus. `pager` (anything with `hasMore`,
  `canAppend`, `loadingMore`, `loadMoreError` and `append()`; the root's
  `useCursorPager` fits as it is), `check()` exposed.
- `InfoTip` (v2): a tip under a thing in the page that a touch screen can
  open too, with no naive tooltip. The trigger is a button that looks like
  what it holds (`#trigger`; the brand ring on keyboard focus); the tip
  (the default slot) is a popover on the top layer under the trigger's
  left end, 6px below, 280px wide at the most, the kit's second surface on
  a 10px radius with 8px by 10px of padding, 12.5px type, `role="tooltip"`,
  the trigger `aria-expanded` and `aria-describedby` to it while it is
  open. Flipped above where the screen below is short, slid inside the
  viewport, closed when the trigger scrolls away; `pointer-events: auto`,
  so it works at a row's trailing end where the row's actions take no
  pointer until hovered. Where the pointer can hover, hovering the trigger
  or the tip keeps it open (a 150ms grace covers the gap); where it
  cannot, a tap opens and closes it and a tap elsewhere closes it.
  Keyboard focus that shows a ring opens it, Enter or Space toggles it,
  Escape closes it wherever focus is and only it (heard in the capture
  phase and default-prevented, which is what a native `<dialog>` closes
  on, so a `Modal` around the trigger stays), as the root's. `class`
  and `style` land on the box, every other attribute (`id`) on the
  trigger. Not ported: `placement`, `width` (no application passed them).
- `useAnchoredPopover` (v2, exported): the placing every anchored popover
  of the kit shares, taken out of `ActionMenu` for the four above: a
  `popover="manual"` element `fixed` under its anchor's end (`align`
  start · end), `gap` px below, flipped above where the screen below is
  short and there is more room above (`data-placement`), slid sideways to
  stay `margin` (8) px inside the viewport, no taller than the room it
  has (`minHeight` at the least), placed again on scroll and resize, and
  dismissed (`onDismiss`) once the anchor has scrolled out of sight or a
  pointer goes down outside the popover and `inside`. The owner keeps the
  state and the focus. Types `AnchoredPopover`, `AnchoredPopoverOptions`,
  `PopoverAlign`. The action sheet's look (`src/v2/styles/sheet.css`,
  `.ik-sheet*`) is shared the same way by `ActionMenu` and `SelectChip`.
- Docs: the Filters page of the docs site (two examples), `docs/v2.md`
  rows for the five and two house rules (an anchored popover is
  `useAnchoredPopover` + `sheet.css`; a closed popover's rows are in the
  DOM, so a spec scopes its finder).

### What an application sees

- Nothing until it imports the five from `@inator/ui-kit/v2`: the root's
  `FilterToolbar`, `FilterField`, `SelectChip`, `AutoLoadMore` and
  `InfoTip` are untouched, and the root's `usePageAutoLoad` is the same
  function from a new file.
- A v2 `ActionMenu` is placed by the shared composable and dressed by the
  shared sheet: the same pixels (its own tests pin them); its sheet's
  dialog, panel, title and Cancel row carry `ik-sheet*` classes beside
  their own.
- Moved, a list page's toolbar shows its trailing controls on a phone (on
  a line under the search) where the root hid them, its Filters button is
  36px (the root's 32), its panel opens as a sheet on a phone with Reset
  and Done, and a sort chip is 12px monospace with the chosen row lit in
  its list. A `FilterField`'s caption is 10px (the root's
  `--inator-font-label`), and a click on it focuses the control. The row
  at the end of a list is the same height and words. A tip is the kit's
  own panel, 280px at the most, under the trigger's left end.

### Migrating

- `import { FilterToolbar, FilterField, SelectChip, AutoLoadMore, InfoTip }
  from '@inator/ui-kit'` → `from '@inator/ui-kit/v2'`. Vue drops an
  unknown prop or slot without a word, so these edits go with the path:
  - `FilterToolbar`: `:search-input-props="{ enterkeyhint: 'search',
    autocomplete: 'off' }"` goes (the search does that); `:popover-width`,
    `button-size` and `placement` go. A second copy of what `#trailing`
    holds, drawn for the phone (thinginator's `SortControls` with
    `t-sort--below`, and its `ViewToggle v-if="isPhone"` in the header),
    goes: the one in `#trailing` shows on every width. The fields inside
    are v2 controls (`Select`, `ComboBox`, `DateInput`): a naive `n-select`
    in the panel renders its list at the end of `<body>`, inert under the
    phone's sheet. A `FormStack` around the fields (steaminator) goes: the
    panel spaces them.
  - `FilterField`: a `SegmentedPicker` or two controls under one caption
    add `group` (a `<label>` around buttons would activate the first);
    `:columns="2"` becomes `group` around a `FormGrid` of the two.
  - `SelectChip`: the same props; an option's `menuLabel` stays.
  - `AutoLoadMore`: the same `:pager`; a `CursorPager` from the root fits.
  - `InfoTip`: `class` now lands on the box around the trigger, not the
    trigger button (thinginator's `t-value-chip-trigger`: a rule on the
    button becomes one on `.ik-info-tip__trigger` inside it, or moves to
    the box); `placement` and `width` go.

## 1.35.0 — 2026-11-09

A minor release: the dashboard's figures have v2 twins, the last root
components on thinginator's dashboard and import flow.

### Added

- `MetricCard` (v2): one figure with its name on the v2 `Card`, the same
  surface, frame and 14px corners as every other card. The label in the
  kit's monospace at 10px, bold, spaced capitals, muted, one line cut with
  an ellipsis; the figure under it in the monospace at 24px bold with even
  digits (`valueSize` medium 28px, large 36px), in `tone`'s colour (the
  kit's six: neutral · brand · info · success · warning · danger; neutral
  is the strong text) or `color`'s, a colour of the card's own; more under
  it in the default slot (a sparkline); a meta line last, 12px muted. A
  `value` that is a number is grouped for the locale ("12,345"), null is
  an em dash, a string is as given; `#value` writes the figure itself (a
  unit after it, a signed amount), `#label` the label. The Card's step
  (16px) above and below and its inset (20px, 16px on a phone) at the
  sides, the parts 8px apart; `compact` is 12px above and below, 4px less
  at the sides, 6px apart. `to` makes the whole card a link to that route
  (a new tab on a modified or middle click), `interactive` a button that
  emits `click`: the frame and the surface lift a little under the pointer
  (hover with a mouse only), the brand ring on focus. Otherwise a `<div>`,
  nothing for Tab to stop on; attributes (`aria-busy`) land on the card.
  Types `MetricTone`, `MetricValueSize`. Not ported: `as` (a link is `to`,
  a button `interactive`), `surface` (the card is the Card), `#trend` (no
  application had one).
- `MetricGrid` (v2): a CSS grid of as many columns as fit, each at least
  `min` px (140) and sharing the rest, its gap one card step
  (`--ik-card-step`, 16px: the page's own gap, so a grid of metrics stands
  in a `PageShell` as one of its rows and its cards are as far apart as
  the rows; the root's was 14px). Four cards on a desktop pane are four
  columns; on a phone two fit side by side and a third wraps, and a phone
  too narrow for two of `min` shows one. `columns` caps the count (six
  totals in two rows of three, a modal's two by two) by giving each column
  a floor of its share of the row; fewer cards than the cap stretch to
  fill it. Not ported: `mobileColumns` (the width decides).
- `RankedBarRow` (v2): one line of a ranking. The name (13px, one line,
  cut with an ellipsis; `#leading` an 18px glyph or mark before it,
  decorative; `#label`), a rail (8px, rounded, the kit's second surface)
  with the bar as long as `value` is of `max` in `tone`'s colour (brand
  unless said) or `color`'s, and the figure at the end (the monospace at
  12px bold with even digits, right-aligned, never wrapping): the grouped
  number, `valueLabel`'s words ("$1,240.50") or `#value`'s markup. The
  rail is a `meter` named by the label (`aria-labelledby`), its value of
  its max, its text the figure as shown. Name, rail and figure on one line
  on a desktop (the name 120 to 180px, the figure's column 72px at the
  least so the rails of a ranking line up, 12px between), the rail on its
  own line 6px under them on a phone; rows that follow each other stand
  10px apart, so a card's content needs no grid of its own. `to` makes
  the whole row a link with a `Row`'s hover underlay. Not ported: `tone`
  as a CSS colour (`color` is that; `tone` is one of the kit's six).
- The kit's own value for each semantic tone, declared once:
  `--ik-tone-info-fallback`, `-success-`, `-warning-`, `-danger-` in
  `src/v2/styles/tokens.css`. The kit's shared sheet defines no semantic
  colour (`--color-success` and its kin exist only where an application
  sets them: cookinator3000, dashinator3000 and fitnessinator3000 do, in
  their Tailwind sheets, and cookinator's v2 success is its `#5be7a9`;
  the others do not), so every v2 component that named a tone carried the
  hex as a fallback of its own. A component still reads the shared token
  on its own element, where a scope's override reaches it (`--color-brand`
  set on a wrapper by `inatorBrandCssVars`, or on one button by an
  application), and falls back to the value in `tokens.css`:
  `var(--color-success, var(--ik-tone-success-fallback))`. `ToneChip`,
  `InlineNotice` and `Button` read the fallbacks instead of their copies,
  the same values; the two new components read them with no hex of their
  own.
- Docs: the Metrics page of the docs site (two examples), `docs/v2.md`
  rows for the three; the `PageShell` row no longer compares the step to
  the root's 14px section gap, since the grid now closes it.

### What an application sees

- Nothing until it imports the three from `@inator/ui-kit/v2`: the root's
  `MetricCard`, `MetricGrid` and `RankedBarRow` are untouched.
- Four `--ik-tone-*-fallback` custom properties on `:root` from the v2
  sheet; a v2 chip, notice or danger button is the colour it was, and an
  application's own `--color-success` (and kin), on its root or on a
  scope, still wins where it sets one.
- Moved, a dashboard's grid of metrics is 2px further apart (16px, the
  page's gap, where the root's was 14px), its cards stand on the Card's
  surface with its frame and 14px corners (the root's "inset" card was a
  10px tint), a neutral figure is in the strong text (the root's was
  muted), and a ranking's rails line up at the right end (the figure's
  column has a floor). Rows in a card need no gap of the page's own.

### Migrating

- `import { MetricCard, MetricGrid, RankedBarRow } from '@inator/ui-kit'`
  → `from '@inator/ui-kit/v2'`. Vue drops an unknown prop or slot
  without a word, so these edits go with the path:
  - `MetricCard`: `tone="positive"` → `"success"`, `tone="negative"` →
    `"danger"`; `value-size="sm" | "md" | "lg"` → `"small" | "medium" |
    "large"` (the default is small, so `sm` goes); `surface="page"` goes
    (every card is the Card); `as="button" @click` → `interactive @click`,
    or `to="/accounts"` when the click only navigates (healthinator's
    snapshot cards, mailinator's and netruninator's dashboards); a
    `:color` of the app's own stays.
  - `MetricGrid`: `:columns` stays as the cap (it may go where the count
    is the cap: four cards in `:columns="4"`); `:mobile-columns` goes (a
    phone shows two when two fit; `:min="200"` for one, healthinator's
    marker panel).
  - `RankedBarRow`: `tone="#70a7ff"` → `color="#70a7ff"`;
    `tone="var(--color-brand)"` goes (the default); `:tone="row.color"` →
    `:color="row.color"`; the app's own gap between rows (thinginator's
    `.t-dash__classes { display: grid; gap: 10px }`) goes.

## 1.34.0 — 2026-11-08

A minor release: the ⋮ menu has a v2 twin, the last root component on
thinginator's Thing and Things pages, and a v2 page header keeps its
actions beside a short title on a phone.

### Added

- `ActionMenu` (v2): a `Button` that opens a menu of what can be done to the
  thing beside it. The button is a ⋮ named by `aria-label` ("Actions"), or
  one with `label`'s words and `#icon` before them; `variant` (`soft`, or
  `quiet` at a row's end), `size`, `disabled`. The menu is a popover of the
  kit's list panel on the top layer, under the button's right end 4px
  below it, 160px wide at the least with 34px rows: flipped above the
  button where the screen below is short, slid left to stay 8px inside the
  viewport, closed once the button has scrolled out of sight; it opens
  inside a `Modal` and nothing clips it. On a phone (767px and under) an
  action sheet on a native `<dialog>` instead, as the root's: titled with
  the menu's name, 48px rows, a Cancel row last (`cancelLabel`;
  `mobileSheet: false` keeps the popover); Cancel, the scrim and Escape
  slide it out, a choice closes it at once, so focus is on the button
  before the application hears of it. `options` are items (`key`,
  `label`, `icon`, `tone: 'danger'` for a red row, `disabled`, `to` for a
  link, `onSelect`), `{ type: 'divider' }` lines and `{ type: 'group',
  label, children }` headings. `select(key, item)` is emitted once the menu
  has closed and focus is back on the button, then the item's `onSelect`
  runs: a `ConfirmDialog` the page opens on it takes focus from there and
  gives it back there. For the keyboard: Enter, Space or ArrowDown on the
  button opens with the first item focused (ArrowUp the last); the arrows
  wrap and skip a disabled item, Home and End; Escape closes and refocuses
  the button; Tab closes and moves on. `aria-haspopup="menu"`,
  `aria-expanded`, `aria-controls`; `role="menu"`, `menuitem`,
  `separator`. Types `ActionMenuOption`, `ActionMenuItem`,
  `ActionMenuDivider`, `ActionMenuGroup`. Not ported: the `#trigger` slot
  (the look is the props), `trigger` hover · focus · manual, `placement`,
  `v-model:show`, naive-ui's option fields (a function `label`, `show`,
  `type: 'render'`, a submenu). Docs: the ActionMenu page of the docs site,
  `docs/v2.md`.

### Fixed

- v2 `PageHeader`: the copy kept at least 55% of the width whatever its
  title needed, so on a phone actions wider than 45% dropped under a short
  title and cost the page 36px: thinginator's Things ("Things", 85px, with
  a view toggle and a ⋮, 185px of 366px). The floor is now the smaller of
  55% and the copy's natural width (the longest of its title, description
  and meta row unwrapped), measured by a `ResizeObserver` on the header
  and on the copy's parts (a title that wraps grows taller: words changed
  by a child component, glyphs widened as the kit's font arrives), on each
  render (a new title) and once the fonts are loaded, and handed to the
  sheet as `--ik-page-header-copy`; without an observer (a server, an old
  browser) the floor is the 55% as before. Actions stay on the title's line whenever
  they fit beside the copy's natural width; a title that needs the room
  still drops them under it, 12px below, at the right end.

### What an application sees

- Nothing until it imports `ActionMenu` from `@inator/ui-kit/v2`: the root's
  `ActionMenu` is untouched.
- A v2 `PageHeader` on a phone keeps a toggle and a ⋮ (or two icon
  buttons and a third) on the line of a short title where they dropped
  under it; the header is 36px shorter there. Nothing moves on a desktop,
  nor beside a long title. The header's `<header>` carries a
  `--ik-page-header-copy` custom property once measured.

### Migrating

- `import { ActionMenu } from '@inator/ui-kit'` → `from '@inator/ui-kit/v2'`.
  A `#trigger` slot is gone without a word (Vue drops an unknown slot):
  thinginator's quiet small ⋮ at a timeline entry's end becomes
  `variant="quiet" size="small"`, and a trigger that was the kit's own ⋮
  in a v2 `Button` (ThingsView) is the default and goes. `@select` still
  receives `(key, item)`; an option's `label` is a string (a render
  function is not); `type: 'divider'` and `type: 'group'` + `children`
  stay; an option with `show: false` is left out of the array instead.
  Every other root `ActionMenu` in thinginator (ThingHeader, ClassFieldRow,
  ClassEditorView, ThingMaintenance, ThingDocuments) changes only its
  import path.

## 1.33.0 — 2026-11-08

A minor release: a menu entry can carry a live badge after its label
(cookinator's "Coffee 45%" while a drink pours).

### Added

- `menuItem(label, key, icon, { badge })`: a short text after the entry's
  label, a `MenuBadge` (a ref, a computed, a getter or a string) the menu
  follows while it is open; an empty, blank, `null` or `undefined` value
  shows nothing. At the row's end in the brand colour, 12px JetBrains Mono
  with tabular figures, in the desktop sidebar and the phone drawer; a long
  label gives way to it with an ellipsis. The collapsed sidebar shows an 8px
  brand dot on the entry's icon instead. New types `MenuBadge`,
  `MenuItemOptions`. Docs: `docs/branding.md` § "A live badge after the
  label".

### What an application sees

- Nothing until it passes a `badge`: `menuItem`'s fourth argument is
  optional and entries without it render as before (same text, same
  markup).
- An entry with a `badge` reads as its label and the badge ("Coffee 45%")
  to the keyboard and a screen reader, and its label sits in its own span
  (`.inator-menu-entry__label`) so it can be cut with an ellipsis.

## 1.32.3 — 2026-11-08

A patch release: an app's icon in a v2 button, card header, notice or empty
state sits in the middle of its box.

### Fixed

- v2 `Button` (so `PageAction`, folded or not): a glyph an app passes in an
  `Icon` sat in the top left corner of the button's 16px icon box, since the
  `Icon` is 1em of the button's 14px type and the box did not centre what it
  holds: a pixel up and left of the middle. Most visible on the floating
  page action folded to its 42px square (thinginator's Add thing on a
  phone). The box now centres its contents; a bare `<svg>`, which fills it,
  does not move.
- The same for the other v2 icon boxes, which took a smaller glyph to their
  top left corner: `CardHeader`'s `#icon` (17px box, an `Icon` 1.5px up and
  left), `CardAction`'s glyph (17px, 1.5px), `InlineNotice`'s `#icon` (16px,
  1.5px), `EmptyState`'s `#icon` (36px, 11px; 28px compact, 7px). No
  application passes an `Icon` there today.

## 1.32.2 — 2026-11-08

A patch release: 1.32.1's fix passed over too much.

### Fixed

- v2 `Card` (1.32.1): every element among a card's children that was not
  one of its parts was passed over at the card's ends, so markup of the
  app's own beside a part counted for nothing: a `CardHeader` over a body of
  the app's own (thinginator's History) took the step under it instead of
  half, 8px more; rows or an add row before a footer line of the app's own
  took their closing padding, content after a line of the app's own its
  opening step. Now only what renders nothing is passed over: a `<dialog>`
  (a `Modal` or `ConfirmDialog` declared in the card), a `<template>`, a
  `<script>`, a `<style>`, a `hidden` element; anything else counts as
  1.32.0's `:first-child` / `:last-child` did. The same holds outside a card
  (a modal's body, a `ListSection`'s frame), where a dialog beside rows now
  leaves their ends as well. The rules weigh what they did, two classes.

## 1.32.1 — 2026-11-08

A patch release: the ends of a v2 card with a modal inside it.

### Fixed

- v2 `Card`: a `Modal` declared inside the card (it renders its native
  `<dialog>` in place, after the card's parts) took the card's closing
  space: the last of one row's hover underlay sat on the bottom edge (0
  instead of half a step), an empty card's add row kept half a step under
  its words instead of the step, a header-only card ended half a step
  short; a `<dialog>` before the parts did the same at the top. The ends of
  a card are now its first and last parts (`CardHeader`, `CardContent`,
  `CardRows`, `CardEmpty`): any other element among its children moves
  neither. Outside a card (a modal's body, a `ListSection`'s frame) the
  rows keep their place among the children as before. A dialog declared
  *between* two parts still separates them: declare it after them.

## 1.32.0 — 2026-11-08

A minor release: the page frame has a v2 twin, the four root components
every page still imported from the root once its cards, rows, forms and
notices were on v2. In the root, only the floating action's fill changes
(Fixed).

### Added

- `PageShell` (v2): the page's `<main>`, owning the page's margins so no
  page sets them: 26px above the header and a 16px gutter at each side on
  a desktop, 18px and 12px on a phone (with the Card's inset, a card's text
  sits 36px and 28px from the pane's edge); its rows (a `PageHeader`,
  cards, a notice) one card step apart (`--ik-card-step`, 16px; the root's
  14px) in one column as wide as the pane; 48px under
  the last row and the phone's safe area, 96px while a `PageAction` floats
  over the page, so the last row scrolls out from under the button.
  Attributes land on the `<main>`. Not ported: `paddingBottom`, `maxWidth`,
  `contentClass`.
- `PageHeader` (v2): the page's `<h1>` (25px bold on a 28px line that
  breaks anywhere, so a login wraps instead of running off a phone), 14px
  in from a 3px brand bar 30px tall; `eyebrow` (12px monospace capitals 6px
  above the title; the bar then covers both, 48px), `description` (the
  root's `subtitle`, as a prop and a slot; 14px muted 7px under the title,
  no wider than 680px), `#meta` (a wrapping row 8px under that), `#title`.
  `#actions` is rendered once, in a box the title's line tall at the right
  end, so a 28px `CardAction` fits and a 32px `Button` overhangs it 2px
  above and below (the root centred the actions on the whole copy block,
  which thinginator's Thing header overrode: #113); the copy keeps at least
  55% of the width, and actions that need more drop under it, 12px below,
  still at the right end: on a phone a ⋮ and a toggle stay on the title's
  line, a "Save changes" beside a ⋮ drops under a long name. Not ported:
  `#mobile-actions`, `collapseActionsOnMobile`.
- `PageAction` (v2; the root's `ResponsivePageAction` with its
  `FloatingActionButton`): the page's primary action, in a `PageHeader`'s
  `#actions`. A primary `Button` in the row on a desktop; on a phone a
  floating button instead, fixed at the right gutter 14px above the bottom
  (and the safe area), 42px tall with a 12px radius and a shadow, on the
  body so no scrolling pane clips it. Once the page has scrolled 96px it
  folds to its icon (a 42px square; the `label` is its name and its
  tooltip) and opens again at the top; without an `#icon` it keeps its
  label. One or the other is rendered, never both. `label`, `disabled`,
  `loading`, `to`, `#icon`; `click`. Not ported: `floatingHidden` (a v2
  `Modal` is a `<dialog>` on the top layer, so the button is under its
  backdrop and inert while one is open), `floatingCompact`,
  `collapseAfter`, `size`, `ariaLabel`.
- `DashboardHeader` (v2): a `PageHeader` whose title is the greeting for
  the hour and the `username` (in the brand colour, on one line, cut with
  "…", the whole of it its tooltip), whose description is the day with its
  ISO week in the kit's monospace, in `locale`'s long form (the browser's
  `Intl`), kept current by the minute; `#meta`, `#actions`, and
  `#description` for a day written another way. `dashboardGreeting`,
  `dashboardDateLabel` and `dashboardIsoWeek` are exported. Not ported:
  `range` and `rangeLabel` (the root's `RangePicker` in the header:
  segments on a desktop, a chip opening a sheet on a phone; v2 has no chip
  and sheet yet, so a range is a `SegmentedPicker` the page binds in
  `#actions`), the root's date-format setting.
- The four on a page of the interactive documentation (Page frame), and
  in the status table of `docs/v2.md`.

### Fixed

- A floating page action was see-through since 1.31.0: a primary button
  became the brand at 12% over the surface it sits on, and the root
  `FloatingActionButton` (so `ResponsivePageAction` on a phone) sits on
  whatever scrolls under it, so a card's text or a photo showed through it.
  It, and the v2 `PageAction` floating on a phone, now bring their own
  surface, the raised level (`--color-surface-raised`, what floats over the
  page): the brand at 12% over it at rest, the disabled grey at 10% over it
  when disabled, opaque either way. Under the pointer and pressed they were
  the brand, opaque, already.

### Migrating

Edits when an import moves from `@inator/ui-kit` to `@inator/ui-kit/v2`,
since Vue drops an unknown prop or slot without a word:

- `<PageShell :padding-bottom>`, `max-width` and `content-class`: delete
  them; the shell's margins are its own (96px under the last row on a
  phone while a `PageAction` stands, 48px otherwise). A class on the shell
  still lands on the `<main>`; a class for the content column has no home
  (lay the page out inside the column, in an element of the page's own).
  Its rows are one card step apart, 16px, where the root's were 14px: an
  application's own gap between a page's cards (a wrapper's `gap: 14px`, a
  `--inator-page-section-gap` read) is `var(--ik-card-step)`.
- `<PageHeader subtitle>` and `<template #subtitle>` are `description` and
  `#description`; unrenamed, the line is gone.
- `<template #mobile-actions>` is gone, and `collapse-actions-on-mobile`
  with it: put the phone's controls in `#actions` with `v-if="isPhone"`
  (`useMediaQuery` on `IK_MOBILE_BREAKPOINT`) and the desktop's with
  `v-if="!isPhone"`; a control for both stands once. Unrenamed, the phone
  has no actions. A ⋮ menu that was in both slots is written once. The
  actions now centre on the title's line, not on the copy block: an
  application's `align-items: flex-start` override of the root header goes.
- `<ResponsivePageAction>` is `<PageAction>`: drop `floating-hidden` (a
  `Modal` covers the button), `floating-compact`, `collapse-after` and
  `size`; `label`, `disabled`, `loading`, `#icon` and `@click` are the
  same. A `Button variant="primary"` that was the page's action ("Save
  changes") may be a `PageAction` as well, and float on a phone.
- `<DashboardHeader :range :range-label>` (steaminator3000's
  `DashboardContent.vue`, its reporting period; todoinator3000's
  `DashboardView.vue`, its timeline range) has neither prop: the page
  binds a small `SegmentedPicker` in `#actions` to the range's `value` and
  `options`, with the old `range-label` as its `aria-label`, and three
  things the root's `RangePicker` did come back to the page: a click on
  the current segment is a no-op there (guard `select` against the current
  value if a reselect reloads), the picker named the sheet (there is no
  sheet), and on a phone the root showed a chip opening a sheet on the
  greeting's line, where the segments now drop under the greeting (v2 has
  no chip and sheet yet). The date is the browser's long form for
  `locale`, not the application's date-format setting; `#description` for
  the application's own.

## 1.31.0 — 2026-11-08

A minor release: the dark surfaces are one elevation scale, and a card's
parts split its vertical step in halves, on a step of 16px. No prop, slot,
export or token goes away; one token is new. Every page looks different,
so the effects an application sees are listed below.

### Added

- `--color-surface-raised` (`#1d1d20`): the colour of what floats over the
  page, between the card and `--color-surface-2`. `Modal`, `ConfirmDialog`,
  the root `ModalCard` and confirm dialog, the phone sheets and
  `ResponsiveDrawer` are painted with it; `--inator-sheet-background`
  defaults to it.
- `--inator-app-chrome-background` (`#0f1012`): the shell's own colour, the
  desktop sidebar and the phone top bar, darker than the canvas. `AppLayout`'s
  Naive `siderColor` mirrors it.
- The scale on a page of its own in `docs/branding.md` (Surfaces).

### Changed

- The dark palette ("Designer"). A higher layer is lighter:
  `--color-surface-0` (the canvas, and now `body`) `#18181c` → `#131316`;
  `--color-surface-1` (cards) `#1d1d20` → `#18181c`; raised `#1d1d20`;
  `--color-surface-2` (popovers, menus, toasts, a row's tile, a select's
  list) `#222226` → `#212125`; `--color-surface-inset` `#17171b` →
  `#141418`; `--color-bg-2` (the old sidebar colour) is now the canvas.
  `--color-border` `#2a2a2e` and `--color-divider` `#1f1f23` stay. Naive's
  `bodyColor`, `cardColor`, `popoverColor` and the layout colours follow
  through `AppLayout` (`modalColor` stays `#1d1d20`, now the raised level).
- Fills that sit on a surface are white at 3% over it: a v2 control
  (`--ik-control-background`, was 5%; its 8% boundary stays), a
  `FormSection`'s band (was surface-2) and both `ToggleField`s (the root's
  was 2.5%, v2's 2.5%). A `FormSection` itself is transparent (was
  surface-1), so it is the card or the modal it stands on.
- A primary button (v2 `Button variant="primary"`, the root `ActionButton`)
  is the brand at 12% over whatever it sits on. It was mixed into
  `--color-surface-1`, so in a modal or on the canvas it was a card-coloured
  patch; on a card it paints the same as before.
- `--ik-card-step` 14px → 16px, and everything inside a card that was 4px or
  10px is half the step (8px): the header's strip under the title, a
  content's top under a header, `CardEmpty`'s padding, a `CardRows`' own top
  and bottom and the content beside it, and a row's padding and hover
  underlay inside `CardRows`. So a row's hover underlay sits half a step
  from the title, from the card's sides and from its bottom, and the title
  is one step from the first row's tile. A `Row` outside `CardRows` keeps
  its own 10px; the inline inset (20px, 16px on a phone) does not change.
- `EmptyState`'s two steps above and below are 32px (were 28px); its 14px
  between the description and the actions stays.

### What an application sees

Measured in Chromium on a 372px card:

- A card with a header and content: +6px (92 → 98). A card with no header,
  or only a header: +4px.
- A card of rows: a 1-row list +6px (108 → 114); a 3-row list about the same
  (220 → 218); each row in `CardRows` 4px shorter (56 → 52). That includes
  the rows in a `Modal` body and in a `ListSection` (3 rows: 178 → 174).
- `EmptyState`: +8px when its content is taller than the 150px minimum.
- Every page, sheet and modal changes colour; a modal is now lighter than
  the card it opens over, and the sidebar darker than the page.

### Migrating

Nothing has to change. An application that copied a kit value into its own
CSS now misses the scale or the step, and should read the token instead:

- A spacing copied from the old card (4px or 10px beside `CardRows`, a
  `CardHeader` or a `CardEmpty`, or 14px for the step) is
  `calc(var(--ik-card-step) / 2)` or `var(--ik-card-step)`. Known on `main`:
  thinginator3000 `ClassBlock.vue` (`.c-block__values + .c-slot` 4px top,
  `.c-slot:has(+ .c-block__quiet)` 4px bottom), cookinator3000
  `RecipeTiles.vue` (the empty line's 10px top, the grid's 0).
- A surface copied as a hex (`#18181c` as the page, `#1d1d20` or `#222226` as
  a card or a panel, `#131316` as the sidebar) is the token for that level:
  `--color-surface-0`, `-1`, `-raised`, `-2`, `--inator-app-chrome-background`.
- A box an app paints in `--color-surface-2` inside a modal is now one step
  above the modal; one painted `--color-surface-1` inside a modal is darker
  than it.

## 1.30.0 — 2026-11-07

A minor release: three more root components have a v2 twin, the three
every application still imported from the root once its cards, rows and
forms were on v2. Nothing in the root changes.

### Added

- `InlineNotice` (v2): a notice in the page's flow, where the words belong
  (a failed save under its form, a warning above the rows it is about). A
  tinted strip in the tone's colour, the words at 13px on an 18px line, 8px
  above and below and 12px in: one line is 36px tall with its frame, a
  control's height, so one in a form stack lines up with the inputs. `tone`
  info · success · warning · error (`success` is new; the default is `info`,
  the root's was `warning`); `title` a bold line above the words; `message`
  the words without a slot; `#icon` a 16px glyph on the first line;
  `#actions` (the root's `#action`, named as every other v2 actions slot) a
  small `Button` at the strip's right end, beside the words in a 340px side
  column and under them where there is no room. The browser announces it: a
  `status` for an info or a success, an `alert` for a warning or an error,
  as a toast of the same tone (the root raised an alert for an error only);
  `role` overrides it.
- `ToneChip` (v2): the same pill, in the kit's monospace at 11px, 24px tall
  (`compact` 20px at 10px), never wrapping, cut with an ellipsis where its
  box ends. `tone` neutral · brand · info · success · warning · danger,
  `dot`, `color`, `#leading`. A label, not a control: a `<span>`; the
  root's `as` is not ported (a chip that does something is a small
  `Button`).
- `EmptyState` (v2): the state of a page with nothing on it yet, or one
  that cannot show what was asked for, filling a `Card`: everything centred
  on the card's middle, two card steps above and below, 150px tall at the
  least; `#icon` (36px, brand colour) above the `title`, the `description`
  (no wider than 48ch) under it, `#actions` (one primary `Button`) under
  that, the default slot for more. The card is its frame, so no dashed box
  of its own as the root drew inside `PageCard`. `compact` (a boolean, as
  `Loading`'s; the root's `size="compact"`) for a list filtered to nothing.
  Not ported: `as`, `interactive`. Not the per-row `CardEmpty`.
- The three on a page of the interactive documentation (Notice, Chip,
  EmptyState), and in the status table of `docs/v2.md`.

### Migrating

Four edits when an import moves from `@inator/ui-kit` to
`@inator/ui-kit/v2`, since Vue drops an unknown slot or attribute without
a word:

- `<InlineNotice>` with no `tone` was a warning; add `tone="warning"` (the
  v2 default is `info`).
- `<template #action>` on a notice is `<template #actions>`; unrenamed, the
  button is gone.
- `<ToneChip as="button" @click>` (a filter-reset chip) becomes a small
  `Button`; left unchanged, it is a span that answers a mouse click and
  nothing else: no button role, no Tab stop.
- `<EmptyState size="compact">` is `<EmptyState compact>`; its `as` and
  `interactive` are gone the same way (the one thing to do is a `Button`
  in `#actions`).

## 1.29.0 — 2026-11-07

A minor release: a live stream survives its access token. Nothing existing
changes unless an application asks for it; the Equipment client does.

### Added

- `openEventStream` takes `revokedEvent` (`'revoked'` for backend-kit's
  `event_stream`). backend-kit rechecks a stream with the access token it was
  opened with, so every stream got `revoked` within an access token's life
  (10 minutes) while the session was fine, and the page said to sign in
  again. With the option the event is not delivered: the stream reopens at
  once through the application's request, with the current or a refreshed
  access token, and stays up for the caller. It ends only when the reopen is
  refused (a 401 after a failed refresh, a 403), as any refusal does, or on
  the third revoke in a row with no event between them, with
  `revoked: true` on the reported `EventStreamError`.
- `eventStreamEndMessage(failure)`: "Live updates stopped: sign in again to
  resume them" for a 401 or a revoked end, the failure's message otherwise.

### Changed

- `createEquipmentClient`'s streams reopen on `revoked` instead of ending,
  and ask the user to sign in again only when the reopen is refused or keeps
  being revoked. An application on it gets this by upgrading.

## 1.28.0 — 2026-11-07

A minor release: the kit's own messages are v2 toasts, and the scaffold shows
them. Nothing an application does changes; one it mounts itself stays
harmless.

### Changed

- `BatchRunner`, `BatchActionBar`, `CopyButton` and `SignUpPage` raise their
  messages through the v2 `Toaster` (`useToast`) instead of naive-ui's
  `useMessage`, and no longer need `NMessageProvider`. The words, tones and
  timing are the same: a success or an info stands 4s, a warning 6s, an error
  8s. Nothing to do in an application: `AppScaffold` shows them (below).

### Added

- `AppScaffold` and `AppLayout` render a v2 `Toaster` themselves, on the
  public and the private branch alike, so the kit's own toasts (and an
  application's `useToast` calls) are shown on the sign-up page as on a
  private one without the application mounting one. Two `Toaster`s on a
  page draw one column (the first set up; the next takes over when it
  goes): an application's own set up after the scaffold's, inside
  `AppScaffold`'s slot as thinginator3000's or after it as cookinator3000's,
  shows nothing twice and can be dropped at leisure; its props have no
  effect, since the scaffold's column is the one that draws (one placed
  before `<AppScaffold>` would draw instead, with its own). The ×'s name
  for a screen reader is `AppScaffold`'s and `AppLayout`'s new
  `toast-dismiss-label` ("Dismiss"). An application on neither scaffold
  mounts one `Toaster` at its root, outside any branch that hides its public
  pages.

## 1.27.0 — 2026-11-07

A minor release: two v2 card pieces take what their root counterparts had.
Nothing existing changes.

### Added

- v2 `CardAction` takes `to`: a link to a route with the action's look, as
  the root `CardAction` has, so a header action such as "All things"
  renders a real `<a href>` (a new tab on a middle click, a URL to copy)
  instead of a button that pushes the route. `click` is emitted either way;
  `disabled` leaves the link inert.
- v2 `CardEmpty` takes `interactive`: with `false` the row only says what is
  not there ("Nothing ends in the next 60 days."), the same words on the same
  line, no plus, no button, nothing for Tab to stop on. Until now an app
  hand-made that line in `CardContent`.

## 1.26.0 — 2026-11-06

A minor release: the hooks fitnessinator3000's Equipment page needs to run on
the v2 Equipment components. Nothing existing changes; every hook is optional.

### Added

- `EquipmentWizard` (and `EquipmentPage`, which passes them on):
  `choiceBlocked(manifest)` disables a provider's choice and shows why
  ("Add gateway first") in place of its action; `choiceAction(manifest)`
  names the action ("Add" for a device without settings); `draftProblems(manifest,
  draft)` is the application's own check of settings it renders itself, and
  keeps Save and Test connection disabled while it finds any;
  `canChangeSecrets: false` hides secret fields from a person the server
  would refuse (backend-kit's `may_change_secrets`); for them a provider
  with a required secret is a blocked choice («Needs a secret you cannot
  set»), and a refusal on a hidden secret is said above the buttons. A
  single provider that is blocked shows its choice instead of opening.
- `EquipmentWizard` slot `before-fields` (`EquipmentPage`:
  `wizard-before-fields`), before the provider's settings; it and `extra`
  also get `errors` (the server's per-field refusals), `problems` (from
  `draftProblems`) and `disabled`.
- `EquipmentConfigForm` prop `secrets` (default true): false leaves the
  secret fields out.
- `EquipmentCards` (and `EquipmentPage`): `hasDiagnostics(item)`; false
  leaves out that card's diagnostics action (a gateway with no event feed).

## 1.25.0 — 2026-11-06

A minor release: the Equipment page, the browser half of
inator-backend-kit's `equipment` module (1.8.0). Nothing existing changes.

### Added

- v2 Equipment components (docs/equipment.md), reproducing fitnessinator3000's
  equipment page: `EquipmentPage` (cards or the empty state, Add equipment,
  the wizard, diagnostics, delete), `EquipmentCards` with live state,
  `EquipmentEmptyState`, `EquipmentWizard` (choose a provider, its settings
  form, Test connection before saving, per-field refusals from the server,
  ask before leaving a changed form), `EquipmentConfigForm` (rendered from
  the provider's manifest; a stored secret is never shown again, left out
  unless retyped, removed only with its own switch, and a typed one is wiped
  when the dialog closes), `EquipmentDiagnosticsModal` (state, freshness,
  metrics, the event feed following the diagnostics stream) and
  `EquipmentStatus`; `useEquipment`, `useEquipmentDiagnostics`, the form
  helpers and the wire types. `/api`: `createEquipmentClient(api)` over the
  backend kit's equipment routes, with both event streams. Provisional with
  the backend kit's API until fitnessinator3000 runs on it.

## 1.24.1 — 2026-11-06

A patch: nothing lights up under a finger.

### Fixed

- No tap highlight: Android Chrome tinted every tappable element blue on
  touch, since the kit never set `-webkit-tap-highlight-color`. The base
  sheet sets it transparent on `html`. The controls whose only press
  feedback on a phone was that tint now have a pressed (`:active`) state of
  their own: `SoftButton`, v2 `CardAction`, `SegmentedPicker` options, the
  control buttons (clear, step, calendar) and the toast ×.
- v2 `Toaster`: a × tapped, clicked or pressed no longer holds the toast or
  hands its focus to the next one. Holding a timed toast and the hand-off on
  leaving are for the keyboard (`:focus-visible`); from a pointer they kept
  the toast, or the next one, up for good and, in browsers that paint script
  focus, put a ring on its ×. A pointer's focus holds nothing and is dropped
  on leaving.

## 1.24.0 — 2026-11-06

A minor release: Web Push notifications, the browser half of
inator-backend-kit's `push` module. Nothing existing changes.

### Added

- Web Push, the browser half of the backend kit's `inator_backend_kit.push`
  (docs/push.md). `inatorPushServiceWorker()` (`/vite`) writes `/sw.js`: it
  shows the backend's notifications, replaces one with the same tag, closes
  exactly the notifications of a withdrawn tag, and on a click focuses the app
  (asking it to go to the message's same-origin `url`) or opens it there.
  `inatorPushServiceWorkerSource()` is the same script for an app's own
  worker. v2: `usePushNotifications` (permission, subscribe and unsubscribe
  against the backend routes, re-sync on start, a new server key handled),
  `registerPushServiceWorker` (clicks reach the router), `pushSupport` and
  the `PushNotificationsRow` settings row, which says why it cannot be
  switched on in an iPhone tab, a browser without push or after a block.

## 1.23.1 — 2026-11-06

A patch: a toast's text that wraps. Nothing in the root changes.

### Fixed

- A v2 toast whose text wraps kept its box at the full width the words did
  not fill, so the × stood at that edge, away from the text. Once a toast
  stands, `Toaster` reads its text line by line and gives the box the
  longest line's width: the toast shrinks to the words and the × stands
  next to them. A text on one line is left as it was.

## 1.23.0 — 2026-11-05

A minor release: the three naive pieces an application still reached for
once its forms and dialogs were on v2. Nothing in the root changes.

### Added

- `Toaster` + `useToast()` (v2): a word after an action. `success`, `info`,
  `warning`, `error` `(text, { duration? })` add one; a handle's `dismiss()`
  or its × takes it away. The queue is the module's own, so there is no
  provider: one `Toaster` at the application's root shows every toast,
  including one raised before it mounted. The column is a manual popover on
  the top layer, re-shown as each toast arrives; while a `Modal` is open it
  renders inside the top open dialog, so it stands over it and is not
  inert: an error raised by the dialog's Save can be read and dismissed. A
  success or an info is a `status` and stands
  4s; a warning is an `alert` for 6s, an error for 8s; `duration: 0` stays.
  A timed toast stands while focus is inside it (its × reached with Tab),
  and runs its full duration again once focus has left, so it never expires
  under a keyboard user and drops their focus to the body. A toast that
  leaves with focus inside it (its × pressed from the keyboard, its handle
  dismissed by the app) hands the focus to the next toast's ×, else back
  where it came from, else to the dialog's panel: never to the body.
- `Progress` (v2): a rail with the done part in the brand colour, `value`
  of `max` (clamped), `height` (8), `active` for a sheen while the job runs,
  `value: null` for a job of unknown length. A `progressbar` with
  `aria-valuenow`; `label` names it when nothing beside it does.
- `Icon` (v2): an inline box of 1em (or `size` px) around the `<svg>` in its
  slot, in the current colour, on the baseline. Decorative unless `label`
  names it, which makes it an image.

### Fixed

- Tests only, nothing published changes: a failing assertion on a happy-dom
  node no longer eats the machine. node:assert renders both sides of a
  failed comparison through every getter to a depth of 1000, so one red
  `assert.equal(document.activeElement, button)` walked the whole document;
  in a mounted app one test process grew to 88 GB before the kernel killed
  it. Every test now imports `tests/support/assert.mjs`. It compares exactly
  as node:assert does, but a failure renders both values bounded, with DOM
  values shown as short labels (`<button.ik-btn>#3`) wherever they sit. A
  test fails if any test file imports `node:assert` directly.

## 1.22.1 — 2026-11-04

A patch: the question's focus after the browser closes it. Nothing in the
root changes.

### Fixed

- A v2 `ConfirmDialog` the browser closed on its own (the Escape Chromium
  stops honouring) and that stays, because the answer is not taken before
  its transition is over (the held-Escape rule), had its focus on the ×:
  `showModal()` put it there on the re-show, and since 1.22.0 nothing moved
  it to Cancel afterwards. The re-show now places it on Cancel first. Seen
  on a dirty `Modal` with Escape pressed in a 50ms/300ms rhythm: "Discard
  changes?" stood with its × ringed.

## 1.22.0 — 2026-11-04

A minor release: the question's two answers from the keyboard. Nothing in
the root changes.

### Added

- `ConfirmDialog` (v2): an arrow key (any of the four) moves focus to the
  other answer, from the ×, either button or the content, so → Enter
  confirms without Tab; Home is Cancel, End the confirm. A modifier leaves
  the key to the browser, and a text control in the content keeps its keys
  (they move its caret). docs-site says so on the Modal page.

### Fixed

- A v2 `Modal` and `ConfirmDialog` place focus as they open, before the
  first frame, not once the transition is over: `showModal()` had put it on
  the × (the first control in the DOM) for 220ms first, and that showed
  with its ring when the keyboard was the last thing used (Escape asked
  "Discard changes?", then a click outside asked again). `useDialog` gains
  `shown`, called right after `showModal()` and on a reopen inside the
  leave (the element still open, so `showModal()` does not run again);
  `opened` stays for the end of the transition. A `Modal` body rendered
  with the open flag (`<template v-if="record">` set together with `show`)
  is not there yet when `shown` runs: its first control takes focus as it
  renders, still before the first frame.

## 1.21.0 — 2026-11-04

A minor release: the last control a form in a `Modal` needed. Nothing in
the root changes.

### Added

- `ComboBox` (v2): a choice from a list one types into: one value, or
  several as chips (`multiple`, an × each, Backspace removes the last),
  filtered by label, or with `filterable` off by the application on
  `search` (the list is then `options` as given, so a server may match on
  anything), `creatable` for tags (what was typed is offered as "Add …"
  and emitted as `create`; a created value is the typed string),
  `clearable`, `loading`, groups. A combobox for the keyboard: arrows,
  Enter, Escape. Its list is a popover of its own on the top layer (the
  Popover API), placed under the control (over it on a short screen), as
  wide as it, following it on scroll: never clipped by a scrolling body,
  and usable inside a `Modal`, where a naive select's menu is inert.
  Replaces `NSelect filterable` / `multiple` / `tag` and the root's
  `FormSelect` for a form on v2.
- docs-site: a ComboBox example on the Forms page.

## 1.20.0 — 2026-11-04

A minor release: a long form's sections and a picker's parts, in v2.
Nothing in the root changes.

### Added

- `FormSection` (v2): one section of a long form as a card of its own: a
  45px band with the title, the section's actions and an × that takes it
  off (unless `fixed`); taken off, it folds to a strip as tall as the band
  saying what Save clears, with Undo. Focus moves to the control taking the
  pressed one's place. `lit` outlines it for a moment, `name` is its
  `data-section` (thinginator's `FormBlock` + `ThingFormSection`, #141).
- `SearchInput` (v2): a `TextInput` of type search with a magnifier, named
  "Search".
- `ListSection` (v2): a group of rows to pick from: a heading line (title,
  count, a note at the right edge) and the rows in a frame (12px radius,
  text 14px in), with an `#empty` line (thinginator's `f-group` / `f-list`).
- `Row` `selected` (v2): a row of a list to pick from, a ring at its end and
  a brand check when chosen, `aria-pressed` on the button, `aria-current` on
  a link (`to`).
- `Loading` (v2): a spinner and a word, a status; `compact` inside a list.
- docs-site: a FormSection and pickers page.

### Fixed

- `Modal` and `ConfirmDialog` (v2) grow from half their size, not from
  92%: at 92% the growth from the press that opened them (1.19.0) could not
  be seen, and naive's modals grow from half.

## 1.19.1 — 2026-11-04

### Fixed

- A v2 `Modal` and `ConfirmDialog` grow from the button itself, not from
  the panel's nearest edge: `useDialog` no longer clamps the press to the
  panel's box, so a transform origin past the panel's edge (where the
  button usually is) pulls the panel out of the button, as the root's naive
  modals did. Seen on the docs-site: a dialog grew from its own corner,
  thinginator's naive modal from the button.

## 1.19.0 — 2026-11-04

A minor release: the clean layer's form controls. Nothing in the root
changes.

### Added

- The v2 controls, native elements in one look (`src/v2/styles/control.css`:
  36px tall, a 9px radius, a faint fill with a 1px boundary that lights in
  the brand colour on focus and in the danger colour inside an invalid
  `Field`; nothing changes under a resting pointer, so the root's #109
  cannot happen): `TextInput` (`#prefix`, `#suffix`, `clearable`, `mono`),
  `TextArea` (grows between `minRows` and `maxRows`), `NumberInput` (reads
  what is typed, a comma for the point; `null` while empty; settles to
  `min`, `max` and `precision` when the field is left; arrows step;
  `stepper` adds − and +; `prefix`/`suffix`), `DateInput` (`yyyy-MM-dd` or
  `null`, the browser's own picker, `clearable`, a placeholder while
  empty; a click on the date focuses a part of it to type into, the
  calendar opens from the glyph, `pickerLabel`), `Select` (the browser's `<select>`; a
  value keeps its type; `group`, `placeholder`, `clearable`; on a desktop
  where the browser hands the list over, `appearance: base-select`, it is
  the kit's panel and rows (`src/v2/styles/popup.css`, the one look of
  every list the kit draws: it fades in from 4px up, the chevron turns
  while it is open), elsewhere the browser's own in the dark, and a phone
  keeps the system's picker), `Toggle` (a 40×22 switch,
  `role="switch"`), `ToggleField` (the switch with its name and a note, per
  state with "On: " / "Off: "), `Checkbox` (16px, `indeterminate`,
  `description`), `RadioGroup` + `Radio` (one name, the value typed as
  given), `SegmentedPicker` (arrows move the choice; the chosen segment's raised
  look is a thumb that slides to it; `tone`, `icon`, `fit`).
  A select and a date open inside a `Modal` and as the system's on a phone.
- `Field` marks itself `.ik-field--invalid` with an `error`, which colours
  the control's boundary.
- `parseNumber` (v2): what a person typed, as a number or `null`.
- docs-site: the Forms page lists every control; the Modal form example uses
  them.

### Fixed

- A v2 `Modal` and `ConfirmDialog` come in with their transition in every
  browser: the closed look is flushed before the open class lands (a frame
  after `showModal()` with no style read between gave the transition
  nothing to go from, and the dialog just appeared). They grow from the
  press that opened them (the button, a row), as the root's naive modals
  did: `useDialog` sets the panel's transform origin from the last pointer
  press within a second, the centre otherwise.

### Not here

- A list to search through, several choices, tags (`NSelect` filterable,
  multiple, tag): the ComboBox, next. The root's `FormSelect` stays for
  those.

## 1.18.0 — 2026-11-04

A minor release: the clean layer's dialogs and form layout. Nothing in the
root changes.

### Added

- `Modal` (v2): a dialog on a native `<dialog>`, opened with `showModal()`,
  so the browser keeps the page behind it inert and the focus inside and
  gives focus back on close; no focus trap of the kit's own. A centred card
  (`size` narrow · compact · medium · default · wide: 480 to 980px) on a
  desktop, a bottom sheet on a phone (a grab handle, swipe down to close,
  kept above the on-screen keyboard). 22px inset throughout (18 on the
  sheet, 16 under 640px), the title 18px from the top, a body that scrolls
  and a footer that does not. Every way out (Escape, the ×, a click outside,
  a swipe, `requestClose`) goes one way: never while `busy`, and with `dirty`
  only once "Discard changes?" is answered. Focus lands on the body's first
  control, never the footer's. `tall` keeps one height while a list filters;
  a `CardRows` in the body runs edge to edge. Emits `after-enter`,
  `after-leave`; exposes `requestClose()`. Everything outside is inert while
  it is open: a naive popover (select menu, date picker) cannot be used
  inside; the v2 controls to follow draw theirs inside.
- `ConfirmDialog` (v2): a question with two answers (`confirm`, `cancel`),
  `tone="danger"` for a deletion; Cancel takes focus so Enter never confirms
  by accident. Opens over a `Modal` (its "Discard changes?" is one), with no
  dialog provider.
- `ModalFooter` (v2): the actions right-aligned, 36px tall; on a sheet
  stacked, 44px, the primary first.
- `Button` (v2): `variant` primary · soft · quiet, `tone` neutral · danger,
  `size` small · medium · large (28 · 32 · 36px), `loading`, `iconOnly`, `to`.
  One component for the root's `SoftButton` and `ActionButton`.
- `Field` (v2): the caption 6px over the control, the error 6px under it
  (`role="alert"`); `group` for a fieldset. No `surface`: a v2 control owns
  its look.
- `FormStack`, `FormGrid` (v2): fields one under another (14px), or side by
  side in equal columns (12px; one column at 480px and under).
- `IK_MOBILE_BREAKPOINT`, `useMediaQuery` (v2).
- docs-site: Modal and Button/Field/Form pages; `docs/v2.md` status rows.

## 1.17.2 — 2026-11-04

### Fixed

- `CardHeader` (v2): a header that is the card's last child ends with the
  step (14px) it began with, so a card that is only its heading has the
  title as far from the bottom edge as from the top (it ended 4px under the
  title's line, the strip meant for a content or a row that never came;
  thinginator "Parts & slots").

## 1.17.1 — 2026-11-03

### Fixed

- `Row` (v2): its actions stay shown while one of them holds focus, so a
  menu opened from a row's ⋮ keeps its trigger in view after the pointer
  has moved into the menu (thinginator #98).

## 1.17.0 — 2026-11-03

A minor release: the clean layer (`@inator/ui-kit/v2`) and its first
components, the card family, with interactive documentation. Nothing in the
root changes.

### Added

- **v2, the clean layer**: `@inator/ui-kit/v2` (+ `@inator/ui-kit/v2.css`),
  components written without the root's workarounds, each owning its
  geometry; `ik-*` classes and `--ik-*` tokens, so the DOM says which layer
  a thing is. A v2 module imports only v2 and `vue` (a test holds the line);
  the root may use v2, never the reverse. `style.css` and `style/core.css`
  include the v2 sheet after the legacy rules. `docs/v2.md` keeps the rules
  and the status of every root component; `npm run v2:status -- <dir>`
  counts an application's imports from each layer.
- `Card`, `CardHeader`, `CardContent` (v2): one vertical step (14px) from
  the edge to the title, from the title to the first line and from the last
  line to the edge; the inset at the sides (20px, 16px on a phone); a header
  action's glyph on the inset, not its button; no line under the header.
  `CardHeader` takes `title`, `hint` and `#actions`; contents stack with one
  step between them; a card without a header starts with the step.
  (thinginator Thing page: every card had been assembled from `PageCard`,
  `SectionHeader` and a body of its own, and no two came out the same.)
  `CardHeader` also takes a `badge` (the hint as a chip), a `description`
  (one muted line under the title) and an `#icon` before the title.
- `CardRows`, `Row`, `RowTile` (v2): a list inside a card, edge to edge on
  the inset, no line between rows, the hover underlay where it is seen
  (`.045`), a row's actions on hover with a mouse and always on a touch
  screen. A `Row` is one button, or one link with `to` (a new tab on a
  modified or middle click, `activate` only on a plain one); `RowTile` is the
  36px leading tile, `dashed` for a row that adds. A content before or after
  rows keeps one step between them.
- `CardAction` (v2): the 28px icon button with no chrome at rest, named by
  `label`, which is also the browser's tooltip; the icon in the default slot.
- `CardEmpty` (v2): the one row an empty card offers to fill it, the plus in
  the brand colour and the words muted; the same in every card.
- Interactive documentation: `npm run docs:dev` opens `docs-site/`, a page
  per v2 component with live examples and their source, under the brand of
  any application (a theme switch with every Inator's colours).

## 1.16.1 — 2026-10-29

A patch release for screen readers (familyinator3000 audit 2, C-P3-3 and
C-P3-4). Nothing changes on screen.

### Fixed

- `ModalCard` has one heading, its title, at level 2. naive-ui's card header
  and its inner wrapper both said `role="heading"` with no level, and the
  outer one held the close button, so a dialog was read as «Name forms
  close», «Name forms» and, on a phone sheet, «Name forms» once more. The
  dialog is still named by its title. A card without a title has no heading,
  also on a phone sheet or with only a subtitle (the kit's own title element
  was an empty level-2 heading there, and named the dialog with nothing).
- The kit's decorative icons are hidden from assistive technology
  (`aria-hidden`): the menu's, the search field's, the steppers', the drop
  zone's, the photo viewer's and gallery's, and those inside buttons that
  carry their own label. naive-ui draws every `NIcon` as `<i role="img">`, so
  each was an unnamed image in graphics navigation. `SelectChip`'s check
  keeps its name («selected»). An application's own `n-icon` beside words
  needs `aria-hidden="true"` the same way.

## 1.16.0 — 2026-10-25

A minor release: forms ask before unsaved changes are thrown away, file drop
zones ignore drags that start inside the page, and a tooltip a touch screen
can open (thinginator3000 audit C2, E1, E4; the same in every app).
Nothing changes for an app until it binds `dirty` or uses `InfoTip`; the drop
zone fix applies with the bump.

### Added

- `ModalCard` and `ResponsiveDrawer` take `dirty`. While it is true, Escape,
  a click on the mask, the close button and a swipe of the sheet ask
  "Discard changes?" (the kit's confirmation, Keep editing / Discard) before
  closing, and the form stays as it was on Keep editing. Their default and
  footer slots pass `requestClose` (also on the component's ref) for the
  form's Cancel, which then asks the same way. `discard-prompt` rewords the
  question; `warn-on-unload` (default true) makes a reload or leaving the
  page ask the browser's "Leave site?" while the form is open and dirty.
- `useDiscardGuard({ dirty, active?, prompt?, warnOnUnload?, route? })`: the
  same question and unload warning for surfaces that are not a kit dialog (a
  full-page editor's Cancel). `route: true` also asks before the router
  leaves the page or reuses it for another path (not for a query change).
  Without a dialog provider it falls back to the browser's `confirm()`.
- `InfoTip`: a tooltip that opens on hover where the pointer can hover (and
  stays open while the pointer moves onto it and reads it), on a tap where it
  cannot, on keyboard focus and with Enter or Space. Escape closes an
  open tip wherever focus is, and only the tip, not a dialog around it. Use it instead of a raw
  `n-tooltip`, which a touch screen never opens.
- `trackInPageDrags` and `isOutsideFileDrag` are exported for an
  application's own drop target (`PhotoGallery` already used them).

### Fixed

- `FileDropzone` no longer takes a picture dragged inside the page as a new
  upload (Chromium hands such a drag over as a file); it accepts files
  dragged in from outside the page only, as `PhotoGallery` does.
  familyinator, healthinator and steaminator get the fix with the bump.

## 1.15.0 — 2026-10-25

A minor release: `ToggleField` gains per-state notes (#138).
Nothing changes for apps that do not use them.

### Added

- `ToggleField` takes a note per state, `on-description` / `off-description`
  (#138). It shows the one for the current state and starts it with «On: » /
  «Off: », so every app follows the same rule for switches whose note changes
  with them (familyinator #98). `description` (one note
  for both states) is unchanged.

## 1.14.1 — 2026-10-25

A patch release: `SoftButton` keeps the `aria-label` it is given on a button
or link with visible text (#136; familyinator #111).

Upgrading: nothing looks different, but every text `SoftButton` that passes
`aria-label` is now announced by that label instead of its text. Before
bumping, check each one: the label must contain the visible text as it is
shown, ideally at its start (WCAG 2.5.3; docs/migration.md, section 6). A
sweep of the apps' main branches on 2026-10-25 found 19 such buttons; these
five fail and need a new label (or none) with the bump:

- cheatinator3000 `frontend/src/views/live/LiveRadarView.vue:262`: shows the
  selected session, named "Choose an active session" (the session drops out
  of the name);
- cheatinator3000 `frontend/src/components/radar/RadarPreferencesCard.vue:370`:
  "Refresh catalog" / "Refreshing…", named "Refresh tarkov.dev catalog";
- cheatinator3000 `RadarPreferencesCard.vue:379`: "Clear images" /
  "Clearing…", named "Clear image cache";
- cheatinator3000 `frontend/src/components/radar/ItemFilterPresetsSection.vue:290`:
  "Import JSON", named "Import item filter presets from JSON";
- cookinator3000 `frontend/src/components/ShoppingListButton.vue:87`: "On the
  list", named "`<title>` is on the shopping list".

### Fixed

- `SoftButton` (the button and the `to` link) set `aria-label` only when
  `icon-only` was on, so a text button dropped it and its accessible name was
  just its text: a chip reading «Андріївна» with
  `aria-label="Patronymic: Андріївна (from father)"` was announced as
  «Андріївна». The label now names it with text too; an icon-only button is
  unchanged, and a text button without `aria-label` is still named by its
  text. Covered by DOM tests for both element kinds, red on 1.14.0.
- `TablePagination`: its page-size button, which reads «25 / page», is named
  «25 / page, rows per page» (it would have become «Rows per page: 25»,
  without its visible text, now that the label reaches the button).

## 1.14.0 — 2026-10-25

A minor release: the sign-in backdrop's art moves to the applications, the kit
keeps the frame (an application, not the kit, decides its
backdrop). Minor rather than patch: `AuthBackdrop` takes the
app's art in a new default slot and an `art` prop, and the nine kit variants
are deprecated. Nothing is removed, so 1.x consumers bump without changes.

Upgrading: nothing to change, and nothing looks different. An app that
passes `backdrop="…"` keeps its art; move it into the app (below) on the next
bump.

### Added

- `AuthBackdrop` without a `variant` draws the application's own art from its
  default slot in the shared frame: the brand glow, the tilted faint field box
  (opacity .075, .055 at 640 px and below), the vignette, `aria-hidden`, no
  pointer events, behind the card; with `prefers-reduced-motion: reduce` CSS
  animations and transitions inside the art stop. `art="lines"` and
  `art="trace"` draw thin line art over the whole page, untilted, as the kit's
  own line variants are drawn: `lines` at the `netrun` network's strength
  (.11), `trace` at the `health` / `fitness` trace's (.13). An app passes it
  through `AuthPageTemplate`'s `#background` slot, which `SignInPage` /
  `SignUpPage` forward (docs/branding.md, "The backdrop"). Browser tests: the
  app's art matches the `money` field's opacity and tilt at 1280 and 390 px,
  `art="lines"` / `art="trace"` match the `netrun` / `health` boxes (opacity,
  transform, place), the art stays behind the card and out of the pointer's
  way, holds still under reduced motion.

### Deprecated

- `AuthPageTemplate`'s `backdrop` prop and `AuthBackdrop`'s `variant` with the
  nine kit arts (`dash`, `fitness`, `health`, `mail`, `money`, `movie`,
  `netrun`, `todo`, `steam`; `AuthBackdropVariant`). They keep working
  unchanged throughout 1.x and carry a TypeScript `@deprecated` tag. Each app
  moves its art into its own code on its next kit bump; they are removed in
  2.0.0.

### Changed

- The publish workflow runs on Node 22.23.4 (was 22.23.2), the fleet's Node
  line since runtime-images node-22.23.4-r7. The package itself is unchanged.

## 1.13.0 — 2026-10-24

A minor release: back and forward return a page to where the reader was
(ui-kit#131). Minor rather than patch: scroll restoration is new behaviour of
`installInatorRouterLifecycle` (on by default, `scrollRestoration: false`
turns it off) and `installScrollRestoration` / `INATOR_SCROLL_ROOT_SELECTOR`
are new exports. No contract is removed, so 1.x consumers bump without
changes.

Upgrading: nothing to change. A page opened by a link now starts at the top;
before, the shell's content element kept the previous page's offset (a long
detail opened from far down a list opened scrolled down). An application test
that drives a real `createWebHistory` router and asserts a scroll offset after
a navigation sees the new offsets.

### Added

- Back and forward return the page to its scroll offset (ui-kit#131;
  healthinator: in the phone PWA a swipe back to Labs
  landed at the top). Under `AppScaffold` a page scrolls in the shell's
  content element, not the window, so vue-router's saved position never
  applied, and a list's rows arrive after the page renders.
  `installInatorRouterLifecycle` now remembers the offset of every history
  entry and restores it on back/forward once the page is tall enough (up
  to 2 s, stopping when the reader scrolls); a new page starts at the top, a
  `#hash` link scrolls to its element, a query change keeps the offset, and a
  reload keeps its place. On the phone and the desktop alike; every
  application that installs the lifecycle (all of them) gets it on its next
  bump. `scrollRestoration: false` turns it off; `installScrollRestoration`
  and `INATOR_SCROLL_ROOT_SELECTOR` are exported from `/runtime` for an
  application without the lifecycle. See docs/app-runtime.md.
- The desktop content's scroll element has the class
  `ak-app-desktop-content-scroll` (the phone's is
  `ak-app-mobile-content-scroll`).

## 1.12.0 — 2026-10-24

A minor release: a date and time format the user chooses once, kit
formatters that write it, and a Settings card that offers it (ui-kit#129:
in an English browser every time read "4:57 PM").
Minor: `useDateTimeFormat`, `formatDate`, `formatTime`, `formatDateTime`,
`formatMonth`, `formatDayHeading` and `DateTimeFormatSettings` are new
exports. Until a user chooses, both formats are Auto, which writes what 1.11
wrote, so 1.x consumers bump without changes.

Upgrading: nothing is required. To offer the choice, put
`<DateTimeFormatSettings />` on the Settings page, and write the
application's own dates with the kit formatters (they replace
`Intl.DateTimeFormat(undefined, …)` helpers; a `YYYY-MM-DD` day stays that
calendar day). The choice is stored in localStorage (`inator.timeFormat`,
`inator.dateFormat`), so it is per browser and per application.

### Added

- A date and time format preference: **Time** Auto / 24h / 12h and **Date**
  Auto / `24 Oct 2026` / `24.10.2026` / `2026-10-24`. `useDateTimeFormat()`
  holds it as two writable refs; a change re-renders every date on the page
  and reaches the application's other tabs. 24h and 12h set the locale's
  `hourCycle`, so midnight reads "00:05" or "12:05 AM".
- `formatDateTime`, `formatDate`, `formatTime`, `formatMonth` and
  `formatDayHeading` (root entry) write a timestamp, ISO instant, `Date` or
  `YYYY-MM-DD` day in that format: "24.10.2026, 15:05", "2026-10-24 15:05",
  "Sat, 24 Oct 2026", "Today". Options: `timeZone`, `locale`, `empty`,
  `seconds`, `timeZoneName`, `weekday`, and `preference` for a preview.
- `DateTimeFormatSettings`: a drop-in Settings card with both choices (each
  date option labelled with today in that format) and the time now in them.

### Changed

- Kit components write dates in the chosen format: `TimeAgo`'s tooltip,
  `MeasurementExplorer` (history, month headings, the selected event, the
  date-only precision note and the chart's axis), `DashboardHeader`'s date,
  token and invite dates older than 30 days, and `FilterDateRange`'s fields.
  In Auto they read as before, except that `TimeAgo` given a `YYYY-MM-DD`
  day now shows that day instead of the previous evening's midnight west of
  UTC. Native date inputs keep the browser's format.

### Development

- happy-dom 21.0.4 (GHSA-834v-8h66-3h79, high) and fast-uri 3.1.9
  (moderate) for the tests and build tooling; the published package's
  dependencies are unchanged.

## 1.11.0 — 2026-10-23

A minor release: the main menu is reachable by the keyboard and opens in a
new tab, a failed request no longer shows the browser's words, and a new
`LoadFailure`. Minor rather than patch: `LoadFailure`, `isNetworkFailure`
and the `unreachable` option are new exports and props (capabilities); the
menu and the copy return to what they should have done. No contract is
removed, so 1.x consumers bump without changes.

Upgrading: an application test that expected the browser's "Failed to fetch"
in a message now reads "Couldn’t reach the service. Check the connection and
try again."; an `unreachablePrefix` written to stand before the browser's
words now stands alone for a network failure (movieinator3000's two pass
complete sentences). `menuItem`'s `label` is now a render function, as
naive-ui's `MenuOption` allows; code that read it as a string must keep its
own copy of the text.

### Added

- `LoadFailure`: a page whose load failed shows the message and a «Try
  again» button that emits `retry` (`retrying` makes it busy). Most
  applications wrote this notice and button themselves (an `InlineNotice` or
  an `EmptyState` with Retry).
- `isNetworkFailure(error)` (`/api`): the request never reached the server.

### Changed

- The main menu is reachable by the keyboard (familyinator audit
  2026-10-22, C-P2-4). A `menuItem` with a route key (`/…`) is a link to
  it: Tab reaches it, Enter opens it, a Ctrl/Cmd, Shift or middle click
  opens the page in a new tab, and the selected entry is
  `aria-current="page"`. Action keys (`__logout`) and `menuGroup` headers are
  buttons. A plain click still emits `menu-select` and selects as before;
  the look is unchanged (the keyboard focus rings the row). Every application
  on `AppScaffold` gets it on its next bump.
- A request that never reached the server reads "Couldn’t reach the
  service. Check the connection and try again." in `requestFailureMessage`,
  `signInError`, `registrationError` and the default copy of
  `useCursorPager`, the credential manager and `BatchRunner`; it used to end
  with the browser's words ("… Failed to fetch"). New option `unreachable`;
  an `unreachablePrefix` that is set now stands alone for a network failure.
  HTTP errors keep the server's message.

## 1.10.0 — 2026-10-22

A minor release: `PhotoViewer`'s filmstrip scrolls by the wheel and has
arrows, and the viewer's chrome is lighter glass, on phones too. It also
fixes a zoom bug. Minor rather than patch: the strip's wheel and arrows and
the phone's glass are new behaviour (capabilities), not a return to the
documented one; no contract changes, so 1.x consumers bump without changes.

### Added

- `PhotoViewer` (desktop): a vertical wheel or trackpad scroll over a
  filmstrip that overflows scrolls it sideways (its own sideways scroll stays
  as it is); a strip that fits passes the wheel on as before. While it
  overflows, a 30px glass arrow at each side scrolls it by about its width
  and hides at its end. The arrows are a mouse's (`tabindex="-1"`): the
  keyboard pages, and the strip keeps the current photo in view. Phones
  have no strip, as before.

### Changed

- `PhotoViewer`'s glass is lighter, as familyinator3000's tree: the viewer
  sets `--inator-glass-mix: 55%` and `--inator-glass-filter: blur(20px)
  saturate(160%)` on its root (the kit's default is 88 %, which hardly
  showed). The arrows and the filmstrip take 55 %; the top bar and the info
  panel, which carry text, 75 %, so their text keeps 4.5:1 (AA) over a white
  and over a black photo (at 55 % the muted lines over a white photo fell to
  about 3.5:1). The counter and the zoom percent are in the strong text
  colour (they were muted and regular). Zoomed in over a white page, the
  panel's muted lines are about 3:1 (4.6:1 at 88 %); the rest stays above
  4.5:1.
- On a phone the top row and the info are glass too, over a blurred copy of
  the photo that now fills the screen behind them (they were opaque
  `--color-surface-1`). The info reaches the screen's bottom edge however
  short it is.

### Fixed

- `PhotoViewer`: a photo paged to opens at 100 %, centred. The arrows sit on
  the stage, so a quick double-click on one (a user clicking through) paged
  twice and the stage's double-click zoomed the photo it landed on to 250 %
  (familyinator3000: zoom one photo to 140 %, page on, and on the way round
  that photo, then the one after it, came back at 250 %). A double-click or
  a double-tap now zooms only when both presses were on the photo on
  screen with nothing between them: a press on an arrow, or another photo
  on screen, starts the count again (on a two-photo album a quick
  double-click pages there and back while the other photo decodes, and the
  photo on screen never changes).

## 1.9.0 — 2026-10-22

A minor release: `InteractiveRow` can be a link, and its leading avatar or
icon sits on the row's centre.

### Added

- `InteractiveRow` takes `to` (a router location). Its main part is then an
  `<a href>`: a plain click navigates in the application and emits
  `activate` (a listener that prevents the default keeps the page), while
  Ctrl/Cmd/Shift/Alt+click, a middle click and the long-press menu are the
  browser's (a new tab, a window, a download) and emit nothing. The `actions` slot stays
  outside the link. Without `to` the row is the button it was. See
  [migration.md, `InteractiveRow`](docs/migration.md).

### Fixed

- The `leading` slot centres its content on the row: an inline-level
  avatar or icon (familyinator3000's portraits, naive's `n-icon`) sat on the
  text baseline, about 3px above the row content's centre. Rows whose leading
  child is inline-level move down by that much; a block child is unchanged.

## 1.8.0 — 2026-10-22

A minor release: the kit fonts draw Cyrillic. Inter and JetBrains Mono were
Latin-only subsets, so Ukrainian and Russian text fell back to `system-ui`
next to Latin text in Inter. On a desktop whose system font has no 500
(DejaVu Sans, Segoe UI) a 500 Cyrillic name looked the same as a 400 one
(familyinator3000's tree cards).

Minor rather than patch: it adds a capability (two new package assets and
`@font-face` rules, Cyrillic at every weight) and changes no existing
contract. Pages with Cyrillic text change their metrics: Inter is wider than
DejaVu Sans or Segoe UI, so an app with fixed widths measured on the system
font should check its longest Cyrillic labels.

### Added

- `Inter-Variable-Cyrillic.woff2` (26 KB) and
  `JetBrainsMono-Variable-Cyrillic.woff2` (11 KB): the same font versions as
  the Latin files (Inter 4.1, JetBrains Mono 2.305), subset to
  `U+02BC, U+0300-0301, U+0400-045F, U+0490-0491, U+04B0-04B1, U+2116`
  (Ukrainian і ї є ґ and the apostrophe ʼ, Russian, Belarusian, №). Each is a second `@font-face` of its
  family with the same weights and `font-display`. A browser downloads it
  only for a page with Cyrillic text. See
  [branding.md, "Fonts — self-hosted"](docs/branding.md).

### Changed

- The Latin faces state their `unicode-range` (the Latin subset), so the
  browser takes Cyrillic glyphs from the Cyrillic face and not from
  `system-ui`. An app that inlines the kit's `@font-face` rules into an SVG or
  canvas export must take every rule of the family, and load the Cyrillic
  face by a Cyrillic sample (`document.fonts.load('500 12px Inter', 'Ґї')`).
- The font sources are pinned (Inter `v4.1`, JetBrains Mono commit
  `02bb50b0`) and so is fonttools (4.67.0): the documented commands
  reproduce all four files byte for byte.

## 1.7.0 — 2026-10-21

A minor release: cheatinator3000's draggable radar windows become one kit
component, `FloatingPanel`, for a second user (familyinator3000's tree View,
whose settings had outgrown their popover), and long phone sheets scroll again.

### Added

- `FloatingPanel`: a non-modal glass window over a full-bleed canvas or map,
  for settings or inspector windows; forms stay in `ModalCard`. Props `show`
  (`v-model:show`), `title`, `subtitle`, `width` (the most it takes; it
  shrinks to the surface's width − 24), `surface` (the element it centres on
  and stays inside; the viewport by default), `closeLabel` and `phone`
  (`'sheet'` by default, or `'window'`); slots for the body and a `footer`.
  One window at a time: it opens centred on its surface every time, drags by
  its header with the pointer or the arrow keys and stays inside the surface,
  closes on Escape, × and a pointerdown outside, and gives focus back to its
  opener. The menus, popovers, tooltips and pickers that its content opens
  count as inside with no application-side `:to`, and so does a modal opened
  from it. Its body scrolls past the surface's height − 24
  under a fixed header and footer. It is a `role="dialog"` without
  `aria-modal`, on `.inator-glass` at the kit's 88 % mix, with no transition
  under `prefers-reduced-motion`. Below the mobile breakpoint it is the kit's
  bottom sheet (`phone: 'sheet'`), or stays a window (`phone: 'window'`). See
  [migration.md §12, "Floating panel over a canvas"](docs/migration.md).
  Covered by browser tests (Chromium).
- The type `FloatingPanelPhone`.

### Fixed

- A content-height bottom (or top) `ResponsiveDrawer`, the default height,
  whose content is taller than its cap now scrolls its body under its header
  and above its footer. The drawer had only a max-height, so naive-ui's
  `height: 100%` wrappers inside it grew with the content and the drawer cut
  them off: the last controls, and a footer, could not be reached by touch or
  otherwise (familyinator3000's "Tree view" sheet). Covered by a browser test
  (Chromium, touch), red on 1.6.0.

### Upgrading

- Pin `@inator/ui-kit@1.7.0`. No application has to change anything.
- The sheet fix reaches every content-height phone sheet at the next repin:
  in the fleet today cookinator3000's `ChangeSheet` and `PlanSheet`,
  fitnessinator3000's `ProgramStartDrawer`, and moneyinator3000's
  `DashboardPrivacyMenu` and `EnvelopeDetailDebtYearPanels` sheets. Sheets
  with `height-preset="viewport"`, a fixed `height` or `full-viewport` were
  not affected.
- cheatinator3000 can replace its two radar popovers (map and player
  preferences, item filters) and their use of `useDraggableFloatingPanel`
  with `FloatingPanel` at its next repin. The preferences would become a
  bottom sheet on a phone unless they pass `phone: 'window'`. Its player
  windows (a stack the page positions and raises, which stays open on a
  click on the map) are not a fit and keep the composable.

## 1.6.0 — 2026-10-21

A minor release: one photo viewer for every app. `PhotoViewer` is the
full-screen viewer chosen for familyinator3000 on 2026-10-21 (desktop:
variant B with the info panel open; phone: variant A's layout), and
`PhotoGallery`'s lightbox now opens it.

### Added

- `PhotoViewer`: one photo at a time, full screen, out of `items`
  (`PhotoViewerItem`: preview, thumbnail, original, title, meta lines,
  description), with `v-model:index`. On a desktop a glass bar on top holds
  the counter, the zoom pill, the application's actions, (i) and ×; the photo
  fits the room the chrome leaves over a blurred copy of itself, with glass
  arrows, a 300px info panel (open by default, remembered with
  `useStoredChoice`) and a filmstrip centred under the photo. On a phone the
  row sits on top (a swipe down on it closes), the photo is pinned under it
  and the info scrolls below; pinch, double-tap and a sideways swipe replace
  the zoom buttons and the strip, and actions that do not fit go into ⋯.
  - The frame never changes size, and paging never blinks: the photo stays
    until the next has decoded, the neighbours are preloaded, and a stale
    load is dropped.
  - Zoom (wheel, pinch, double-click/-tap, the buttons, `+` / `-` / `0`, up to
    6×) is in the top bar, so the photo's bottom-right corner (a film's date
    stamp) is never covered; a pan stops where the photo's edge meets the
    frame's.
  - Actions (`PhotoViewerAction`) are icon buttons with tooltips; one with a
    `confirm` asks in the kit's centred confirmation first and is emitted
    only once confirmed. `busy` holds them and the close; `action-error`
    shows without moving the stage.
  - Originals load once zoomed in (`originals="zoom"`, the default) or as
    soon as a photo is shown (`originals="open"`); never for the neighbours.
  - Items without an image show a placeholder in the same frame. The `info`
    slot adds the application's part of the info.
  - A modal dialog (`role="dialog"`, `aria-modal`, `label`) that keeps focus
    and returns it to the opener; ←/→ page, Esc closes; drawers and dialogs
    the application opens from it stack above it.
  See [migration.md §9, "Photos: `PhotoViewer`"](docs/migration.md), with how
  familyinator's `MediaViewer` maps onto it. Covered by behaviour tests and
  a layout test (Chromium, 1280×800, 390×844 and 360×740).
- `PhotoBackdrop` is exported: the blurred copy of a photo that fills the
  room it leaves in its frame.

### Changed

- `PhotoGallery`'s lightbox is now the full-screen `PhotoViewer` instead of a
  `ModalCard`. Its actions are icon buttons in the top bar: Set as cover
  (was "Make cover"; hidden on the cover, which the info marks as Cover),
  Download and Delete. **Delete asks in a centred dialog** ("Delete this
  photo?") instead of a second tap on the button; `delete` is still emitted
  only once it is confirmed. The info shows the file name and the size. Its
  props and events are unchanged.

### Upgrading

- Pin `@inator/ui-kit@1.6.0`. Nothing is required: `PhotoGallery`'s
  lightbox is the viewer now, with the same props and events.
- Apps with a viewer of their own (familyinator3000's `MediaViewer` and
  `ZoomImage`) can move onto `PhotoViewer` and drop it.

## 1.5.0 — 2026-10-21

A minor release: glass surfaces for chrome that floats over a canvas move
from cheatinator3000 into the kit, for a second user (familyinator3000's tree).

### Added

- `.inator-glass`: a translucent surface with a brand-tinted border, a soft
  shadow and a backdrop blur, for toolbar buttons, legends and panels over a
  full-bleed canvas or map. Never for page cards, forms or popups. A `button`
  or `a` with the class takes the strong border and a more opaque fill on
  hover with a mouse (not after a tap on a touch screen).
  `.inator-glass-control` is a control inside a glass surface, with hover
  and pressed (`aria-pressed="true"`) fills.
- Tokens `--inator-glass-mix` (88 %), `--inator-glass-filter` (`blur(16px)`),
  `--inator-glass-border`, `--inator-glass-border-strong`,
  `--inator-glass-shadow` and `--inator-glass-control-background` (with
  `-hover` and `-pressed`). The background and the filter are computed on each
  surface, so a page that sets `--inator-glass-mix` or `--inator-glass-filter`
  on a container moves every glass surface inside it. See
  [migration.md §12, "Glass surfaces over a canvas"](docs/migration.md).
  Covered by a layout test (Chromium) that pins the computed fills, filters
  and borders.

### Upgrading

- Pin `@inator/ui-kit@1.5.0`. No application has to change anything: the
  classes apply only where an application adds them.
- cheatinator3000 can replace the tokens and classes of its
  `radar-glass.css` with the kit's at its next repin
  (`.radar-glass-surface` → `.inator-glass`, `.radar-glass-control` →
  `.inator-glass-control`); its popover variant stays local. Its
  `--radar-glass-background` and `--radar-glass-background-hover` have no kit
  token, by design (the kit computes the background on each surface): the
  places that use them outside the classes either take `.inator-glass` or
  keep a local value built on `--inator-glass-mix`.

## 1.4.2 — 2026-10-21

A patch release: a `PageHeader`'s phone actions had no space between them.

### Fixed

- `PageHeader` at 767px and below: the `#mobile-actions` slot laid its
  controls out edge to edge, while the desktop `#actions` row keeps them 8px
  apart. familyinator3000's People page has a sort chip and a ⋮ menu there,
  and on a phone the two touched. The phone row now has the same 8px gap.
  A header with a single phone action looks the same as before. Covered by
  a layout test (Chromium).

### Upgrading

- Pin `@inator/ui-kit@1.4.2`. An application that spaced its phone header
  actions itself can drop that rule.

## 1.4.1 — 2026-10-21

A patch release: 1.4.0's phone rule for a `SectionHeader` with a hint
outranked an application's own rules for its header.

### Fixed

- `SectionHeader` at 420px and below: the 1.4.0 rule that keeps the actions
  of a header with a hint at the top had the specificity of three classes
  (`:has()` counts its argument), so an application's two-class rule for its
  header lost to it. familyinator3000's `.fam-head-inline`, which keeps the
  hint on the title's line and centres the actions, dropped them 2.5px below
  the title. The rule has one class's specificity again, as before 1.4.0.
  Covered by a layout test (Chromium).

### Upgrading

- Pin `@inator/ui-kit@1.4.1` rather than 1.4.0. Nothing else changes.

## 1.4.0 — 2026-10-21

A minor release: `CardAction`, a card's or a row's action as a plain icon,
moves from thinginator3000 into the kit.

### Added

- `CardAction` (props `label`, `icon`, `disabled`, `to`, `page`; event
  `click`): one 17px icon in a `tiny` `quiet` `SoftButton`, with no button
  chrome until it is hovered. The label is its accessible name and its
  tooltip with a mouse; under `(hover: none)` the tooltip is off, so a tap
  does not leave it over the popup it opened. `to` makes it a link. `page`
  gives it the size and look of a `PageHeader`'s ⋮ `ActionMenu` button.
  Attributes go to the button. See [migration.md §6](docs/migration.md).
  Covered by DOM tests and layout tests (Chromium).

### Changed

- `SectionHeader` at 420px and below keeps its actions centred on the title
  when it has no hint. Until now every header aligned them to the top there,
  so a 28px or 32px action sat 2–4px below the middle of a one-line title.
  A header with a hint, which wraps the hint onto a line of its own, keeps
  them at the top as before.
- `PhotoGallery`'s Take a photo and Add photos actions are `CardAction`s;
  they look and behave as before.

### Upgrading

- Pin `@inator/ui-kit@1.4.0` and update the consumer lockfile in a separate
  application PR.
- thinginator3000: delete `frontend/src/components/CardAction.vue` and import
  `CardAction` from `@inator/ui-kit` in every file that imports
  `CardAction.vue` (on 2026-10-21: FormBlock, ThingDocuments, ThingTimeline,
  ThingPhotos, DashboardView, ThingView); the props, the `page` variant and
  the `click` event are the same.
- Other applications: replace an icon-only `SoftButton` inside an
  `n-tooltip` in a card header or a row with `CardAction`, keeping its
  `aria-label` as the `label`.

## 1.3.0 — 2026-10-21

A minor release: `ModalCard` keeps a long form's actions in view on a
desktop, and its body inset becomes a public variable (#112).

### Added

- `--inator-modal-body-inset`: the `ModalCard` body's side padding, 22px on
  the card, 18px on the sheet, 16px on both at 640px and below. A row runs
  edge to edge with `margin-inline: calc(-1 * var(--inator-modal-body-inset))`.
  The body's padding is set from it. Covered by a layout test (Chromium).

### Changed

- `ModalCard` renders `#footer` under the scrolling body on the centred card
  too, as the phone sheet already did; until now the card left it at the end
  of the body, where a long form scrolled Cancel/Save away. The footer has a
  divider, 16px above its actions and 20px (16px at 640px and below) under
  them, and the body keeps 22px under its last field, so a short form looks
  as before. A `ModalFooter` in it, also inside an element filled by
  `Teleport`, drops its own margin and divider. `#footer` content that
  renders nothing leaves no footer. The phone sheet is unchanged. Covered by
  layout tests (Chromium).
- Visible in the kit: the `PhotoGallery` lightbox's actions (Cover, Make
  cover, Download, Delete) sit in that footer, under a divider, instead of
  directly under the photo.

### Upgrading

- Pin `@inator/ui-kit@1.3.0` and update the consumer lockfile in a separate
  application PR, then delete the workarounds this release makes redundant:
  thinginator3000's `frontend/src/styles/modals.css` sticky footer rule
  (`.n-card-content > :is(.inator-modal-footer, .t-modal-footer):last-child`
  and its `.t-modal-footer > .inator-modal-footer` reset) and its
  `--t-modal-pad` copies (use `--inator-modal-body-inset`; `.t-modal-bleed`
  becomes `margin-inline: calc(-1 * var(--inator-modal-body-inset))`). Its
  `.t-modal--tall` rule that pushes a body-end footer down with
  `margin-top: auto` no longer matches anything: the footer is under the body.
- App CSS that targets the desktop footer inside the body
  (`.n-card-content > .inator-modal-footer`) no longer matches: the footer is
  not in the body.

## 1.2.1 — 2026-10-21

A patch release: `FormField group` spaces its caption and controls, and
`ModalCard` moves focus inside once it has opened (#115).

### Fixed

- `FormField group`: the caption, a `<legend>`, is not a flex item, so it had
  0px above the first control where every other field's label has 6px. It now
  has the same 6px; the controls inside one group sit 10px apart, and an error
  stays 6px under the last one. A help line under a picker in the kit's
  credential dialogs (Expires in, Access) stays where it was. Covered by a
  layout test (Chromium).
- `ModalCard` moves focus inside once it has opened, like `ResponsiveDrawer`:
  to the first control of its body (not the footer's actions), else to the
  card itself. A dialog whose content arrives later (still loading) moves
  focus to its first control when it appears; a confirmation opened over a
  form takes the focus and gives it back when it closes (a form that arrived
  under it meanwhile gets focus then). naive's focus trap had left both on
  its sentinel outside the card. Focus already inside is never taken away,
  only the topmost dialog (naive's stacking order, not the page order) moves
  it, and a dialog with
  naive's `auto-focus` off is left alone. An application's `@after-enter`
  runs after the kit's focus. Covered by browser tests (Chromium).

### Security

- Development dependency `vite` 8.1.5 → 8.1.6 (GHSA-698v-4r3x-3vcv,
  GHSA-r825-w8mm-5pxw, GHSA-587h-7wmj-h5pm in its `launch-editor`), so the
  release gate's `npm audit --audit-level=high` passes. The package does not
  ship vite.

### Upgrading

- Pin `@inator/ui-kit@1.2.1` and update the consumer lockfile in a separate
  application PR, then delete the workarounds this release makes redundant:
  - legend padding on a group's caption (`legend.inator-form-field__label`
    `padding-bottom: 6px`) and app gaps on a group's `fieldset`: thinginator3000
    `frontend/src/components/SlotLimitsModal.vue` and
    `frontend/src/components/ClassFieldRow.vue`; familyinator3000's TEMPORARY
    block of three rules in `frontend/src/styles/family.css`;
  - app helpers that focus a popup after it opens: familyinator3000
    `frontend/src/lib/popupFocus.ts` and its calls in `EventDrawer.vue` and
    `FamilyEditorDrawer.vue`.
- Visible change in apps without a workaround: a group's caption moves 6px
  away from its first control, and a group with several controls grows 4px per
  extra control (6px → 10px between them).

## 1.2.0 — 2026-10-19

A minor release: the photo gallery thinginator built for its Things becomes a
kit component, so other applications add photos without copying it.

### Added

- `PhotoGallery`: a record's photos as one card — the cover with up to two
  more beside it (three under it on a phone), a lightbox with Make cover,
  Download and a two-tap Delete, adding by picker (several files), phone
  camera or a drop from outside the page (a drag that starts in the page is
  ignored), an empty state, and `readonly`. It knows no API: props `photos`
  (`PhotoGalleryPhoto[]`), `cover`, `max`, `accept`, `images`, `title`,
  `label`, `readonly`, `loading`, `error`, `uploads`
  (`PhotoGalleryUpload[]`), `busy`, `action-error`; events `upload` (files
  filtered by `accept` and cut to `max`), `delete` and `set-cover`. It looks
  and behaves like thinginator's Photos card.
- `createAuthedImages(transport, { baseUrl, maxCached })` loads images the API
  serves only with its credentials through the application's transport;
  `useAuthedImage` shows cached thumbnails and `useOwnedObjectUrl` holds one
  large original at a time. `PHOTO_ACCEPT` is the photo types inator APIs
  take. Documented in `docs/migration.md`; covered by DOM, layout (Chromium)
  and type contract tests.

### Upgrading

- No application code migration is required. Pin `@inator/ui-kit@1.2.0` and
  update the consumer lockfile in a separate application PR; an app-local
  photo gallery and image-loading helpers can then be replaced by the kit's.

## 1.1.0 — 2026-10-19

A minor release: `NumberStepper` becomes a public component.

### Added

- `NumberStepper` is exported from `@inator/ui-kit`. It is the bounded number
  input with − / + buttons that `BatchRunnerCore` already uses (`v-model`
  `number | null`, `min`, `max`, `step`, `prefix`, `aria-label`,
  `decrease-label`, `increase-label`, `disabled`); applications that copied it
  can import it instead. Documented in `docs/migration.md`; its clamping,
  bounds, empty value and accessible names are covered by browser tests.

### Upgrading

- No application code migration is required. Pin `@inator/ui-kit@1.1.0` and
  update the consumer lockfile in a separate application PR; an app-local
  `NumberStepper` copy can then be deleted in favour of the kit's.

### Documentation

- `docs/branding.md` lists Thinginator3000's brand colour `#ff7a1a`.
- `docs/branding.md` lists Familyinator3000's brand colour `#8b9ef7`.
- `docs/branding.md` lists Cookinator3000's brand colour `#5cbf6e`.

## 1.0.0 — 2026-10-18

First stable release, promoting the 0.14.0 API to a SemVer compatibility
baseline. This release changes package metadata and documentation only;
there are no runtime changes, new features, or dependency upgrades.

### Compatibility

- Public package exports, documented component props, events and slots,
  composables, API/runtime helpers, Vite integration, and documented CSS
  entry points and tokens are covered by the stable policy in
  `docs/releases.md`.
- Existing peer ranges remain unchanged: Vue `>=3.5 <4`, Vue Router
  `>=4.6 <5`, naive-ui `>=2.44 <3`, and Ionicons `>=0.13 <1`.

### Upgrading

- From 0.14.0, no application code migration is required. After publication,
  pin `@inator/ui-kit@1.0.0` and update the consumer lockfile in a separate
  application PR. Older consumers should also read the intervening release
  notes and `docs/migration.md`.
- Application updates and releases remain separate from this kit release.

## 0.14.0 — 2026-10-18

A minor release on 0.x: shared compact search cards and a clearer sheet footer.

### Added

- `PageCard compact` gives single-row search cards shared padding: `10px 14px`,
  or `8px 10px` at 560px and below. `flush` still takes precedence (#50, #102).
- `FilterToolbar #trailing` puts a result count or other content after the
  filters button. It hides at 767px and below, matching `PageHeader`'s
  `#mobile-actions`, so the documented recipe shows the count only once.
  Without filter fields in the default slot, the toolbar omits its Filters
  button and can serve a search-only page (#50, #102).

### Fixed

- `ModalCard` phone sheets have a clearer footer divider in dark and light
  themes, including a `ModalFooter` placed in the scrolling body. Confirm
  sheets and bottom `ResponsiveDrawer` footers use the same shared
  `--inator-sheet-divider` token. **Visible
  on phone dialogs: the boundary above the footer buttons no longer fades
  into the sheet background.** Desktop dialogs are unchanged (#98, #101).

### Upgrading

- No consumer bump is included in this release. Apps can opt into
  `PageCard compact` and `FilterToolbar #trailing` instead of maintaining
  local card padding and search-row grids; see `docs/migration.md` §6–7.
- Put the phone result count in `PageHeader #mobile-actions`; the trailing
  slot is desktop-only. Existing toolbars with filter fields keep their
  Filters button. Toolbars with no default slot now omit it.

## 0.13.3 — 2026-10-17

A patch release: popovers inside a dialog.

### Fixed

- A popover opened inside `ModalCard` — select menu, date picker calendar,
  dropdown, popselect, tooltip — is shown whole and takes clicks where it
  reaches past the dialog's edge, on desktop and on a phone's sheet. naive-ui
  teleports popovers opened in a modal into the card, and the card's
  `overflow: hidden` cut them off: a select showed two and a half options,
  and a phone's calendar lost its last rows to the modal's scroll layer. The
  card no longer clips; its body still scrolls. **Visible in every dialog
  with a select or date field: long menus and calendars now hang over the
  dialog's edge instead of ending at it.**

### Upgrading

- Nothing has to change. Workarounds for the clip — an inline `panel` date
  picker, `to="body"` or a local menu height in a dialog — can be dropped.

## 0.13.2 — 2026-10-16

A patch release: three fixes from the open-issue triage.

### Fixed

- `FormSelect`, `SearchInput` and `ToggleField` follow a disabled `NForm`,
  like the bare naive-ui controls (#72). Their `disabled` prop defaulted to
  `false` and overrode the form, so in a form disabled while it saves these
  three stayed editable. An explicit `disabled` (true or false) still wins.
  **Visible wherever an application disables an `NForm`: these controls are
  now greyed out with the rest of the form.**
- `ModalCard` on a phone: a `ModalFooter` left at the end of the body
  (instead of in `#footer`) has the sheet's colour (#63). It was
  transparent, so the fields scrolling under it showed through the buttons.
- `createApiClient` releases every response it drops unread (#40). On an
  anonymous start, the browser-session refresh's 401 was never read or
  cancelled, and Chromium kept the `no-store` request open until the
  session timeout, 15 s on every anonymous page load. The 401 that triggers
  a refresh, and a response that arrives after sign-out, are released too.

### Upgrading

- Nothing has to change. A form that relied on `FormSelect`, `SearchInput`
  or `ToggleField` staying enabled inside a disabled `NForm` passes
  `:disabled="false"` to them.

## 0.13.1 — 2026-10-16

A patch release: the measurement explorer fits a phone.

### Fixed

- `MeasurementExplorer` with a pinned event (a snapshot) was wider than a
  phone: the panel header kept "Snapshot · Back to latest · Copy link", the
  value and the date with the source beside the title, and on an iPhone the
  panel took that width, lost its right border and cut off the header and
  the parameter grid (Healthinator3000, 2026-10-16). Below 641 px the
  snapshot now sits **under the title, left-aligned**; its links wrap and a
  long title or source name breaks instead of widening the panel. **Visible
  on phones in every application that shows the explorer: the snapshot
  block moves below the panel title.** Desktop is unchanged.
- A group card summarising several values (Blood pressure "113 mmHg /
  77 mmHg / 60 bpm") faded out the end on a narrow card. It now **wraps
  between values**, never inside one, so the card can be a line taller.

### Upgrading

- Nothing has to change.

## 0.13.0 — 2026-10-16

A minor release: the footer credit names rei too — "built by misaka, asuka
& rei" — with asuka in red and rei in blue.

### Changed

- `BrandFooter` (the credit under every sidebar and on the sign-in, sign-up
  and other auth pages) reads **"built by misaka, asuka & rei"** instead of
  "built by misaka & asuka". The asuka link is red `#ff6b6b` (was the gold
  `#f2c97d` of the `3000` superscript); misaka keeps the application's brand
  colour, and "built by" keeps its colour and size. **Visible in every
  application on the bump: a third name in the footer and a new colour for
  asuka.**

### Added

- The rei link (`https://t.me/openclaw_rei_misakaeth_bot`, a new tab like the
  other two) and a `reiColor` prop on `BrandFooter` (default blue
  `#6cb6ff`), next to `misakaColor` and `asukaColor`.

### Upgrading

- Nothing has to change. An application that passed `asuka-color` keeps its
  colour; a test that pins the footer's text now reads
  "built by misaka, asuka & rei".

## 0.12.1 — 2026-10-15

A patch release: an unconfirmed sign-out is reported once.

### Fixed

- Signing out while the server was unreachable showed "Local session
  cleared, but server sign-out could not be confirmed…" twice on the login
  page: `AppScaffold`'s notice with **Retry sign-out** and a red form error in
  `SignInPage`, which shows the auth store's `sessionError` when it opens
  (todoinator3000 audit 2, 2026-10-15, C-P3-2; steam has the same wiring).
  `AppScaffold` now tells a `SignInPage` under it that it reports the
  sign-out itself, from the click until the next sign-in, and the page does
  not repeat it. A session error that is not a sign-out still shows when the
  page opens, and a rejected sign-in still shows its message. **Visible on
  every application's login page after an offline sign-out: the form error
  is gone, the notice with its retry stays.**

### Upgrading

- Nothing has to change. A `SignInPage` outside `AppScaffold`, or an
  application that calls `logout` without passing it as `AppScaffold`'s
  `signOut`, behaves as before.

## 0.12.0 — 2026-10-15

A minor release: a page's range in one line — `useRangePicker` remembers it
and `RangePicker` shows it (segments on wide screens, a grey chip with the
action sheet on phones); `DashboardHeader` takes it, and the greeting's
username keeps one line.

### Added

- `useRangePicker(storageKey, ranges, fallback)` in the root entry (with the
  `RangeOption`, `RangePickerState` and `RangePickerSource` types): a page's
  range and its choices. Each range is a token or an option object (`{ value, label,
  menuLabel?, disabled? }`): `'today'` reads Today; `'<n>h'`, `'<n>d'`,
  `'<n>w'` read `<n>h` on the chip and the segments and "Last <n> hours"
  (days, weeks; "Last hour" for one) in the sheet; any other string or a
  number is its own label. It returns `{ value, options, select }`: `value`
  (a read-only ref) is the range stored under `storageKey` at once, so the
  page's first request already uses it, or `fallback` when nothing valid is
  stored; `select(value)` changes and stores it and does nothing for the
  current range, a disabled one or a value that is not an option.
  `storageKey: null` keeps the range for the page only. The values type the
  range (`fallback` and option values must be among them).
- `RangePicker` in the root entry: shows a `RangePickerState` anywhere (a
  card's header, a chart). `mode="auto"` (default): a `SegmentedPicker` above
  the kit's mobile breakpoint, a `SelectChip` with its action sheet at or
  below it; `mode="segmented"` / `mode="chip"` keep one form. `aria-label`
  (default `Range`) names it and titles the sheet, `size` sizes the segments.
  It keeps no state and calls `range.select` only for a different range. It
  and `DashboardHeader` take a `RangePickerSource<T>`: the state as
  `useRangePicker` returns it or as a store's reactive state hands it out
  (`value` unwrapped to the range), so a Pinia store may own it. See
  [docs/dashboard.md](docs/dashboard.md#rangepicker).
- `range` and `range-label` (default `Range`) on `DashboardHeader`: with a
  `RangePickerState` of two or more options the header renders the range
  itself — a small segmented `RangePicker` first in the actions on wide
  screens (as wide as its labels, `--inator-dashboard-range-min-width` keeps
  it wider, one row with the application's `#actions`) and the chip at the
  right edge of the greeting's first line on phones, before any
  `#mobile-actions` content. Without `range` nothing changes. See
  [docs/dashboard.md](docs/dashboard.md#dashboard-range).
- `SelectChip` (with its `SelectChipOption` type) in the root entry, the chip
  `RangePicker` uses: shows the current option's `label` and a chevron and
  opens `ActionMenu` with one row per option (`menuLabel ?? label`) — the
  action sheet on phones, the dropdown elsewhere. The current option is in
  the brand color with a check mark at the row's right edge; picking it again
  emits nothing. `v-model`, `options`, `aria-label` (the chip reads
  "<aria-label>: <label>" and the sheet is titled with it), `disabled`. The
  look approved on 2026-10-15: 28px high, grey (`rgba(255,255,255,.05)`
  with a `.08` border), `--color-text-strong` JetBrains Mono 600 13px.
- A remembered choice in `localStorage`, the building block under
  `useRangePicker`: `readStoredChoice(key, choices, fallback)` and
  `writeStoredChoice(key, value)` in the root entry and `/runtime`,
  `useStoredChoice(key, choices, fallback)` (a ref that starts with the
  stored choice and stores every change) in the root entry. The stored text
  counts only when it is `String(choice)` of one of `choices`, which is then
  returned, so `"365"` reads back as the number `365`; missing, unknown,
  absent or throwing storage gives `fallback`, and writes are skipped where
  storage is unavailable, without throwing or logging. See
  [docs/app-runtime.md](docs/app-runtime.md#a-remembered-choice).

### Changed

- The username in `DashboardHeader`'s greeting keeps one line: a login too
  long for the line ends in "…" and the full login is its `title`. Beside
  steaminator3000's mirrored period picker a 21-character login took five
  lines of a 390px header and a 64-character one nine; now "Good evening,"
  stays on the first line and the login takes at most the second
  (`misaka.mikoto-rail…`). **Visible in every application's dashboard after
  the bump, for a login that does not fit its line.**
- `PageHeader`'s title may shrink beside `#mobile-actions` (`min-width: 0`).
  A title that already wrapped anywhere looks the same.

### Upgrading

- Nothing has to change. A dashboard that mirrors a range picker into
  `#actions` and `#mobile-actions`, or renders it in `#meta` on phones, moves
  to `useRangePicker` + `DashboardHeader :range` and deletes its own copies
  and its own `localStorage` code: steaminator3000 (the reporting period) and
  todoinator3000 (the timeline horizon) do so now. todoinator3000 keeps its
  key `todoinator_timeline_horizon_days`, so a saved choice still applies;
  steaminator3000 never stored its period, so it starts remembering it under
  the new key `steaminator.dashboard.period` (a period chosen before the
  bump is not carried over). Other hand-made range pickers
  (steaminator3000's farm XP range, for one) can move to `RangePicker` later.
- An application that keeps any other choice in `localStorage` by hand (its
  own validation and `try`/`catch`) can switch to `useStoredChoice` or
  `readStoredChoice` / `writeStoredChoice` with the same key.

## 0.11.2 — 2026-10-15

A patch release: an expired API token can be deleted.

### Fixed

- `TokenList` offered nothing in the ⋮ menu of an expired token (Revoke only
  appears for active ones), so a dead token stayed in the list for good. The
  menu of an expired token now offers **Delete**, which emits the same
  `revoke` event as Revoke; backend kit's `DELETE /tokens/{id}` already
  deletes a token of any status (healthinator3000, 2026-10-15). A revoked
  token still has no item, and `can-revoke="false"` hides both.
- `RevokeTokenModal` given an expired token asks "Delete token?", says the
  token has expired and no longer works (no "will stop working" warning),
  and its button reads "Delete token". **Visible in every application's API
  token list after the bump.**

### Added

- `deleteConfirmWord` on `RevokeTokenModal` and `TokenSettingsPanel`
  (`delete-confirm-word`, default `delete`): the word typed to delete an
  expired token. `confirmWord` / `revokeConfirmWord` stay the revoke word.

### Upgrading

- Nothing has to change. An application with its own success or error toast
  for the `revoke` event ("Token revoked") may word it by the token's status:
  the event now also comes for an expired token being deleted.

## 0.11.1 — 2026-10-14

A patch release: the measurement dialog reads a decimal comma.

### Fixed

- `MeasurementEventModal` ("Log measurement event") saved "80,5" kg as 805 kg:
  its value fields were `type="number"`, and Chromium drops the comma that
  phone keypads and many locales type (×10 for one decimal, ×100 for `36,65`
  °C). The fields are now text fields with `inputmode="decimal"` (the phone
  still shows a number pad) that read `,` or `.` as the decimal mark. Text
  that is not one number (`80,5,1`, `1,000`, `1e3`) gets a field error
  ("Enter one number, e.g. 80.5") and Log stays disabled (healthinator3000
  audit, 2026-10-14, C-P1-1). **Visible in every application's measurement
  dialog after the bump:** the browser spin buttons are gone and the error
  line is new.
- One invalid parameter keeps the whole event from being logged (a valid
  120/80 next to an unreadable pulse is not logged without the pulse), and a
  collapsed extra parameter that holds text stays on screen.

### Added

- `parseDecimalInput(text)` in the root entry and `/runtime`: the parser the
  dialog uses, for an application's own decimal fields (`{ valid: true,
  value }` with `null` for blank, or `{ valid: false }`), and its
  `DecimalInput` type.

### Upgrading

- Nothing has to change. A test that drives the dialog through
  `getByRole('spinbutton')` or `input[type="number"]` finds a textbox now
  (`getByLabel('<parameter name>')` works for both).

## 0.11.0 — 2026-10-13

A minor release: the sign-up email hint no longer promises a password
recovery that no inator application offers, and an application can set its
own.

### Changed

- The email field of `SignUpForm` (and so `SignUpPage`) says "Optional."
  instead of "Optional — only used for password recovery." No inator
  application has a password reset, so the old copy promised a way back in
  that a user who forgot their password does not have (cheatinator3000
  audit, 2026-10-13, C-P3-4). **Visible on every application's sign-up page
  after the bump.**

### Added

- `emailHint` on `SignUpForm` and `SignUpPage`: the helper text under the
  email field. Default `'Optional.'`; with `requireEmail` there is still no
  hint unless the application gives one; `''` hides it.

### Upgrading

- Nothing has to change. An application that does use the address (for
  example for a reset flow of its own) passes `email-hint="…"` to
  `SignUpPage` to say so.

## 0.10.2 — 2026-10-12

A patch release: two fixes for the measurement dialog.

### Fixed

- `MeasurementEventModal` ("Log measurement event") is a kit dialog like the
  others: it renders through `ModalCard` (compact size) with its Cancel / Log
  actions in a `ModalFooter`. Below the kit's mobile breakpoint it is a
  full-width bottom sheet with the grab handle, the keyboard inset and 44 px
  actions instead of a centred card; on a desktop it stays a centred card,
  now with the kit's card radius and footer divider. The dialog is announced
  by its title (it had no accessible name). The `ak-measurement-event-modal`
  class stays on the card.
- While `saving` is true, `MeasurementEventModal` is a busy `ModalCard`
  (`aria-busy`) and its Cancel is disabled: the mask, Esc, swipe-down, the
  close button and Cancel no longer close it while a save is in flight. They
  did before.

### Upgrading

- Nothing has to change. The dialog's CSS now comes from `ModalCard` and
  `ModalFooter` in `core.css` (or `style.css`): an application that imports
  `measurements.css` imports `core.css` with it, as `docs/migration.md`
  says. An application that restyled the old card through
  `.ak-measurement-event-modal .n-card-header`, `.n-card__content` or
  `.ak-measurement-event-actions` should check its override: the actions are
  a `.inator-modal-footer` now.

## 0.10.1 — 2026-10-12

A patch release: one fix for bottom sheets on phones (#84).

### Fixed

- `useKeyboardInset` (and so `ModalCard` and bottom `ResponsiveDrawer`s)
  scrolls only a focused text field into view: an input (not a checkbox,
  radio, button, range, colour or file input), textarea, select or
  contenteditable element. A drawer that focuses its whole form on open no
  longer scrolls a list the user has already scrolled back to the form's top
  once the keyboard settles or the visual viewport changes.

### Upgrading

- Nothing has to change. An application that worked around the jump (for
  example by focusing a field instead of the form, or by re-scrolling after
  open) can drop the workaround.

## 0.10.0 — 2026-10-12

A minor release: two public names no application uses are deprecated
(K2-P3-3), for removal in 0.11.0. Nothing else changes.

### Deprecated

- `createAuthSessionController` (`@inator/ui-kit` and `@inator/ui-kit/api`):
  no application calls it; `createAuthStoreController` runs the same session
  probe, retry and sign-in. Calling it logs one `console.warn` per page load
  and carries a TypeScript `@deprecated` tag.
- `AppLayout`: no application renders it; `AppScaffold` renders the same
  shell. Mounting it logs one `console.warn` per page load and carries a
  `@deprecated` tag.

`createAuthStoreController` and `AppScaffold` use the same code without the
warning, so an application on them sees nothing.

### Upgrading

- Nothing has to change. An application that calls
  `createAuthSessionController` or renders `AppLayout` itself moves to
  `createAuthStoreController` / `AppScaffold` before 0.11.0.

## 0.9.0 — 2026-10-12

A minor release: the package can be split by route, and three fixes from the
first applications on 0.7/0.8.

### Changed

- The build ships one JavaScript module per source file
  (`dist/components/SoftButton.component.js`, …) and `package.json` declares
  `"sideEffects"` (the stylesheets). An application's bundler now keeps only
  the components it imports and puts a component that only a lazy route uses
  into that route's chunk. With `dist/index.js` as one module, money's initial
  JavaScript grew from 603 kB / 181.5 kB gzip to 924 kB / 260 kB without its
  raw-source alias; on 0.9.0 it is 603 kB / 181.3 kB without it. The entry
  points (`dist/index.js`, `api.js`, `runtime.js`, `vite.js`), the exports
  and the three stylesheets are unchanged (the sheets byte for byte).
- `activeMenuKey` / `AppScaffold`: a `/` menu key selects only `/`. It was the
  parent of every path, so a not-found page selected the dashboard.

### Fixed

- `AppScaffold` sign-out opens the login page before the server answers, then
  shows the "could not be confirmed" notice there. It waited for the server
  first, and a private page left without a session made requests whose 401
  reloaded the app.
- No auth-expiry redirect after a sign-out: a 401 while the transport is
  signed out rejects the request and leaves navigation to the app. The hard
  reload it caused signed the user back in through the refresh cookie a
  sign-out the server could not confirm had left valid (movie, 2026-10-12).

### Docs

- `docs/app-runtime.md`: with `inatorBundleBudget`, the image's frontend
  stage must `COPY .ci/frontend-tooling.json`, or the image build fails while
  repository CI passes.

Upgrading:

- An application with a raw-source alias for the kit
  (`@inator/ui-kit` → `node_modules/@inator/ui-kit/src/index.ts`, money) can
  drop it, together with the `api` / `runtime` / `style.css` aliases: all of
  them or none, or `ApiError` exists twice (a 401 then reads "Couldn't reach
  the service"). A chunk group or `moduleSideEffects` rule that matches
  `@inator/ui-kit/src/` must match `@inator/ui-kit/dist/` instead
  (`components/AppScaffold.vue` → `components/AppScaffold.`), or those modules
  fall into the entry chunk.
- A menu whose home key is `/` no longer highlights it on pages under no other
  key. An app that wants the old behaviour passes `menu-value`.
- An app's own sign-out wrapper that navigates first (movie) can go.
- Code that relied on the hard redirect to `/login` after a 401 following a
  sign-out must navigate itself (`AppScaffold` with `sign-out` does).

## 0.8.0 — 2026-10-12

A minor release with two new components, nothing to edit in an application.

- `SignInPage` and `SignUpPage`: the whole login and register views. They
  wrap `AuthPageTemplate` and the forms in `useAuthPageController` with
  `signInError` / `registrationError`, `safeNextPath` for `?next=`, the
  invite from `?invite=`, the saved-session retry, the created-but-not-signed-in
  path to the login page, and the footer links. Ten applications wrote these
  views by hand (kits audit of 2026-10-12, X1).

Upgrading: nothing changes until an application replaces its views with them
(docs/migration.md, "Settings, auth, and transport").

## 0.7.0 — 2026-10-12

A minor release from the kits audit of 2026-10-12: three fixes, and the glue
every application wrote around the kit moves into it (sign-out, the selected
menu item, sign-in and registration errors, calendar days, polling, byte sizes,
cursor collections, the API context's session calls, the chunk budget in
`vite build`, the brand colour). Everything new is opt-in except the brand
colour variables and the menu selection when an app passes no `menu-value`;
see "Upgrading" at the end.

### Added

- `AppScaffold` `sign-out`, `login-path`, `sign-out-failed-message`: with
  `:sign-out="auth.logout"` the scaffold handles the `__logout` item itself.
  It opens the login page whether or not the server confirmed the sign-out
  (the local session is cleared either way) and, when it did not, shows the
  auth store's "Local session cleared, but server sign-out could not be
  confirmed…" text there with **Retry sign-out**. Three applications stayed on
  a private page without its shell and told the user to try again; one showed
  nothing.
- `AppScaffold` selects the menu item of the current route when `menu-value`
  is not given: the route key that is the path or its longest parent path,
  segment by segment (`/lists/12/tasks` → `/lists/12`, `/rulesets` is not
  `/rules`). `activeMenuKey(path, ...menus)` is the same rule as a function.
- `signInError(error)` / `registrationError(error)` (`@inator/ui-kit/api`)
  turn a failed sign-in or registration into the `error` of `SignInForm` /
  `SignUpForm`. They read the codes of inator-backend-kit ≥ 0.23
  (`invalid_credentials`, `username_taken`, `username_invalid`,
  `password_policy_violation`, `invite_code_invalid`, the 429s with
  `Retry-After`) and fall back to a plain 401 and the three fixed texts of an
  older backend. A 502 is never "Wrong password", a one-letter username is not
  "Already taken". `retryAfterSeconds(error)` reads the header.
- `localDateKey`, `parseLocalDate`, `addLocalDays`, `localDayRange`
  (`@inator/ui-kit/runtime`): the reader's calendar day as `YYYY-MM-DD` and
  whole-day ranges with an exclusive end, across DST changes, from
  `FilterDateRange` timestamps, dates or keys.
- `formatBytes(bytes, { locale, fractionDigits, empty })`: "532 B", "1.5 KB",
  "5.0 GB", carried into the next unit when it rounds up to 1024.
- `collectCursorPages(fetchPage, { pageLimit, ... })` returns `{ items,
  nextCursor, hasMore, pages, firstPage }`, so a list can reload the pages it
  had shown and page on from there. `collectCursorItems` is unchanged.
- `usePolling(task, { intervalMs, immediate, pauseWhenHidden, enabled })`: one
  run at a time, the next interval after a run ends, nothing in a hidden tab,
  stops with its scope.
- `createInatorApiContext` also returns `request`, `hasCredentials`,
  `restoreSession`, `setTokensFromResponse`, `logoutSession`
  (`transport.logout`) and `revokeAllSessions` (`transport.revokeAll`), under
  the names `createAuthStoreController` takes.
- `@inator/ui-kit/vite`: `inatorBundleBudget(tooling)` fails `vite build` when a
  JavaScript chunk is over `.ci/frontend-tooling.json`'s
  `largest_chunk_bytes` (or `largest_initial_chunk_bytes`), the number the
  ci-kit gate enforces, so it is written once.
- `inatorBrandCssVars(theme)`; `AppScaffold` sets `--color-brand`,
  `--color-brand-hover` and `--color-brand-pressed` on the document element
  from its `theme-overrides`, so `createInatorTheme({ primary })` is the one
  place the brand colour is written.

### Fixed

- `consumeSse` (and so `openEventStream`) delivers no event once its signal is
  aborted. A chunk holding several events used to deliver the rest of them
  after a handler aborted the stream, and then the unfinished event at the end
  of the chunk.
- At the end of a stream, an event not ended by a blank line is discarded, as
  WHATWG EventSource does: `createSseDecoder().finish()` no longer dispatches
  it. A stream that is cut off no longer delivers half an event.
- `safeNextPath` falls back for a `next` whose dot-segments collapse to a
  protocol-relative path (`/.//evil.test`, `/a/..//evil.test`). It returned
  `//evil.test`, which a browser opens on another host once it is used as a
  URL (`location.assign`, `<a href>`); `router.push` kept it on the origin.
- `useMediaQuery` reads `false` and listens to nothing where there is no
  `window.matchMedia`, and `MeasurementEventModal` / `MeasurementExplorer`
  follow no resize where there is no `ResizeObserver`. In jsdom, a component
  test that opened a kit popup (`ModalCard`, `ActionMenu`, a confirm) threw
  `window.matchMedia is not a function` since 0.6.0.
- Peer dependency ranges have an upper bound: `vue <4`, `naive-ui <3`,
  `vue-router <5`, `@vicons/ionicons5 <1`, so npm warns before a major the kit
  was never built against.

### Changed

- The kit's own brand-colour fallbacks (amber, mint, lime, sky, coral, white,
  depending on the component) are one neutral `var(--inator-color-text-muted)`.
  They show only where no `--color-brand` is set.
- `FileDropzone` writes file sizes with `formatBytes`: digits in the reader's
  locale ("1,5 KB" in Ukrainian) and GB above 1024 MB.
- The publish workflow runs on Node 22.23.2, compiles `tests/types` (the public
  type contracts) and runs the layout tests in the full Chromium.

### Upgrading

- Nothing has to change in an application. Bump, then adopt what replaces a
  local copy: `:sign-out` (drop the `__logout` branch, the `logoutUnavailable`
  override and any catch that stays on the page), drop `menu-value` chains that
  only match path prefixes, `signInError` / `registrationError` as `mapError`,
  the date helpers, `usePolling`, `formatBytes`, `collectCursorPages`, one
  destructuring of the API context, `inatorBundleBudget` instead of a local
  `bundleSizeGuard`, and the `:root { --color-brand }` copy.
- The brand colour: while `AppScaffold` is mounted with a theme from
  `createInatorTheme`, `--color-brand` is that theme's `primary`, over an
  app's own `:root` value. If the two differed, the theme's colour now shows.
- An application that passes no `menu-value` now gets a selected menu item.
- An application that stubs `window.matchMedia` in its test setup only for the
  kit can delete the stub.
- A server whose event stream ends without a blank line after its last event
  loses that event; the kit's backends end every event with one.

## 0.6.15 — 2026-10-11

A patch release with one fix, nothing to edit in an application. From the
Healthinator3000 audit of 2026-10-11 (round 2).

- The actions in a phone sheet's footer are shown whole. They were laid out
  in one row at equal width, so three actions, or a two-word primary action,
  did not fit at 320–390 px: a `SoftButton` label was cut to an ellipsis and
  an `ActionButton` label spilled past its border and the sheet's edge. The
  actions now share a row while their labels fit and wrap onto more rows when
  they do not, still 44 px high; an action wider than the whole sheet is
  shrunk to it and its label ellipsized.

## 0.6.14 — 2026-10-11

A patch release with one fix, nothing to edit in an application. From the
Healthinator3000 audit of 2026-10-11 (round 2, the ui-kit 0.6 bump).

- `FilterDateRange` inside `FilterPopover`'s phone sheet opens its calendar
  whole. Naive drew the calendar inside the sheet body, which cut it off at
  the sheet's top edge whenever the sheet was shorter than the calendar: the
  month header and the first week were hidden and could not be tapped (a
  history filter with one date range and two selects, at 320 and 390 px). In
  the sheet the calendars now open on the page's top layer, and a press on a
  calendar keeps focus on its date field, so Escape still closes only the
  calendar. The desktop popover is unchanged.

## 0.6.13 — 2026-10-11

A patch release with one opt-in addition, nothing to edit in an application.
From the Healthinator3000 audit of 2026-10-11 (A-P2-1, API-token scopes).

- `CreateTokenModal` and `TokenSettingsPanel` take `scopeOptions`
  (`TokenScopeOption` tuples `[value, label, help?]`, exported) for a backend
  built with backend-kit `token_scopes` (0.22.0). The create dialog shows an
  "Access" picker above "Expires in", preselects the first option, shows the
  picked option's help line, and sends the pick as `scopes: [value]` next to
  `name` and `expiresIn`. `TokenCreatePayload.scopes` is optional.
  `docs/settings.md`, "Limiting a token to a scope".

Upgrading: nothing changes without the prop: no picker and no `scopes` key
in the payload.

## 0.6.12 — 2026-10-11

A patch release with one fix and one addition, nothing to edit in an
application. From the Fitnessinator3000 audit of 2026-10-11.

- `installInatorRouterLifecycle` recovers from a chunk that is gone after a
  deploy (C-P1-2). Every push to main deploys and replaces the hashed chunks;
  a tab that stayed open could not open a route it had not loaded yet: the
  click did nothing, the console showed `Failed to fetch dynamically imported
  module`. A navigation that fails on a chunk load now becomes one full page
  load of its target, and Vite's `vite:preloadError` outside a navigation
  reloads the current page. A `sessionStorage` stamp per build and target
  allows one such load: a chunk the running build lacks reloads once and then
  reaches the application's own error handling. Other errors, a lazy module
  that throws while it evaluates included, are never recovered, and what is
  not recovered is still printed with `console.error` (vue-router stops
  printing once any `onError` listener exists).
  New options: `window` (`null` turns the recovery off) and `buildId`
  (default: the URL of the entry module script). `docs/app-runtime.md`,
  "Chunks that are gone after a deploy".
- `ResponsiveDrawer` declares `after-enter` and emits it after moving focus
  inside (C-P2-2). Since 0.6.6 the drawer binds the event itself, and an
  application's `@after-enter` fell through next to it: naive-ui's `NDrawer`
  received an array and Vue warned `Invalid prop: type check failed for prop
  "onAfterEnter"` on every opening. The listener now runs after focus is in
  the drawer, so focusing a control of the application's own still wins.

Upgrading: nothing changes for an application that bumps without an edit,
and it gets both. An application with its own `vite:preloadError` or
`router.onError` reload handler can delete it (none in the fleet today). A
test that installs the lifecycle with a fake router in a DOM environment
passes `window: null` or gives the fake an `onError`.

## 0.6.11 — 2026-10-06

A patch release on 0.x with one addition and nothing visible (the kit ships
added API as a patch on 0.x). From the Mailinator audit of 2026-10-05 (issue
#66): all ten applications carried the same hand-written client for the
routes backend-kit mounts in each of them.

- `createKitRoutes(client)` in `@inator/ui-kit/api`: `me()` for
  `GET /auth/me`, and `tokens.{list,create,revoke}` and
  `invites.{list,create,revoke}` for `/tokens` and `/invites`, in the shape
  `useTokenManager` and `useInviteManager` take (`create` resolves to the
  list item, a token without its plaintext, and the one-time `reveal`).
  Every call takes `{ signal }`.
- Types `KitAuthUser`, `KitApiToken` and `KitInvite`: the kit's copy of
  backend-kit's `AuthMeCoreOut`, `ApiTokenOut` and `InviteOut`. The type
  arguments name what an application adds:
  `createKitRoutes<User, Token>(apiContext.transport)`. An application with
  generated OpenAPI types can hold the copy to its backend with one line
  (`docs/api-client.md`, "Kit-owned routes").

Upgrading: nothing changes for an application that bumps without an edit.
To adopt it (the full example is in `docs/data-controllers.md`):

- In the application's `api/client.ts`, delete `me`, `listTokens`,
  `createToken`, `revokeToken`, `listInvites`, `createInvite`,
  `revokeInvite` and the types only they use, and export
  `createKitRoutes<User>(apiContext.transport)` instead.
- In the settings composable, delete the hand-written
  `useTokenManager({ list, create, revoke })` and `useInviteManager({ … })`
  adapters: `useTokenManager({ ...kit.tokens, errorMessage })`,
  `useInviteManager({ ...kit.invites, errorMessage })`. Replace one call and
  keep the rest where the application adds something (mailinator3000's
  workspace name in the reveal of a new token).
- What stays in the application: routes backend-kit does not mount
  everywhere (steaminator3000's token scopes, a profile `PATCH /auth/me`).
- Two things differ from some hand-written clients: `/auth/me` and
  `/invites` are always sent without workspace context (`X-Workspace-ID`;
  some applications send it on `/invites` today, where backend-kit's router
  does not read it), and a token id or invite code is escaped in the path.

## 0.6.10 — 2026-10-06

A patch release on 0.x: two accessibility fixes, two callbacks that say more,
nothing visible. From the Mailinator audit of 2026-10-05 (issues #67, #68,
#69). An application that bumps without an edit keeps working; what a test
may have to change is under "Upgrading".

- `useConfirmAction`: a confirmation is named by its title. naive-ui gives
  its `role="dialog"` no name, so a screen reader announced "dialog" and
  nothing about what was to be deleted; the dialog now points at its title
  with `aria-labelledby`, as the centred dialog and as the phone sheet.
  `getByRole('dialog', { name: title })` finds it (#69).
- `FormSelect`: the select is announced with its name, its value and whether
  it is open. `ariaLabel` landed on the outer `<div>`, which never takes
  focus, so Tab stopped on an unnamed element. The Tab stop is now a
  `role="combobox"` named by `ariaLabel`, with `aria-expanded` and
  `aria-disabled`; the outer `<div>` no longer carries `aria-label` (#68).
- `v-focus-label` on a select gives the same shape (`role="combobox"`
  instead of 0.6.8's `role="group"`): read from Chromium's accessibility
  tree, a focused group exposes its name and not the chosen option; a
  combobox exposes both, and collapsed / expanded. The element around
  naive-ui's arrow (an image it always names "loading") and the filter's
  text field while it has no focus are hidden from assistive technology.
  The directive follows the control as naive-ui redraws it (opening,
  enabling, `filterable` switched on later). `BatchRunner`'s "Batch action"
  select gets this shape and keeps its outer `aria-label`.
- `selectionColumn`: `onUpdateCheckedRowKeys(keys, { action, rows })` says
  what was clicked, with naive-ui's names (`check`, `uncheck`, `checkAll`,
  `uncheckAll`) and the rows the click applied to (also those already in
  that state: a shift-click range, or the shown rows under a partly ticked
  header). The keys alone do not tell the header's clear from unticking the
  last row (#67).
- `PasswordChangeButton`: `changed` carries `{ revokedApiTokens }`, and
  `usePasswordChange().submit()` resolves to `{ status: 'applied',
  revokedApiTokens }`. The switch is off again by the time the event
  arrives, so an application had to wrap `submit()` to remember it (#67).

Upgrading: no edit needed in application code; both callbacks keep working
with the arguments they had. In tests:

- A plain `FormSelect`: `getByLabel(label)` still matches one element, now
  the Tab stop (a combobox) instead of the outer `<div>`. A test that read
  the `aria-label` attribute from a `FormSelect`'s root element has to find
  the combobox instead.
- A **filterable** `FormSelect`: `getByLabel(label)` matches two elements
  (the combobox and the filter's text field); use
  `getByRole('combobox', { name })`, or `getByRole('textbox', { name })`
  once it is open.
- `getByRole('group', { name })` for a select named with `v-focus-label` or
  for `BatchRunner`'s "Batch action" becomes `getByRole('combobox', { name })`.
  No application uses the group form (checked 2026-10-06).
- `getByRole('textbox')` no longer finds the filter field of a **closed**
  filterable select named by the kit (`BatchRunner`'s "Batch action", a
  filterable `FormSelect`, `v-focus-label`): the field is hidden from
  assistive technology until it has focus. This takes back what the 0.6.8
  entry said of mailinator3000's locator: in
  `frontend/tests/browser/accounts.spec.ts`,
  `getByRole('region', { name: 'Batch actions' }).getByRole('textbox').click()`
  becomes `….getByRole('combobox', { name: 'Batch action' }).click()`; the
  option is then clicked by its text as before.
- Optional: mailinator3000 can drop its key-count guess for the selection
  action, and mailinator3000, netruninator3000, movieinator3000 and
  steaminator3000 the `submit()` wrapper that remembers the revoke switch.

Not checked: a spoken pass with a screen reader. The select's shape was read
from Chromium's accessibility tree (role, name, value, expanded), which is
what a screen reader is given, not what it says.

For the kit itself (from the review of #70): a layout test asserts that
labelled trailing content of a `CredentialBar` stays inside the bar while it
wraps, and the publish workflow packs the archive and records its checksum
before the test browser is downloaded, then checks that checksum before it
publishes.

## 0.6.9 — 2026-10-06

A patch release on 0.x with one visible fix. From a request of
2026-10-06 (mailinator3000's account page with a long login: "Proxy:" ended
the first row of the credential bar and its address started the second);
mailinator3000 adopts it first.

- `CredentialBar`: a label never ends one row while its value starts the
  next. A `CredentialBarItem` is one box now (it was `display: contents`),
  so the row breaks between items only. A value wider than the row is cut
  off with the copy button's ellipsis beside its whole label; it used to get
  a row of its own under the label. A bar that fits one row looks as before
  (the same 8 px between a label and its value as between items), and plain
  children between items keep their place.
- `CredentialBar` with `trailing-label`: the label stays beside the trailing
  content. The content sits in a new `.inator-credential-bar__trailing-content`
  box, wraps there when it is wider than the row, and the label is centred
  on it. Without `trailing-label` the slot's content is a direct child of
  `.inator-credential-bar__trailing`, as before.

Upgrading: no edit needed in mailinator3000, steaminator3000 and
cheatinator3000 (the three applications with a `CredentialBar`). A
stylesheet that reached a label or a copy button as a direct child of
`.inator-credential-bar__items`, or a trailing control as a direct child of
a labelled `.inator-credential-bar__trailing`, has to go one level deeper;
no application does.

For the kit itself: its layout tests run in headless Chromium
(`tests/support/browser.mjs`, `playwright-core` as a development
dependency; `npx playwright-core install --only-shell chromium` once on a
developer machine, skipped with the reason without it). The lockfile moves
vue to 3.5.43 and source-map-js to 1.2.2 for the advisories of 2026-10-06;
vue is a peer dependency, so an application's own copy is not touched.
The package itself is compiled with vue 3.5.43's compiler, so `dist/index.js`
differs from a build under the old lockfile: a conditional `<slot>` is
emitted with its branch key as `renderSlot`'s sixth argument, which a vue
runtime before 3.5.40 ignores (the review of #70 ran this build's tests on
the 3.5.32 runtime: all pass).

## 0.6.8 — 2026-10-05

A patch release on 0.x with one accessibility fix and nothing visible. From
the Mailinator audit of 2026-10-05; mailinator3000 and steaminator3000 (the
two applications with a `BatchRunner`) get it with the bump, without an edit.

- `BatchRunner` / `BatchRunnerCore`: the "Batch action" select is announced
  by its name. Its `aria-label` sat on the outer `<div>` of naive-ui's
  select, which never takes focus: Tab landed on an unnamed wrapper, and
  after Enter on the filter's text field, read as "edit text, blank". Both
  are named "Batch action" now; the wrapper Tab lands on has `role="group"`,
  as a date picker's does.
- `v-focus-label` names naive-ui selects too (plain, filterable and
  multiple): the wrapper Tab lands on, and the filter's text field. Use it
  instead of `aria-label` on an `NSelect`. The name holds when a form
  enables a select that was disabled at mount, and when `filterable` is
  switched on later.

Not covered yet: the kit's own `FormSelect`. Its `ariaLabel` still lands on
the outer `<div>`, so its Tab stop is announced without a name (issue #68).
Naming it changes what `getByLabel(label)` matches in an application, which
this release promises not to do; it comes with its own upgrade note.

Upgrading: no edit needed. `getByRole('region', { name: 'Batch actions' })
.getByRole('textbox')` (mailinator3000) and finding the select component by
its `aria-label` attribute (steaminator3000) work as before: the outer
`aria-label` stays. A Playwright `getByLabel('Batch action')` would now match
three elements; no application uses it, and `getByRole('group' | 'textbox',
{ name: 'Batch action' })` finds exactly one each.

## 0.6.7 — 2026-10-05

A patch release on 0.x with one visible change. From a request of
2026-10-05 (movieinator3000's Change password dialog: the checkbox stood out
from the kit's look; make it a switch in a frame, like the other toggles);
movieinator3000 adopts it first.

- `PasswordChangeButton` with `offer-token-revocation`: "Also revoke all API
  tokens" is now a switch in `ToggleField`'s framed row (border, radius,
  fill, label and description type, switch on the right, vertically
  centred), as wide as the password fields, with a second line "Scripts and
  integrations that use them stop working." (new prop
  `revoke-tokens-description`). The whole row is the label, so a tap on
  its text toggles it too. The rest is unchanged: off by default,
  `revoke_api_tokens: true` only while it is on, kept after a refusal, off
  again after success, Cancel and Esc, disabled while the change is in
  flight, no row with `revokes-tokens`, `revoke-tokens-label` names it.
- The switch is a native checkbox with `role="switch"`, drawn by the new
  `.inator-switch` class as naive-ui's medium dark `NSwitch` (40×22 rail,
  18 px knob, on in `--color-brand`, the same focus glow, press stretch and
  disabled opacity; measured equal in Chromium). Naive's own `NSwitch`
  would have entered the initial bundle of every application that renders
  the button without already using `ToggleField`: fitnessinator3000 +8 975 B
  initial JS. With the native switch an application's
  naive chunk is unchanged; movieinator3000's initial JS grows by 601 B
  (the kit chunk) and the kit stylesheet by about 1 kB.
- `ToggleField` links its description to the switch (`aria-describedby`), so
  a screen reader reads it after the label. The accessible name is still
  the label alone.

Upgrading: a test that finds the option by its role must ask for a switch.
In Playwright, `getByRole('checkbox', { name: 'Also revoke all API tokens' })`
becomes `getByRole('switch', …)` (`check()`, `toBeChecked()` and Space work
as before); the same for Testing Library's `getByRole`. Tests that find it
in the DOM keep working: it is still an `input[type="checkbox"]` named
`revoke-api-tokens` inside a `<label>` that holds the text, with `checked`
(steaminator3000's `frontend/tests/components/settings-password.spec.ts` and
netruninator3000's `frontend/src/views/settings/SettingsView.test.ts` look
for it that way).

## 0.6.6 — 2026-10-05

A patch release on 0.x: one visible fix and two additions. Nothing to change
in an application. From a request of 2026-10-04 (movieinator3000:
"See all →"-style links become buttons); movieinator3000 adopts it first.

- `ResponsiveDrawer`: the header × sits on the first line of the title, as in
  the `ModalCard` sheet (ui-kit#56). On phones the bottom sheets
  (`FilterPopover`, `ActionMenu` and every bottom `ResponsiveDrawer`) drew it
  about 17–21 px lower, on the header divider: naive draws the close button
  `position: relative`, so the phone `top: 16px` added to the sheet's
  `margin-top: 26px`. Side drawers on desktops had the same 17 px drop from
  their `top: 18px`. The button now takes the header's top padding (the new
  `--inator-responsive-drawer-header-top`) plus half the difference between
  the title line and the 18 px glyph, and no `top` offset. An overlay ×
  (`close-placement="overlay"`) on a bottom drawer drops the 26 px
  `margin-top` that 0.6.0 also gave it and sits at
  `--inator-responsive-drawer-close-top` again, as before 0.6.0 (fitness's
  workout drawer, still on 0.5.x, sees no change). The header × of a
  headerless bottom drawer loses the same 26 px.
- `FilterToolbar` takes `search-input-props`, passed to its `SearchInput`'s
  `input-props` (ui-kit#58): for example
  `{ enterkeyhint: 'search', autocomplete: 'off' }`, so phones label the
  Enter key "Search" and browsers keep form history off the results. The
  field's `aria-label` stays `search-aria-label` unless these props set one.
- `SoftButton` and `ActionButton` take `to` (a vue-router
  `RouteLocationRaw`). With it they render a real link, `<a href>` through
  `RouterLink`, with the button's look: sizes, tones, variants, the icon slot,
  hover and the focus ring are unchanged, and middle click, "open in new tab"
  and a screen reader's "link" work. A plain click navigates in the
  application and still emits `click` (a listener that calls
  `preventDefault()` stops the navigation); modified and middle clicks stay
  with the browser. The link to the current page carries
  `aria-current="page"`. While `disabled` or `loading` the link has no
  `href`, `role="link"` and `aria-disabled="true"`, leaves the tab order and
  ignores clicks. `html-type` applies to buttons only. Without `to` both are
  the same buttons as before and need no router. See migration.md
  "Actions that open another page".
- `NotFoundPage`'s home action ("Dashboard" by default) is now such a link,
  so it opens in a new tab; it looks the same.

## 0.6.5 — 2026-10-03

A patch release, visible on phones. Nothing to change in an application.

- The darker, lightly blurred scrim that 0.6.0 put behind every phone sheet
  now also shows behind `ModalCard` sheets and the `useConfirmAction`
  confirm sheet. Since naive-ui 2.45 the modal mask sits beside the body
  wrapper, not inside it, and the kit's rule looked only inside, so these
  sheets kept naive's lighter mask (black at 40 %, no blur) instead of
  black at 62 % with a 3 px blur. The rule now anchors on
  `.n-modal-container` and works with naive-ui 2.44 and 2.45. The
  `ActionMenu`, `FilterPopover` and other bottom `ResponsiveDrawer` sheets
  already had it and look the same. Desktop dialogs are unchanged.
  Both rules read the new `--inator-sheet-scrim` (colour) and
  `--inator-sheet-scrim-blur` (backdrop filter) tokens in `base.css`.
- The kit's own tests run on naive-ui 2.45.3, the version the applications
  install (the peer range stays `>=2.44`).

## 0.6.4 — 2026-10-03

A patch release: `AutoLoadMore` looks ahead inside the kit's app layouts and
stops walking pages that add nothing. Nothing to change in an application.

- `AutoLoadMore` / `usePageAutoLoad` (0.6.3) measured the sentinel against
  the viewport, but the kit's app layouts scroll their content area, not the
  window (naive's layout scrollbar on desktops,
  `.ak-app-mobile-content-scroll` on phones). The look-ahead only stretches
  the observer's root, so inside that area the next page was asked for only
  once the end of the list was already on screen. The observer is now rooted
  at the nearest ancestor with `overflow-y` auto or scroll whose content is
  taller than it, looked up again after every page (the viewport when there
  is none), and the look-ahead counts from that box's bottom edge. A wrapper
  that grows with the list, such as one with only `overflow-x: hidden`, is
  passed over. A list directly in the window scroll behaves as before.
- A page that adds no items (all of it filtered or merged away) leaves the
  end of the list where it was, so auto-load asked for the next one at
  once, and again, for as long as the server said there was more. Now such
  a page pauses auto-load and the "Load more" button shows; a press, or a
  reset of the pager (a new search), resumes it. It reads the pager's
  `items`: `useCursorPager`'s result has them, an adapter may pass `items`.
  `usePageAutoLoad` returns `paused` and `loadNext()` for an application
  that draws the row itself.

## 0.6.3 — 2026-10-03

A patch release on 0.x: it adds API. Nothing to change in an application.
From a request of 2026-10-03 (movieinator3000's Library: load the
next page while scrolling instead of a "Load more" button); movieinator3000
adopts it first.

- New `AutoLoadMore` component (and `usePageAutoLoad` under it): put it
  right after the last item of a list that grows with the page scroll (a
  card grid, a feed) and it loads the next page once it is within `ahead-px`
  (default 600, `PAGE_AUTO_LOAD_AHEAD_PX`) below the viewport, through an
  `IntersectionObserver`. While the list does not fill the screen the next
  page follows without a scroll. The rules are `useTableAutoLoad`'s: never
  while a page loads, past the last page, or after a failed page until it
  is retried. A failed page shows its error and a visible, focusable
  "Try again"; keyboard and screen-reader users keep a "Load more" button
  in the Tab order (shown when the keyboard reaches it; the same button
  becomes "Try again", so focus stays on it) and a status that says
  "Loading more…". Without `IntersectionObserver` the button is always
  shown. The pager is `useCursorPager`'s result, or anything with
  `hasMore`, `canAppend`, `loadingMore`, `loadMoreError` (refs or getters)
  and `append()`; a pager or `ahead-px` that changes is followed. See
  `docs/data-controllers.md`.

  ```vue
  <div class="grid">
    <TitleCard v-for="title in pager.items.value" :key="title.id" :title="title" />
  </div>
  <AutoLoadMore :pager="pager" :ahead-px="800" />
  ```
- moneyinator3000's own sentinel in
  `frontend/src/views/transactions/useTransactionFeed.ts` (the
  `IntersectionObserver` around `loadMoreSentinel`) and its "Load more" row
  in `TransactionFeed.vue` can give way to `AutoLoadMore` when that app
  next bumps; it is the money application's call. Unlike the kit's, that
  copy asks again for a failed page each time the sentinel scrolls back
  into reach, and stops after one page while the list is shorter than the
  screen (the observer reports only crossings).

## 0.6.2 — 2026-10-03

A patch release: the password dialog's text stops changing with the
"Also revoke all API tokens" checkbox. Nothing to change in an application's
code; the change is visible. From a report of 2026-10-03
(netruninator3000's Change password dialog: the text under the title flipped
when the box was ticked).

- `PasswordChangeButton` with `offer-token-revocation` (and without
  `revokes-tokens`): the default description is "Other devices will be
  signed out." whether the checkbox is ticked or not; the checkbox says what
  happens to API tokens. It used to read "… API tokens keep working; revoke
  any you don’t recognise." unticked and "… and every API token will be
  revoked." ticked. Without the checkbox, and with `revokes-tokens`, the
  default is unchanged; a `description` the application passes is still used
  as is.
- netruninator3000 passes the same text through `description` while it is on
  0.5.x and can drop the prop when it moves to 0.6.2 or newer.

## 0.6.1 — 2026-10-02

A patch release: the close × of every kit popup loses its frame. Nothing to
change in an application's code; the change is visible. From a report
of 2026-10-02 (movieinator3000's "Change password" sheet on a phone: the
framed × clashed with the rest of the popup).

- The close button of `ModalCard` (and every kit dialog built on it), the
  `useConfirmAction` dialog, `ResponsiveDrawer`, `MeasurementEventModal` and
  the `MeasurementExplorer` history drawer is a bare 18px icon in the muted
  text colour: no border and no resting background, on desktops and in the
  phone sheets alike. The drawer's × was in naive's icon colour and is now
  muted like the others.
- Hover lays a soft 32px round background under it and raises it to the
  strong text colour. Keyboard focus does the same and adds a brand-coloured
  ring; focus that does not come from the keyboard (a drawer focuses its ×
  when it opens) no longer makes it look hovered. The confirm dialog's × is
  in the Tab order, as before, and now shows that ring when Tab reaches it;
  the ModalCard × stays out of the Tab order, as before (Esc closes it).
- The tap target is 40px square around the icon and stops where the title
  ends (the title keeps 11px clear of the ×).
- The × is centred on the first line of the title: the confirm dialog's sat
  5.25px high (on desktops and in the phone sheet), the `ModalCard` sheet's
  2.25px high.

## 0.6.0 — 2026-10-02

A minor release on 0.x: on phones every kit popup becomes a bottom sheet.
Nothing to change in an application's code; read the upgrading note, the
change is visible. From a report of 2026-10-02 (movieinator3000's
"Change password" on a phone: a centred card the keyboard covered, over a
barely dimmed page); movieinator3000 adopts it first.

- Below `INATOR_MOBILE_BREAKPOINT` (767px) `ModalCard` is a bottom sheet:
  full width on the bottom edge, rounded top corners, a grab handle,
  swipe down to close (not while `busy`, nor with `closable` or
  `mask-closable` off), title and subtitle with the close button, a
  scrolling body, the `footer` slot below the body with full-width 44px
  buttons and the bottom safe-area inset, content height up to 92dvh. It
  slides up instead of scaling in. Every kit dialog built on it follows
  (password change, create/reveal/revoke token, generate/reveal/revoke
  invite, `BatchRunner`'s select-by-login).
- New `useKeyboardInset(element, active)` and `keyboardInset()`: from the
  VisualViewport API a sheet sits on top of the on-screen keyboard (iOS
  Safari; Android Chrome without `interactive-widget`) and the focused
  field is scrolled into view inside it, so the keyboard never hides the
  field being typed in or the submit button. `ModalCard` and bottom
  `ResponsiveDrawer`s use it.
- The `useConfirmAction` dialog is a compact sheet: title, text, and the
  two buttons stacked at full width, confirm above Cancel (Cancel keeps the
  initial focus).
- `FilterPopover` opens its fields in a sheet titled by `label`, with
  Reset and Done (new `done-label`) at the bottom.
- `ActionMenu` opens an action sheet: one 52px row per option, groups and
  submenus as a heading over their options, then a Cancel row (new
  `cancel-label`); arrow keys move between the rows. The sheet is named by
  `aria-label`, which it also shows as its muted title.
- A darker, lightly blurred scrim behind every sheet (also behind bottom
  `ResponsiveDrawer`s).
- Opt out per instance: `mobile-sheet="false"` on `ModalCard`,
  `FilterPopover` and `ActionMenu`, `mobileSheet: false` in
  `confirmAction(...)`.
- Accessibility: the sheets stay modal dialogs (focus moves in and returns,
  Escape closes). `ModalCard` and `ResponsiveDrawer` are now named by their
  title on every viewport (the dialog had no accessible name before; a
  plain `title` becomes its `aria-label`), unless the application names
  them. A `ResponsiveDrawer` whose focus trap left focus outside the
  drawer now moves it to the drawer's first control.
- Bottom `ResponsiveDrawer`s (phones) drop naive-ui's own header, body and
  footer padding (24px a side) under the kit's, which naive-ui's selectors
  used to add on top, and line the close button up with the title. A
  `content`-height bottom drawer grows with its body; it used to show only
  the header and footer.
- The kit dialogs' "esc to close" / "esc to cancel" footer hints are hidden
  on touch screens without a mouse; new class `.inator-keyboard-hint` does
  the same for an application's hints.
- `useMediaQuery` reads the query when it is created, so a component
  mounted already open starts in the right layout.

Upgrading: on phones every `ModalCard`, confirmation, `FilterPopover` and
`ActionMenu` of the application turns into a bottom sheet on the bump, and
bottom `ResponsiveDrawer`s lose their extra 24px side padding. Look at each
popup at 390px. A popup that must stay a centred dialog takes the opt-out:

```vue
<ModalCard v-model:show="open" title="Pick a seat" :mobile-sheet="false">…</ModalCard>
```

Add `interactive-widget=resizes-content` to the viewport meta of
`index.html` so Android Chrome shrinks the page above the keyboard:

```html
<meta name="viewport" content="width=device-width, initial-scale=1, viewport-fit=cover, interactive-widget=resizes-content">
```

A browser test that closed a phone popover by clicking its trigger again
now finds the trigger behind the sheet's scrim: close the sheet (Done,
Cancel, Escape) instead. See `docs/migration.md` §10.

## 0.5.12 — 2026-10-02

A patch release on 0.x: it adds API. Nothing to change in an application.
From the netruninator3000 audit of 2026-10-02; netruninator3000 adopts all
three first.

- `PasswordChangeButton` takes `offer-token-revocation`: the dialog shows an
  unchecked "Also revoke all API tokens" checkbox (`revoke-tokens-label`).
  Checked, the request also carries `revoke_api_tokens: true` and the default
  description says every API token will be revoked; unchecked, the request
  is unchanged. It needs inator-backend-kit 0.16.0 or newer, which deletes
  the tokens with the new password; an older backend ignores the field and
  keeps them, so turn the prop on in the same change as the backend bump.
  The box is kept after a refusal and cleared on success, Cancel and Esc;
  with `revokes-tokens` it is not shown. `usePasswordChange` exposes it as
  `revokeApiTokens`. It is a native checkbox, so the button adds nothing of
  naive-ui's to an application's initial bundle. See `docs/settings.md`.

  ```vue
  <PasswordChangeButton :manager="password" :username="user.username" offer-token-revocation />
  ```
- New `useTableAutoLoad(pager, { container, aheadPx, rows })` loads a
  height-bounded `NDataTable`'s next page when its body is scrolled within
  `aheadPx` (default 400) of the last row, and without a scroll while the
  rows do not reach that far (first page, every page, rows removed
  locally). Never while a page loads, past the last page, or after a failed
  page until the application retries it. A table mounted hidden (`v-show`,
  an inactive tab) loads only its first page; call `check()` when it is
  shown. See `docs/data-controllers.md`.
  netruninator3000 replaces the scroll code in `DomainInventoryPanel.vue`;
  mailinator3000 can replace `isNearScrollEnd` in `utils/accounts.ts`.
- New `selectionColumn({ rowKey, rows, checkedRowKeys, onUpdateCheckedRowKeys,
  rowLabel })` replaces naive-ui's `{ type: 'selection' }` column, whose
  checkboxes a screen reader announces only as "checkbox". Each one is named
  ("Select <row>", the header "Select all rows"), with naive's select-all,
  mixed state, disabled rows and shift-click ranges. The application keeps
  its selected keys; drop the table's `checked-row-keys`. See
  `docs/migration.md` §6. Visible on adoption: the boxes are the kit's native
  `.inator-checkbox` (16px, 2px radius like naive's, checked and mixed filled
  with `--color-brand`, the tick in `--color-brand-fg` like a primary
  button's label), not naive's, which keeps naive's checkbox out of the
  initial bundle; the cells keep naive's selection geometry.
- New `.inator-checkbox` in the kit stylesheet: a native checkbox in
  naive-ui's checkbox geometry, used by the two items above.

## 0.5.11 — 2026-10-02

A patch release on 0.x. Nothing to change in an application on
inator-backend-kit 0.14.0 or newer.

- `SignUpForm` shows its invite hint. `invitePlaceholder` never reached the
  invite input, and `FloatingField` painted every placeholder transparent,
  so the hint was declared but never seen. Now the focused, empty invite
  field shows it in the dim text colour; with the label inside the field
  (not focused) it stays hidden, as before.
- The default hint is `WI-XXXX-XXXX-XXXX`, the shape inator-backend-kit
  0.14.0 and newer issue (it was `WI-XXXX-XX`). An application still on an
  older backend kit passes the old shape:

  ```vue
  <SignUpForm invite-placeholder="WI-XXXX-XX" @submit="register" />
  ```

  Applications that already pass their own `invite-placeholder` (for example
  `DASH-XXXX`) now see it in the focused field.
- `FloatingField` `placeholder` follows the same rule: visible once the label
  has floated, hidden while the label sits inside the field.

## 0.5.10 — 2026-10-02

A patch release on 0.x: it adds API and fixes two accessibility gaps.
Nothing to change in an application; screen readers announce two things
differently (below). From the movieinator3000 audit of 2026-10-02.

- New directive `vFocusLabel` names the element a keyboard actually lands
  on inside a naive-ui date picker, time picker or slider. `aria-label` on
  `NDatePicker`/`NSlider` lands on an outer `<div>` that never takes focus,
  and a `FormField` label does not reach it either, so the field was
  announced without a name. The directive names exactly one element per
  field (the picker's input wrapper, given `role="group"`; each slider
  handle), so Playwright `getByLabel(label)` still finds one element with
  the `<input>` inside. See `docs/migration.md` §8.

  ```vue
  <script setup lang="ts">
  import { vFocusLabel } from '@inator/ui-kit'
  </script>
  <template>
    <n-date-picker v-model:value="watchedOn" type="date" v-focus-label="'Watch date'" />
    <n-slider v-model:value="rating" :min="1" :max="10" v-focus-label="'Rating'" />
  </template>
  ```

  movieinator3000 replaces `v-inner-label` (`lib/innerLabel.ts`) with it.
- `FilterDateRange` names its two pickers that way: Tab on "Start date" now
  announces "Start date" (it was a blank group). The label moved from the
  picker's outer `<div>` to its input wrapper; nothing looks different.
- `formatCount` takes `copyLocale`, the language the unit words are written
  in, separate from the number locale. Default: `locale`, as before.

  ```ts
  formatCount(21, { locale: 'uk-UA', copyLocale: 'en', unit: ['watch', 'watches'] }) // "21 watches"
  formatCount(1, { locale: 'ja-JP', copyLocale: 'en', unit: ['watch', 'watches'] })  // "1 watch"
  ```

  movieinator3000 replaces `formatCountOf(n, unit, locale)` with
  `formatCount(n, { locale, copyLocale: 'en', unit })`.
- New `formatDuration(minutes, { locale, copyLocale, unitDisplay, empty })`
  writes minutes as hours and minutes, dropping a zero part: `222` → "3h
  42m", `180` → "3h", `42` → "42m". Digits from `locale`, unit words from
  `copyLocale`. Also exported from `@inator/ui-kit/runtime`. See
  `docs/app-runtime.md`.

  ```ts
  formatDuration(222, { locale: 'uk-UA', copyLocale: 'en' })   // "3h 42m" (not "3г 42х")
  formatDuration(74045, { locale: 'de-DE', copyLocale: 'en' }) // "1.234h 5m"
  ```

  movieinator3000 replaces `formatWatchTime(m, locale)` with
  `formatDuration(m, { locale, copyLocale: 'en' })` and `formatHours(h,
  locale)` with `formatDuration(h * 60, { locale, copyLocale: 'en' })`.
  Visible there: "0h 42m" becomes "42m", "3h 0m" becomes "3h", and an
  average of "0h" becomes "0m".
- The mobile menu (`AppLayout` below 768px) moves focus to its first
  control, the brand "Home" button, when it opens, and is announced as
  "Menu". Until now focus stayed on "Open menu" behind the open drawer.
  Closing it returns focus to "Open menu", as before. A focus ring shows
  only after keyboard use.
- `PasswordChangeButton` takes `revokes-tokens`: the default description
  then reads "Other devices will be signed out and every API token will be
  revoked." instead of "API tokens keep working". Set it in the same change
  that turns on backend-kit `token_revoked_on_password_change=True`; an
  application `description` still wins. See `docs/settings.md`.

  ```vue
  <PasswordChangeButton :manager="passwordChange" :username="user.username" revokes-tokens />
  ```
- New opt-in stylesheets: `@inator/ui-kit/style/core.css` is `style.css`
  without `MeasurementExplorer` and `MeasurementEventModal` (103.6 kB
  instead of 126.8 kB raw, 15.9 kB instead of 18.9 kB gzip), and
  `@inator/ui-kit/style/measurements.css` carries only those two. Together
  they are exactly `style.css`, which stays the default.

  ```ts
  import '@inator/ui-kit/style/core.css'
  import '@inator/ui-kit/style/measurements.css' // only with MeasurementExplorer
  ```

  movieinator3000 (no explorer) switches its `style.css` import to
  `core.css`: its kit stylesheet goes from 126.6 kB to 103.4 kB raw.

## 0.5.9 — 2026-10-02

A release on 0.x that adds API and changes how data tables look. Read the
upgrading note before the bump if an application has a naive-ui data table.

- The kit stylesheet carries the fleet data-table look that
  steaminator3000 and netruninator3000 kept in their own CSS: mono uppercase
  column titles on a lifted header row, body-size cell text, a row hover,
  and first/last cells inset by `--inator-page-card-padding` so a table in a
  `PageCard flush` lines up with the cards around it (inner cell edges 12px
  below 760px). See `docs/migration.md` §6.
- `BatchActionBar` takes `persistent`: the bar stays on the page as a card
  with "0 selected" and disables the helpers that need a selection instead
  of hiding them, so selecting rows moves nothing below it. `helpers` picks
  the built-in helpers it shows. Without `persistent` the bar behaves as
  before. New type `BatchActionBarHelper`.

Upgrading: every `NDataTable` in an application takes this look on the
bump, with nothing to change in the application. Applications whose tables
have no styling of their own change visibly: mailinator3000's six tables
get the mono uppercase headers, the hover and the card-padding gutter. Look
at them after the bump; a table that must keep naive-ui's plain look needs a
scoped override. steaminator3000's rules in `frontend/src/styles/tailwind.css`
are the same rules and can be deleted with the bump; netruninator3000 drops
its gutter copy in `DomainInventoryPanel.vue`.

## 0.5.8 — 2026-10-01

A patch release on 0.x: a layout fix, no API change. See the upgrading note
below for a flush card whose own header is not inset 20px.

- `InteractiveRow` as a direct row of a `PageCard flush` takes the card's
  padding (`--inator-page-card-padding`: 20px, 16px on mobile) as its inline
  inset instead of 12px, so list content lines up with the padded filter and
  status cards around it (netruninator3000's monitors, scan jobs and domains
  sat 8px further left). Rows anywhere else keep 12px. Upgrading: nothing to
  change where the rows should line up with 20px cards (netruninator3000,
  cheatinator3000's known players list). A flush card whose own header uses a
  different inset sets `--inator-page-card-padding` on that card to it, in its
  own change before the bump (the variable does nothing to a flush card on an
  older kit), e.g. steaminator3000's account sidebar (header 12px):
  `.steam-account-sidebar { --inator-page-card-padding: 12px; }`. Rows nested
  in another element inside the card (moneyinator3000's grouped transactions,
  mailinator3000's account detail) do not move. See `docs/migration.md`.

## 0.5.7 — 2026-10-01

A patch release on 0.x: one fix; nothing to change in an application.

- `useNowTick` refreshes its shared "now" when the first consumer mounts
  after every consumer had unmounted. Until now that page rendered relative
  times against the moment the last consumer left (minutes or hours old)
  until the first 10 s tick. Nothing to change in an application.

## 0.5.6 — 2026-10-01

A patch release on 0.x: it only adds API; nothing to change in an
application.

- `TokenSettingsPanel` (and `CreateTokenModal`) take
  `requireCurrentPassword`: the create dialog asks for the current password
  and the payload carries `currentPassword`, for a backend built with
  backend-kit `create_auth_bundle(..., token_requires_password=True)`
  (backend-kit#46), which refuses a token without it. `TokenCreatePayload`
  gains the optional `currentPassword`. Nothing to change in an application
  that does not set the prop. One that turns on the backend option sets
  `require-current-password` on its `TokenSettingsPanel` in the same change
  and sends the create payload as it is (moneyinator3000 first, audit
  A-P2-1). See `docs/settings.md`.
- docs: `MetricCard` names no unit; pass `formatCount(n, { unit })` as its
  string `value`.

## 0.5.5 — 2026-10-01

A patch release on 0.x: it only adds API; nothing to change in an
application.

- `formatCount(value, { unit })` names the unit after the count in the plural
  form the locale's `Intl.PluralRules` picks: `{ unit: ['event', 'events'] }`
  gives `1 event`, `2 events`, `1,234 events`; a language with more forms
  passes `{ one, few, many, other }` (`CountUnit`). It replaces hand-written
  plurals such as moneyinator3000's "1 events" and "1 active months". Nothing
  to change in an application; one that wants it replaces
  `` `${formatCount(n)} events` `` (or `n === 1 ? … : …`) with
  `formatCount(n, { unit: ['event', 'events'] })`. See `docs/app-runtime.md`.

## 0.5.4 — 2026-09-30

A patch release on 0.x: it only adds API; nothing to change in an
application.

- `apiErrorCode(error)` in `@inator/ui-kit/api` returns `detail.code` of
  backend-kit's canonical error body (`{"detail": {"code", "message",
  "params"}}`), and nothing for any other failure: what a page branches on
  instead of the message, which is copy. `EventStreamError` carries the same
  `code` when the refusal that ended a stream had one. It replaces
  steaminator3000's `apiErrorCode` and the request wrapper steam kept around
  `openEventStream` only to add the code; cheatinator3000 and
  healthinator3000 read the same field by hand. Nothing to change in an
  application. See `docs/api-client.md`.

## 0.5.3 — 2026-09-29

A patch release on 0.x: it only adds API; nothing to change in an
application.

- `SegmentedPicker` takes `fit="content"`: each segment is as wide as its
  label and the segments share the remaining width, instead of equal
  columns that cut a long label ("Watchi…") beside short ones on a phone.
  The default, `fit="equal"`, is unchanged. It replaces movieinator3000's
  app CSS that rewrote the picker's grid through the private
  `--inator-segment-count`; nothing to change in other applications. See
  `docs/migration.md` (ui-kit#38).

## 0.5.2 — 2026-09-29

A patch release on 0.x: it adds API and fixes two styles; nothing to change
in an application.

- `useScopedLoader({ scope, load, apply, reset, resetOn, errorMessage })`
  loads data that belongs to the active workspace or a route id: the latest
  request wins, a response for a scope the user has left is dropped, `loading`
  and `error` follow the latest request, `reset` clears the view when the
  scope changes, and unmount drops what is in flight. `load()` resolves
  `false` only when the current request failed. It replaces the ~35-line
  block around `createLatestRequestGate` that mailinator3000 repeats in seven
  composables. See `docs/data-controllers.md`.
- `useRequestGate({ abortable, invalidateOn })`: a latest or abortable
  request gate invalidated on unmount and, synchronously, when a source in
  `invalidateOn` changes, with `isScopeActive()`. It covers
  healthinator3000's `useRequestOwner` / `useModalRequestOwner`.
- `formatCount(value, { empty, locale })` in `@inator/ui-kit` and
  `@inator/ui-kit/runtime` prints a count grouped for the reader's locale,
  like `toLocaleString()`, and `—` for a missing one. `MetricCard` takes an
  optional `value`: a number goes through `formatCount`, a string is shown as
  given; the `value` slot still wins. Replaces the local copies in cheat,
  steam, netrun, fitness, money and dash. See `docs/app-runtime.md`.
- Fix: `FormSelect` no longer paints an opaque `--color-surface-inset` layer
  under naive-ui's translucent selection, so it has the same fill as `NInput`
  and `NSelect` in the same form (it was darker, e.g. 34,34,38 against
  40,40,43 in a `ModalCard`). Apps that use `FormSelect` (cheat, dash, movie)
  see their selects match the inputs next to them; nothing to change.
- Fix: a `PageHeader` title with no break point (a login, an e-mail address)
  wraps instead of being cut off at the right edge of a phone.

## 0.5.1 — 2026-09-29

A patch release on 0.x: it only adds API.

- `openEventStream` hands each event's frame to `onEvent` as a second
  argument: `{ event, id }`, the `event:` name (null for an unnamed event) and
  the id as of the last event delivered, kept across reconnects
  (`EventStreamFrame`, exported from `@inator/ui-kit/api`). A stream that
  multiplexes named events, such as netruninator3000's certificate stream, can
  use it instead of `consumeSse`.
  The failure the kit reports arrives with a null frame, so it can no longer be
  mistaken for a server event whose data has `type: 'error'`. A one-argument
  `onEvent` keeps working unchanged. See `docs/api-client.md`.

## 0.5.0 — 2026-09-29

A minor release on 0.x with no breaking change for applications: it fixes
`SearchInput`'s accessible name and adds `updateUser` to the auth store
controller. The controller's exported types gain a method, hence the minor.

- `SearchInput` puts its accessible name (`ariaLabel`, "Search" by default)
  on the text field instead of naive-ui's wrapper `div`, so screen readers
  announce it and `getByLabel(...)` / `getByRole('textbox', { name })` find
  the field. `input-props` an application passes still apply; an
  `aria-label` inside them wins. Nothing to change in an application; a test
  that looked the wrapper up by its label now gets the `<input>`.
- `createAuthStoreController` returns `updateUser(mutate)`: it runs a
  profile or settings save with the signed-in user and applies the user it
  returns, unless the session changed meanwhile (logout, sign-in, account
  switch, reload); then the result, or the error, is ignored and the call
  resolves to `null`. It replaces an application's own session-generation
  guard around `applyUser`, such as movieinator3000's `updateProfile`. See
  `docs/api-client.md`. Code that builds an `AuthStoreControllerBase` by
  hand, a test double for example, adds the method.

## 0.4.1 — 2026-09-28

A patch release on 0.x: it only adds API.

- `openEventStream(request, path, onEvent, options)` in `@inator/ui-kit/api`
  opens a server-sent event stream through the application's own request and,
  with `reconnect`, keeps it open across drops: backoff 1 s, 2 s, 4 s, 8 s,
  then 15 s; a 4xx other than 408/429 ends the stream; `shouldReconnect`,
  `onResync` and `onConnectionChange` hooks. It is steaminator3000's
  `streamEvents`, so steam can switch to it with no behaviour change. See
  `docs/api-client.md`.
- `downloadBlob(blob, filename, { revokeAfterMs })` in
  `@inator/ui-kit/runtime` saves a blob as a file and revokes its object URL a
  minute after the click, not during it: a URL revoked at once can cancel the
  download or leave a still-open save dialog with a dead URL. Replace
  app-local `createObjectURL` / `click` / `revokeObjectURL` helpers with it.
  See `docs/app-runtime.md`.

## 0.4.0 — 2026-09-27

A minor release on 0.x with one breaking change: the password change moves
from `PasswordSettingsPanel`, now removed, into a dialog opened from the
account card. Only moneyinator3000 used the panel.

- `PasswordChangeButton` puts the password change in the account card: a
  "Change password" button for `AccountSettingsCard`'s `actions` slot that
  opens a dialog with current, new and confirm fields, driven by the same
  `usePasswordChange` controller. Refusals (wrong current password, password
  policy, rate limit) show in the dialog; on success it closes and emits
  `changed` for the application's toast. Closing the dialog forgets what was
  typed. See `docs/settings.md`.
- Breaking: removed `PasswordSettingsPanel`. To migrate, delete the panel and
  put `<PasswordChangeButton :manager="password" :username="auth.user.username"
  @changed="…toast…" />` first in `AccountSettingsCard`'s `actions` slot; the
  `usePasswordChange({ api })` manager stays as it is. The panel said "every
  other device has been signed out" itself; the dialog closes instead, so
  toast on `changed`. Its `successMessage` and `visible` props have no
  counterpart (wrap the button in `v-if` instead), and `subtitle` becomes
  `description`.
- On screens up to 640px `AccountSettingsCard` puts its actions on a row of
  their own under the identity, and the buttons share that row or wrap into
  full-width rows. Beside the identity, two actions left the username no room
  on a phone.

## 0.3.1 — 2026-09-27

- `PasswordSettingsPanel` no longer shows naive-ui's "Please Input" in its
  empty fields, nor adds it to their accessible names ("New password Please
  Input"); the labels name the fields. Nothing to change in an application.

## 0.3.0 — 2026-09-27

A minor release on 0.x: it removes the client half of the legacy body refresh.
Pair it with backend kit 0.3.0.

- `PasswordSettingsPanel` and `usePasswordChange({ api })` let a signed-in
  user change their password through backend kit's `POST /auth/password`:
  current, new and confirm fields, submit blocked until the confirmation
  matches, the server's refusal shown through `requestFailureMessage`, and on
  success the fields cleared and a message that every other device was signed
  out. Pass `username` so a password manager updates the right saved login.
  The route ships in backend kit 0.3.0. Place the panel after
  `InviteSettingsPanel` and pass `:username="auth.user.username"`; an
  application whose `.ci/smoke.json` declares `api.tagged_operations` adds
  `"POST /api/auth/password"` to its `auth` list. See `docs/settings.md`.
- Removed `browserSession: { migrateLegacyRefresh }`, the one-time exchange
  that sent a refresh token left in `localStorage` by the legacy client to
  `/auth/refresh` in the body. Backend kit 0.3.0 refuses that request (401
  `Missing refresh token`) and no Inator application set the option. A
  browser-session client now always deletes those stored tokens when it is
  created and refreshes only through the HttpOnly cookie. An application that
  still passes the option gets a type error; delete it. The client for the
  stateless token pair (no `browserSession`) is unchanged.

## 0.2.24 — 2026-09-24

- `TokenList` can show one column of the application's own: give the
  `extraColumn` slot, which receives `{ token }`, and title it with
  `extra-column-title`. It sits before Status and drops under the token's
  name on narrow screens. A list without the slot renders as before.
- `TokenList` takes the application's own items for each row's ⋮ menu:
  `row-actions` returns them per token, they are listed above Revoke, and
  picking one emits `rowAction` with the item's key and the token. Any key
  but `inator-token-revoke`, the kit's own Revoke, is the application's. With
  `can-revoke="false"` they still get a menu of their own. A list without
  `row-actions` renders and behaves as before.

## 0.2.23 — 2026-09-24

- `GenerateInviteModal`, and with it `InviteSettingsPanel`, offers invite
  lifetimes of 1 day, 7 days and 30 days, 7 days still selected. `never` is no
  longer a default choice: backend kit 0.2.9 refuses invite lifetimes over 30
  days, `never` included, unless the application lifts that limit. Such an
  application can still pass its own `preset-expiries`.
- Backend kit 0.2.9 answers a creator at the unused-invite cap with 409 and a
  lifetime over the limit with 400. Both details already reach the invite
  manager's `createError` and `requestFailureMessage(result.error)`, which is
  what applications toast, and the generate modal stays open; a test now
  covers both.

## 0.2.22 — 2026-09-24

- `revokeAll()` no longer fails from a tab whose access token lapsed while it
  sat idle: on a 401 it proves the session once with the refresh cookie and
  retries with the token that yields, without storing it. It renews only a
  token the tab held, and never once another tab has signed in, since the
  cookie would then belong to the other account. Other failures, and a
  renewal that fails too, are reported as before. Backend kit 0.2.8 shortens
  access tokens to ten minutes, which made the lapsed case the common one.

## 0.2.21 — 2026-09-06

- Reject response bodies that arrive after the session changed, and finish the
  local sign-out even when the server call fails.
- Label floating form controls for assistive technology and explain that a
  failed server sign-out may be restored by a reload.

## 0.2.20 — 2026-09-04

- Focus the safe cancel action when a confirmation dialog opens while keeping
  its close control in the normal keyboard tab order.

## 0.2.17 — 2026-09-04

- Align shared table pagination controls to the right edge of the footer.

## 0.2.16 — 2026-09-04

- Add `TablePagination` with shared page controls and an Inator dropdown for
  selecting the number of rows per page.

## 0.2.15 — 2026-09-03

- Standardize paginated data-table footers with centered controls, a clear
  divider, and responsive padding.

## 0.2.11 — 2026-09-02

- Apply the filter popover inset through the Naive UI surface theme instead of
  nesting it inside the native padding. The resulting single 14px/16px inset
  keeps filters clear of the border without making the panel oversized.

## 0.2.10 — 2026-09-02

- Give shared filter popovers a canonical 20px internal inset so fields,
  toggles, and reset actions do not crowd the surface boundary.

## 0.2.9 — 2026-09-02

- Add `TokenSettingsPanel` and `InviteSettingsPanel` composites around the
  existing injected credential managers, including recovery, modal lifecycle,
  permission gates, and typed operation-result events.
- Preserve application extension points for custom unavailable/notices,
  show-once token quick starts, and post-panel settings content.
- Remove the unused `MobileActionMenu` compatibility alias and the deprecated
  numeric `PageCard.padding` prop. Use `ActionMenu` and `PageCard flush`.
