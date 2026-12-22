# Settings UI primitives

`@inator3000/ui-kit` provides presentation primitives and injected lifecycle
controllers for consistent Settings pages. They do not define a settings
table, endpoint path, permission model, or storage model. Domain settings
remain typed and owned by each app.

```ts
import {
  AccountSettingsCard,
  InviteSettingsPanel,
  PasswordChangeButton,
  SettingsRow,
  SettingsSection,
  TokenSettingsPanel,
  useInviteManager,
  usePasswordChange,
  useTokenManager,
} from '@inator3000/ui-kit/v2'
```

Since 1.39.0 the same components exist on the clean layer,
`@inator3000/ui-kit/v2` (`SettingsSection`, `SettingsRow`, `AccountSettingsCard`,
`PasswordChangeButton`, `TokenSettingsPanel`, `InviteSettingsPanel`, the
lists, dialogs and chips), on the v2 `Card`, `Row`, `Modal` and controls; the
composables below are exported from both entries and are one module. The
props, slots and events are the root's but for `SettingsSection`'s
`description` (the root's `subtitle`); what was not ported and why is in
[v2.md](v2.md#status).

See [Shared data lifecycle controllers](data-controllers.md#token-and-invite-managers)
for the canonical token/invite adapters, modal bindings, stale-request
behavior, and migration map.

## AccountSettingsCard

Use the account card directly after the page header.

```vue
<AccountSettingsCard
  :username="auth.user.username"
  :secondary="auth.user.email"
>
  <template #meta>member since {{ joinedAt }}</template>
  <template #actions>
    <SoftButton>Sign out</SoftButton>
  </template>
</AccountSettingsCard>
```

Props:

- `username` — required primary identity.
- `caption` — small label, defaults to `Signed in as`.
- `secondary` — optional email or secondary identity.
- `initials` — optional avatar fallback; otherwise derived from `username`.
- `avatar-src` — optional image URL.
- `aria-label` — accessible section name, defaults to `Account`.

Slots: `avatar`, `username`, `secondary`, `meta`, and `actions`.

## SettingsSection

`SettingsSection` owns card chrome, an accessible heading, responsive header
actions, and an optional footer. Its default body is flush for rows. Set
`padded` when the body is an app-specific form or custom integration UI.

```vue
<SettingsSection
  title="Healthinator"
  subtitle="Send device measurements to canonical health storage."
  padded
>
  <!-- The typed integration form stays in Fitnessinator. -->
  <HealthinatorIntegrationForm />
  <template #footer>
    <SoftButton>Test</SoftButton>
    <ActionButton>Save</ActionButton>
  </template>
</SettingsSection>
```

Props:

- `title` — required section heading.
- `subtitle` and `eyebrow` — optional supporting copy.
- `heading-id` — optional explicit ID for deep links/tests; otherwise generated.
- `padded` — adds standard content padding.
- `busy` — exposes `aria-busy` while saving or loading.

Slots: `eyebrow`, `title`, `subtitle`, `actions`, default body, and `footer`.

## TokenSettingsPanel and InviteSettingsPanel

Use the settings composites when an application exposes the standard
list/create/reveal/revoke credential lifecycle. The application still creates
the manager because endpoint methods, response mapping, workspace scope, and
error copy are product policy. The panel owns the repeated recovery surface,
permission-aware list actions, and modal wiring.

```vue
<TokenSettingsPanel
  :manager="tokens"
  :visible="canSeeTokens"
  :can-create="canWriteWorkspace"
  :can-revoke="canWriteWorkspace"
  notice-tone="warning"
  @created="onTokenCreated"
  @revoked="onTokenRevoked"
>
  <template #quickStart="{ token }">
    <pre>curl {{ apiBase }}/api/reports -H "X-API-Token: {{ token }}"</pre>
  </template>
</TokenSettingsPanel>

<InviteSettingsPanel
  :manager="invites"
  :base-url="publicBaseUrl"
  :can-generate="canInvite"
  :can-revoke="canInvite"
  default-expiry="30d"
  @copy-code="onInviteCopied"
  @copy-link="onInviteLinkCopied"
/>
```

The host performs initial loading and reloads after workspace changes. The
panel calls `manager.load()` for its retry actions and emits `loaded`, `created`,
and `revoked` with the manager's typed result. This keeps toast decisions and
refresh-warning policy in the application without duplicating credential state.

Common props:

- `manager` — required `TokenManager` or `InviteManager` returned by the shared
  composable;
- `visible` — omits the whole capability, including modal state;
- `can-create` / `can-generate` and `can-revoke` — independently gate mutations
  while retaining read/copy access;
- `unavailable` — `auto` by default (load error plus no items), or an explicit
  boolean supplied by an application lifecycle;
- `title`, `subtitle`, action/empty/loading labels, unavailable/retry copy, and
  `notice-title`, `notice-retry-label`, `notice-tone`;
- `preset-expiries` and `default-expiry` for the token panel's create modal;
- `base-url` for token quick-start and invite share links;
- `revoke-confirm-word` and `delete-confirm-word` (typed to delete an expired
  token) on the token panel;
- `require-current-password` (and `current-password-label`) on the token
  panel: see below;
- `scope-options` on the token panel: see "Limiting a token to a scope".

The invite modal offers no lifetime: it asks only for the note. An invite
lasts the server's `INVITE_TTL_DAYS` (backend-kit: any whole number of days,
at least 1, 7 when unset; there is no maximum).

`unavailable` and `notice` slots replace the default recovery presentations.
Both receive `{ error, loading, retry }`. `after` receives the manager for a
bounded product-specific extension. `TokenSettingsPanel.quickStart` receives
`{ token, meta }`; never persist the show-once token in application state.

### Creating a token asks for no password

The create dialog asks for a name, a lifetime and, with `scope-options`, an
access scope; it does not ask for the current password (1.68.0). backend-kit
1.12 mints a token for a signed-in session alone, because an account that
signs in through OIDC has no password to give. The token itself is the
control: shown once, listed with its last use, revocable, expiring after
`90d` unless the user picks otherwise.

`require-current-password` and `current-password-label` are still accepted
and ignored, so an application passing them keeps building; drop them when
you next touch the page (they go in 3.0). The manager's `create` receives
`{ name, expiresIn }` (and `scopes`), never `currentPassword`. Against a
backend-kit older than 1.12 with `token_requires_password` on, that is a 422:
upgrade both kits together. The password change keeps asking for the current
password.

### Limiting a token to a scope

A token handed to another service usually needs a slice of the API. A backend
built with backend-kit `create_auth_bundle(..., token_scopes=(...))` mints
tokens narrower than `all`. Pass the same names, `all` included, as
`scope-options` on `TokenSettingsPanel` (or `CreateTokenModal`): a list of
`TokenScopeOption` tuples `[value, label, help?]`. The create dialog shows an
"Access" picker, preselects the first option, shows the picked option's help
line, and the manager's `create` receives `scopes: [value]` next to `name` and
`expiresIn`. Send it as it is; a name the backend does not offer is a 422.
Without the prop nothing changes: no picker, and no `scopes` key.

When visibility or mutation permission is removed, the composites close the
corresponding create/revoke state and discard a show-once token reveal. Backend
authorization remains mandatory.

## Admin: AdminUsersPanel, AdminInviteSettings, ResetPasswordPage (v2, 1.58)

Over backend-kit ≥ 1.10 (`create_admin_router`, a `KitSettingMixin` model,
`InviteCodeHintMixin` invites). Show the section to admins only (`me.is_admin`);
every `/admin` route answers 403 to anyone else anyway.

```vue
<script setup lang="ts">
const kit = createKitRoutes(api)   // api: the kit's ApiClient (it has patch())
// can_create, default and longest lifetime; read again after an admin saves
const inviteSettings = ref(await kit.inviteSettings())
const reloadInviteSettings = async () => { inviteSettings.value = await kit.inviteSettings() }
</script>

<AdminUsersPanel :routes="kit.admin" :current-user-id="me.id" :base-url="origin" reset-path="/reset-password" @changed="onChanged" />
<AdminInviteSettings :routes="kit.admin" @saved="reloadInviteSettings" />
<InviteSettingsPanel :manager="invites" :invite-settings="inviteSettings" code-prefix="THING" />

<!-- routes -->
<SignUpPage :register="register" :registration="kit.registration" logo-name="Thinginator" />
<ResetPasswordPage :reset-password="kit.resetPassword" logo-name="Thinginator" />
```

- A password reset answers a one-time code; the panel shows it once, as
  `<baseUrl><resetPath>?code=…` and bare. `ResetPasswordPage` takes the code
  off the address bar as soon as it has read it.
- `inviteSettings` on `InviteSettingsPanel` is the instance's: New invite only
  with `can_create`. Nobody picks an invite's lifetime: it is the server's
  `INVITE_TTL_DAYS` (backend-kit: whole days, at least 1, 7 by default). The Generate
  dialog asks only for the note and submits `{ note }`
  (`InviteCreatePayload`); backend-kit refuses a lifetime in the request.
  `KitInviteSettings` is `{ can_create }`, `KitAdminSettings` has no
  lifetime. The reveal says when the new code expires
  (`InviteRevealMeta.expires`: `createKitRoutes` passes the created invite's
  `expires`; the pages take it from the created invite when an adapter's
  `meta` has none). The panel
  shows what it is given: on the same screen as `AdminInviteSettings`, read
  the settings again on its `saved`.
- `changed` carries an account after a change. When it is the caller's own
  and no longer an admin, reload `me` and leave the Instance section: the
  panel stays mounted otherwise, and the server refuses every action.
- An application that draws its own users list (a table with search, filters
  and paging) keeps the panel's row menu: `useAdminUserActions({ routes,
  currentUserId, canDelete, changed, removed })` gives `menu(user)` for a row's
  `ActionMenu` and `act(key, user)` for its `select` (the same questions, toasts
  and refusals). `act` gives the focus back to the ⋮ it was called from once the
  request is answered, or for a reset once the code's dialog is closed, unless
  something else has it (3.7.1); a ⋮ that is off while `busy` names its row must
  be on again when `busy` clears. Its `reset` goes to `<PasswordResetRevealModal :reset
  :base-url @close="actions.reset.value = null" />`, the panel's own reveal.
- `offerTokenRevocation` (`AdminUsersPanel`, `SettingsUsersPage`, 3.7.0; off by
  default) asks before a reset code is made, with the switch the user's own
  password change has: "Also revoke all API tokens", off. On, the request sends
  `revoke_api_tokens` and using the code deletes the account's API tokens too.
  Needs backend-kit 2.34.0 or newer and an application with API tokens. A list
  of its own passes it to `useAdminUserActions` and adds `<PasswordResetAskModal
  :user="actions.resetFor.value" :busy="actions.busy.value !== null"
  @close="actions.resetFor.value = null" @create="actions.createReset" />`.
- Every action is in the menu. One that cannot be done is off with its reason
  under its label, as on Members. Your own row (no reset code, disable or
  delete, in backend-kit's words) is off whatever its flags say, since an older
  backend leaves them on. Otherwise the row's flags decide (backend-kit ≥ 1.10),
  with its `reasons`; only a row without flags gets the kit's own rule for a
  disabled account (no reset code, no Make admin: "Enable the account first").
- `SettingsUsersPage` draws the accounts as `SettingsMembersPage` draws
  members: All / Admins / Disabled, a Role column (Admin / User), an
  `AccountIdentity` per name, and on a phone the role and "joined" under it.
- `canDelete` only when the application wires `delete_user_fn`; without it the
  server answers `user_deletion_unavailable`.
- The sign-up page sends the setup code (`BOOTSTRAP_CODE`) in the same field
  as an invite: `register` posts it as `invite_code`. With open registration
  the details carry `invite: ''`; leave `invite_code` out then.
- A hashed invite lists without its code (`code: ''`, `id`, `hint`) and shows
  as `<codePrefix>-••••-••••-K7Q2` with no Copy; the code is in the reveal
  after New invite, once.

## Single sign-on: SsoSignIn, AccountSignInMethods, AdminSsoSettings (v2)

These run over backend-kit's `inator_backend_kit.oidc`, which is configured
only in the server's environment; nothing on these pages changes it. Change
a variable and restart:

| Variable | Default | Effect |
|---|---|---|
| `OIDC_ISSUER` | unset | The provider's issuer URL, exactly as its discovery document names it (Authentik: the provider's "OpenID Configuration Issuer", trailing slash included). |
| `OIDC_CLIENT_ID` | unset | The application's client id at the provider. With `OIDC_ISSUER`, single sign-on is configured; an issuer without a client id stops the server at startup. |
| `OIDC_CLIENT_SECRET` | unset | The confidential client's secret. Unset makes a public client that proves itself by PKCE alone. No route returns it. |
| `OIDC_BUTTON_LABEL` | `SSO` | The provider's name: "Sign in with <label>" on the login page, and the row's name in Settings → Registration. At most 64 characters. |
| `OIDC_ENABLED` | on | Single sign-on is on once the issuer and client id are set; `off` switches it off without removing them. |
| `OIDC_AUTO_REGISTER` | off | `on` creates an account on the first sign-in of an identity nobody linked yet. Existing accounts are never joined by e-mail. |
| `PASSWORD_LOGIN` | on | `off` switches password sign-in off for the instance. The lockout guard keeps it on until single sign-on is enabled and an admin has linked their own account (Settings → Account). |
| `PASSWORD_LOGIN_BREAK_GLASS` | off | Emergencies only (the provider is down while password sign-in is off): admins may sign in with a password whatever `PASSWORD_LOGIN` says. Set it, restart, sign in, then remove it and restart. Logged at startup and on each use. |

Switches take `on`/`off` (also `1`/`0`, `true`/`false`, `yes`/`no`); a value
that cannot be read stops the server at startup with the variable's name.
The provider's allowed redirect URI is below. Build the routes once and pass
them as `sso`:

```ts
import { createSsoRoutes } from '@inator3000/ui-kit/v2'
export const sso = createSsoRoutes(transport)   // instance-wide, no workspace
```

```vue
<SignInPage … :sso="sso" />
<SettingsAccountPage … :sso="sso" />
<SettingsRegistrationPage :routes="kit.admin" :sso="sso" />
```

- `SignInPage` shows "Sign in with <label>" above the form. It keeps
  `?next=`, explains `?sso_error=`, and hides the form while password
  sign-in is off on the instance.
- `SettingsAccountPage` adds a Single sign-on group: linked identities with
  Unlink, providers with Link, and a Password row with Remove. Each action
  asks for the current password first. Unlink and Remove are greyed out,
  with the reason, while they would leave no way in. The group stays hidden
  while no provider is enabled and nothing is linked.
- `SettingsRegistrationPage` adds a read-only Single sign-on group of one
  row: the provider (`OIDC_BUTTON_LABEL`), one line on its state, the chip
  (Off, Not tested, Connected ✓, Error) and **Test**. **Test** checks
  discovery, the JWKS and the signing algorithms; when it fails, or the
  provider signs only with HS256 or `none` ("pick a signing key in
  Authentik"), one line under the row says so. While
  `PASSWORD_LOGIN_BREAK_GLASS` is on, one warning line in the same style
  says "Break-glass password sign-in is on. Turn it off once SSO works."
  Nothing else is shown: the values are the environment's (the table
  above). With `OIDC_ISSUER` or `OIDC_CLIENT_ID` unset the group is one
  quiet row, "Not set up", with no Test (and the break-glass line, if it
  is on).
- The redirect URI to paste into the provider's allowed redirect URIs is
  not on the page. It is the application's public origin followed by
  `/api/auth/oidc/sso/callback` (backend-kit's `<api prefix><auth
  prefix>/oidc/<slug>/callback`, slug `sso`), e.g.
  `https://things.example.test/api/auth/oidc/sso/callback`. The admin
  payload still carries it as `redirect_uri`.
- Any answer that is not the payload (a backend without the routes, or a
  generic mock) counts as a failed load or action. The login page then keeps
  its password form.

## PasswordChangeButton

The signed-in user changes their password through backend kit's
`POST /auth/password` from a button in the account card. The button opens a
dialog with current, new and confirm fields. The kit owns the route, so there
is no endpoint adapter to write: the application passes its API client to
`usePasswordChange` and puts the button in `AccountSettingsCard`'s `actions`
slot, before any sign-out action.

```ts
const { transport } = createInatorApiContext({ storageNamespace: 'moneyinator' })
const password = usePasswordChange({ api: transport })
```

```vue
<AccountSettingsCard :username="auth.user.username">
  <template #actions>
    <PasswordChangeButton
      :manager="password"
      :username="auth.user.username"
      @changed="message.success('Password changed. Other devices were signed out.')"
    />
    <SoftButton tone="danger" @click="signOutEverywhere">Sign out everywhere</SoftButton>
  </template>
</AccountSettingsCard>
```

The dialog opens with the current password field focused. Its submit button
stays disabled until all three fields are filled and the confirmation matches;
a mismatch shows under the confirm field and nothing is sent. The request
carries `{ current_password, new_password }` and the tab's bearer token. A
refusal appears in the dialog as `requestFailureMessage` renders it: the
server's message for a 4xx (400 wrong current password, 422 a new password the
registration policy refuses, 429 too many attempts), the kit's
service-unavailable copy for a 5xx. The dialog stays open with what was typed,
so the user can correct it.

On success the dialog closes and the button emits `changed`. As with the token
and invite panels, the confirmation is the application's toast. The server has
revoked every other browser session in the same transaction; this tab stays
signed in and API tokens keep working. A token created from a stolen session
survives the change too, so without `offer-token-revocation` the dialog's
default description asks the user to revoke any they do not recognise; keep
that advice if you replace that copy.

A backend built with backend-kit
`create_auth_bundle(..., token_revoked_on_password_change=True)` revokes the
account's API tokens in the same change. Set `revokes-tokens` on the button in
the same change that turns the backend option on, so the dialog does not
promise that tokens keep working:

```vue
<PasswordChangeButton :manager="passwordChange" :username="user.username" revokes-tokens />
```

The default description then reads "Other devices will be signed out and every
API token will be revoked." A `description` the application passes still wins.

To let the user decide on each change instead, set `offer-token-revocation`.
The dialog then shows an "Also revoke all API tokens" switch under the fields,
off by default, in `ToggleField`'s framed row as wide as the fields, with the
line "Scripts and integrations that use them stop working." under the label.
The switch is the v2 `ToggleField` (a native checkbox with `role="switch"`), and
the whole row is its label. On,
the request also carries `revoke_api_tokens: true`, and backend kit deletes
every API token of the account in the transaction that stores the new
password. The default description is then just "Other devices will be signed
out." and stays the same whether the switch is on or not: the switch says what
happens to API tokens. Off, the request is the plain
`{ current_password, new_password }`. This needs backend kit 0.16.0 or newer:
an older backend ignores the field and keeps the tokens, so turn the prop on in
the same change as the backend bump. With `revokes-tokens` there is no switch,
because every change already revokes them.

```vue
<PasswordChangeButton :manager="passwordChange" :username="user.username" offer-token-revocation />
```

A refused change keeps the switch as the user left it, like the typed
passwords; success, Cancel and Esc turn it off with the fields. It cannot be
changed while the request is in flight. The label is `revoke-tokens-label`
(also the switch's accessible name) and the line under it
`revoke-tokens-description`. Find it in a test as
`getByRole('switch', { name: 'Also revoke all API tokens' })`, or in the DOM
as `input[name="revoke-api-tokens"]`.
The application's own "Sign out everywhere" confirmation and its toasts are its
copy; with `token_revoked_on_revoke_all=True` they should say that API tokens
stop working too.

Cancel, Esc, the close button and the mask close the dialog and forget what was
typed and any refusal, so the next dialog opens empty. None of them works while
the request is in flight.

Props: `manager` (required), `username` (the signed-in account, put in a hidden
`autocomplete="username"` field so a password manager updates the right saved
login), `disabled`, `revokes-tokens` (default description for a backend that
also revokes API tokens), `offer-token-revocation` (the "Also revoke all API
tokens" switch), `revoke-tokens-label`, `revoke-tokens-description`, `label`
(the button), `title`,
`description`,
`current-label`, `new-label`, `confirm-label`, `cancel-label`, `submit-label`,
`mismatch-message`. Events: `changed` after a successful change, with
`{ revokedApiTokens }` (true with `revokes-tokens`, otherwise whether the
switch was on: use it for the toast and to reload the token list; the switch
is off again by then), and `failed` with the failed result. Attributes such as `class` land on the button.

`usePasswordChange` options:

- `api` — the application's client (`createInatorApiContext(...).transport` or
  `createApiClient(...)`); only `post` is used;
- `path` — defaults to `/auth/password` (`PASSWORD_CHANGE_PATH`), relative to
  the client's `baseUrl`;
- `errorMessage` — `(error) => string`, `requestFailureMessage` by default. The
  refusal's stable code is on the returned `ApiError` as
  `error.body.detail.code` when the application wants its own copy per code.

The controller exposes the three field refs, `revokeApiTokens` (the
switch; sent only while `true`, cleared with the fields), `mismatch`,
`canSubmit`,
`submitting`, `error`, `changed`, `submit()` and `reset()`. `submit()` resolves
to `{ status: 'applied', revokedApiTokens }` (whether `revokeApiTokens` was
on when it was sent), `{ status: 'failed', error }`,
`{ status: 'invalid', reason: 'incomplete' | 'mismatch' }` or
`{ status: 'busy' }`.

The backend side is described in backend kit's README under "Password
change"; the route ships in backend kit 0.3.0. When the application's
`.ci/smoke.json` declares `api.tagged_operations`, it also adds
`"POST /api/auth/password"` to the `auth` list there: that inventory is exact,
so deploy smoke fails on an operation it does not list. A file without
`tagged_operations` needs no entry.

## DateTimeFormatSettings

A drop-in Settings card for how dates and times are written: **Time** Auto /
24h / 12h and **Date** Auto / `24 Oct 2026` / `24.10.2026` / `2026-10-24`
(each date option is labelled with today in that format), with an example of
now in the chosen formats. Auto follows the browser's language, as the kit did
before the preference existed. It needs no props or handlers:

```vue
<DateTimeFormatSettings />
```

The choice is the page's preference (`useDateTimeFormat`, see
[app-runtime.md](app-runtime.md#dates-and-times)): every kit component that
shows a date, and every application date written with `formatDate`,
`formatTime`, `formatDateTime`, `formatMonth` or `formatDayHeading`, changes at once. Signed in
to a backend on backend-kit 2.8.0+ (through `kit.me()`), it is saved on the account. Before
that it lives in localStorage, per origin. See
[app-runtime.md](app-runtime.md#date-and-time-preferences-290-backend-kit-280). On v2, Settings →
Account's Preferences group (`DateTimePreferencesGroup`) also offers the first day of the week and
the time zone. Props: `title` (default `Date & time`)
and `subtitle`. Place it directly after `Invites` (after `API tokens` where an
app has no invites), before the application's own Settings blocks.

## SettingsRow

Rows are for one setting and its control. `control-id` renders the row label as
a real `<label>` connected to the slotted control. Use `layout="stacked"` for a
wide control or small form; the default `inline` layout keeps toggles and short
actions aligned at the end.

```vue
<SettingsSection
  title="Preferences"
  subtitle="Display and scheduling preferences for this account."
>
  <SettingsRow
    label="Week starts on"
    description="Used by calendars and weekly summaries."
    control-id="week-start"
  >
    <n-select id="week-start" v-model:value="weekStartsOn" :options="days" />
  </SettingsRow>

  <SettingsRow
    label="Sync diagnostics"
    description="Include device details in integration logs."
    control-id="sync-diagnostics"
  >
    <n-switch id="sync-diagnostics" v-model:value="syncDiagnostics" />
  </SettingsRow>
</SettingsSection>
```

Props:

- `label` — required setting name.
- `description` — optional explanation.
- `control-id` — optional native label/control association.
- `layout` — `inline` (default) or `stacked`.

Slots: `icon`, `label`, `description`, `meta`, `control`, or the default slot as
the control fallback.

## Composition rules

- Keep app-specific settings and endpoint adapters in the app. Fitnessinator
  owns the Healthinator integration form. Token/invite permissions remain
  app-owned, and so do routes of the application's own (token scopes); the
  `/tokens` and `/invites` calls come from `createKitRoutes`
  ([api-client.md](api-client.md#kit-owned-routes)), and their repeated
  list/create/reveal/revoke state
  should use `useTokenManager` and `useInviteManager`. Use the settings panels
  when the complete standard lifecycle is present.
- Keep the first shared blocks in canonical order: `AccountSettingsCard` (with
  `PasswordChangeButton` in its actions), then `TokenSettingsPanel`, then
  `InviteSettingsPanel` when those capabilities are available. Put
  app-specific `SettingsSection` blocks after them.
- Do not turn unrelated settings into a generic JSON/KV table to fit these
  components. They standardize presentation only.
- Slotted controls retain their own loading, disabled, validation, and error
  behavior. `busy` on a section communicates state but does not disable them.
