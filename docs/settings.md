# Settings UI primitives

`@inator/ui-kit` provides presentation primitives and injected lifecycle
controllers for consistent Settings pages. They do not define a settings
table, endpoint path, permission model, or storage model. Domain settings
remain typed and owned by each app.

```ts
import {
  AccountSettingsCard,
  InviteSettingsPanel,
  PasswordChangeButton,
  PasswordSettingsPanel,
  SettingsRow,
  SettingsSection,
  TokenSettingsPanel,
  useInviteManager,
  usePasswordChange,
  useTokenManager,
} from '@inator/ui-kit'
```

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
- `preset-expiries` and `default-expiry` for the create/generate modal;
- `base-url` for token quick-start and invite share links;
- `revoke-confirm-word` on the token panel.

The invite modal offers 1 day, 7 days and 30 days, with 7 days selected. It
does not offer `never`: backend kit 0.2.9 refuses invite lifetimes longer than
30 days, `never` included, unless the application lifts that limit. An
application that does can pass its own `preset-expiries`.

`unavailable` and `notice` slots replace the default recovery presentations.
Both receive `{ error, loading, retry }`. `after` receives the manager for a
bounded product-specific extension. `TokenSettingsPanel.quickStart` receives
`{ token, meta }`; never persist the show-once token in application state.

When visibility or mutation permission is removed, the composites close the
corresponding create/revoke state and discard a show-once token reveal. Backend
authorization remains mandatory.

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
survives the change too, so the dialog's default description asks the user to
revoke any they do not recognise; keep that advice if you replace the copy.

Cancel, Esc, the close button and the mask close the dialog and forget what was
typed and any refusal, so the next dialog opens empty. None of them works while
the request is in flight.

Props: `manager` (required), `username` (the signed-in account, put in a hidden
`autocomplete="username"` field so a password manager updates the right saved
login), `disabled`, `label` (the button), `title`, `description`,
`current-label`, `new-label`, `confirm-label`, `cancel-label`, `submit-label`,
`mismatch-message`. Events: `changed` after a successful change and `failed`
with the failed result. Attributes such as `class` land on the button.

## PasswordSettingsPanel

The password panel lets a signed-in user change their password through backend
kit's `POST /auth/password`. The kit owns the route, so unlike the credential
panels there is no endpoint adapter to write: the application passes its API
client to `usePasswordChange` and renders the panel.

```ts
const { transport } = createInatorApiContext({ storageNamespace: 'moneyinator' })
const password = usePasswordChange({ api: transport })
```

```vue
<PasswordSettingsPanel
  :manager="password"
  :username="auth.user.username"
  @changed="toast.success('Password changed')"
/>
```

The panel has current, new and confirm fields. It keeps the submit button
disabled until all three are filled and the confirmation matches, and shows a
mismatch under the confirm field without sending anything. It posts
`{ current_password, new_password }` with the tab's bearer token. A refusal
appears in the panel as `requestFailureMessage` renders it: the server's message
for a 4xx (wrong current password, a new password the registration policy
refuses, too many attempts), the kit's service-unavailable copy for a 5xx. The
typed passwords stay so the user can correct them. On success the fields are
cleared and the panel says that every other device was signed out: the server
revokes every other browser session in the same transaction. This tab stays
signed in, and API tokens keep working. A token created from a stolen session
survives the change too, so the default subtitle asks the user to revoke any
they do not recognise; keep that advice if you replace the copy.

`usePasswordChange` options:

- `api` — the application's client (`createInatorApiContext(...).transport` or
  `createApiClient(...)`); only `post` is used;
- `path` — defaults to `/auth/password` (`PASSWORD_CHANGE_PATH`), relative to
  the client's `baseUrl`;
- `errorMessage` — `(error) => string`, `requestFailureMessage` by default. The
  refusal's stable code is on the returned `ApiError` as
  `error.body.detail.code` when the application wants its own copy per code.

The controller exposes the three field refs, `mismatch`, `canSubmit`,
`submitting`, `error`, `changed`, `submit()` and `reset()`. `submit()` resolves
to `{ status: 'applied' }`, `{ status: 'failed', error }`,
`{ status: 'invalid', reason: 'incomplete' | 'mismatch' }` or
`{ status: 'busy' }`.

Panel props: `manager` (required), `username` (the signed-in account, put in a
hidden `autocomplete="username"` field so a password manager updates the right
saved login), `visible`, `title`, `subtitle`,
`current-label`, `new-label`, `confirm-label`, `submit-label`,
`mismatch-message`, `success-message`. Events: `changed` after a successful
change and `failed` with the failed result, for applications that toast.

The backend side is described in backend kit's README under "Password
change"; the route ships in backend kit 0.3.0. When the application's
`.ci/smoke.json` declares `api.tagged_operations`, it also adds
`"POST /api/auth/password"` to the `auth` list there: that inventory is exact,
so deploy smoke fails on an operation it does not list. A file without
`tagged_operations` needs no entry.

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
  owns the Healthinator integration form. Token/invite permissions and API
  methods remain app-owned but their repeated list/create/reveal/revoke state
  should use `useTokenManager` and `useInviteManager`. Use the settings panels
  when the complete standard lifecycle is present.
- Keep the first shared blocks in canonical order: `AccountSettingsCard`, then
  `TokenSettingsPanel`, then `InviteSettingsPanel` when those capabilities are
  available, then `PasswordSettingsPanel`. Put app-specific `SettingsSection`
  blocks after them.
- Do not turn unrelated settings into a generic JSON/KV table to fit these
  components. They standardize presentation only.
- Slotted controls retain their own loading, disabled, validation, and error
  behavior. `busy` on a section communicates state but does not disable them.
