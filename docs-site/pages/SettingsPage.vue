<script setup lang="ts">
import Example from '../components/Example.vue'
import AccountSettingsExample from '../examples/AccountSettingsExample.vue'
import AccountSettingsSource from '../examples/AccountSettingsExample.vue?raw'
import SettingsSectionExample from '../examples/SettingsSectionExample.vue'
import SettingsSectionSource from '../examples/SettingsSectionExample.vue?raw'
import TokenSettingsExample from '../examples/TokenSettingsExample.vue'
import TokenSettingsSource from '../examples/TokenSettingsExample.vue?raw'
import InviteSettingsExample from '../examples/InviteSettingsExample.vue'
import InviteSettingsSource from '../examples/InviteSettingsExample.vue?raw'
import CredentialPartsExample from '../examples/CredentialPartsExample.vue'
import CredentialPartsSource from '../examples/CredentialPartsExample.vue?raw'
import DemoSource from '../examples/credentialDemo.ts?raw'
import AdminPanelExample from '../examples/AdminPanelExample.vue'
import AdminPanelSource from '../examples/AdminPanelExample.vue?raw'
import SettingsDialogExample from '../examples/SettingsDialogExample.vue'
import SettingsDialogSource from '../examples/SettingsDialogExample.vue?raw'
import AdminSsoExample from '../examples/AdminSsoExample.vue'
import AdminSsoSource from '../examples/AdminSsoExample.vue?raw'

// The pretend server the token and invite examples share is shown under
// each one's source, so the Code tab stands on its own.
const withDemo = (source: string) => `${source.trim()}\n\n// credentialDemo.ts\n${DemoSource.trim()}`
</script>

<template>
  <h1>Settings</h1>
  <p class="lead">
    A Settings page's shared blocks, in their canonical order: who is signed in (with Change password in
    its actions), the API tokens, the invites, then the application's own sections of rows. The token
    and invite lifecycles run over the shared managers (<code>useTokenManager</code>,
    <code>useInviteManager</code>) the application creates with its routes; the password change over
    <code>usePasswordChange</code> with its API client. Wiring and the backend side:
    <code>docs/settings.md</code>.
  </p>
  <pre class="ex__code"><code>import {
  AccountSettingsCard, PasswordChangeButton, SettingsSection, SettingsRow,
  TokenSettingsPanel, InviteSettingsPanel,
  SettingsDialog, SettingsGroup, SettingsGroupAction, SettingsDangerZone,
  TokenList, CreateTokenModal, TokenRevealModal, RevokeTokenModal, MaskedToken, TokenStatusChip,
  InviteList, GenerateInviteModal, InviteRevealModal, RevokeInviteModal, InviteCodeChip, InviteStatusChip,
  useTokenManager, useInviteManager, usePasswordChange, requestFailureMessage,
} from '@inator/ui-kit/v2'</code></pre>

  <h2>Parts</h2>
  <table>
    <thead><tr><th>Component</th><th>Props</th><th>Slots · events</th><th>Does</th></tr></thead>
    <tbody>
      <tr>
        <td><code>SettingsSection</code></td>
        <td><code>title</code>, <code>description</code> (the root's <code>subtitle</code>), <code>heading-id</code>, <code>padded</code>, <code>busy</code></td>
        <td><code>#title</code>, <code>#icon</code>, <code>#actions</code>, the default slot, <code>#footer</code></td>
        <td>A <code>Card</code> whose <code>CardHeader</code> is the section's heading; the body a <code>CardRows</code> of <code>SettingsRow</code>s, or a <code>CardContent</code> with <code>padded</code>; the footer a row of buttons at the right end. A <code>&lt;section&gt;</code> named by its heading. Not ported: <code>eyebrow</code> and <code>#eyebrow</code>, <code>#subtitle</code> (a <code>CardHeader</code> has a <code>badge</code> and a <code>hint</code> beside the title and a description under it, nothing above it).</td>
      </tr>
      <tr>
        <td><code>SettingsRow</code></td>
        <td><code>label</code>, <code>description</code>, <code>control-id</code>, <code>layout</code> inline · stacked</td>
        <td><code>#icon</code>, <code>#label</code>, <code>#description</code>, <code>#meta</code>, <code>#control</code> or the default slot</td>
        <td>One setting as a <code>Row</code> that only shows: the name (a <code>&lt;label for&gt;</code> with <code>control-id</code>), the description and a monospace meta line, a 34px icon tile before them, the control at the row's end or under the copy.</td>
      </tr>
      <tr>
        <td><code>SettingsGroupAction</code></td>
        <td><code>disabled</code>, <code>loading</code>, <code>to</code></td>
        <td>the default slot (the label) · <code>click</code></td>
        <td>The button in a <code>SettingsGroup</code>'s <code>#actions</code> ("New workspace", "Invite member"), small, in the one look every group's action has.</td>
      </tr>
      <tr>
        <td><code>AccountSettingsCard</code></td>
        <td><code>username</code>, <code>caption</code> ("Signed in as"), <code>secondary</code>, <code>avatar-src</code>, <code>aria-label</code> ("Account")</td>
        <td><code>#avatar</code>, <code>#username</code>, <code>#secondary</code>, <code>#meta</code>, <code>#actions</code></td>
        <td>Who is signed in: a 44px rounded <code>EntityAvatar</code> in the brand colour (the initials of the username without a picture), the caption, the username as the heading, the secondary line and the meta line; the actions beside, a row of their own on a phone. Not ported: <code>initials</code> (the v2 avatar takes them from the name; no application passed it).</td>
      </tr>
      <tr>
        <td><code>PasswordChangeButton</code></td>
        <td><code>manager</code>, <code>username</code>, <code>disabled</code>, <code>revokes-tokens</code>, <code>offer-token-revocation</code>, <code>revoke-tokens-label</code>, <code>revoke-tokens-description</code>, <code>label</code>, <code>title</code>, <code>description</code>, the field and button labels, <code>mismatch-message</code>, <code>reveal-label</code> ("Show {label}")</td>
        <td><code>changed({ revokedApiTokens })</code>, <code>failed(result)</code></td>
        <td>A <code>Button</code> opening a <code>Modal</code> (a sheet on a phone) with three password <code>TextInput</code>s in <code>Field</code>s, the "Also revoke all API tokens" switch as a <code>ToggleField</code>, the refusal as an <code>InlineNotice</code> in the dialog. Submit is disabled until the fields are filled and match; Escape, the ×, a click outside and Cancel forget what was typed, never while in flight. The toast after success is the application's. Each password has an eye, a toggle named after its field ("Show Current password"), hidden again on the next opening.</td>
      </tr>
      <tr>
        <td><code>TokenSettingsPanel</code>, <code>InviteSettingsPanel</code></td>
        <td>as the root's: <code>manager</code>, <code>visible</code>, <code>can-create</code> / <code>can-generate</code>, <code>can-revoke</code>, <code>unavailable</code>, <code>base-url</code>, the titles and labels, <code>notice-title</code>, <code>notice-retry-label</code>, <code>notice-tone</code>, <code>preset-expiries</code>, <code>default-expiry</code> (the token panel's; the invite panel ignores them); the token panel's <code>revoke-confirm-word</code>, <code>delete-confirm-word</code>, <code>require-current-password</code>, <code>current-password-label</code>, <code>scope-options</code></td>
        <td><code>#unavailable</code>, <code>#notice</code> (<code>{ error, loading, retry }</code>), <code>#after</code>, the token panel's <code>#quickStart</code>; <code>loaded</code>, <code>created</code>, <code>revoked</code>; the invite panel's <code>copy-code</code>, <code>copy-link</code></td>
        <td>The whole lifecycle over a manager: the list, create → reveal → revoke, a <code>Card</code> with a compact <code>EmptyState</code> and Try again when the list could not load and is empty, an <code>InlineNotice</code> with Retry when it could not reload. The host loads; the panel retries.</td>
      </tr>
      <tr>
        <td><code>TokenList</code>, <code>InviteList</code></td>
        <td><code>tokens</code> / <code>invites</code>, <code>loading</code>, <code>title</code>, <code>subtitle</code>, <code>action-label</code>, <code>empty-label</code>, <code>loading-label</code>, <code>can-create</code> / <code>can-generate</code>, <code>can-revoke</code>; the token list's <code>row-actions</code>; the invite list's <code>base-url</code>, <code>copied-code-text</code>, <code>copied-link-text</code></td>
        <td>the token list's <code>#extraColumn="{ token }"</code>; <code>create</code> / <code>generate</code>, <code>revoke(item)</code>, <code>row-action(key, token)</code>, <code>copy-code(code)</code>, <code>copy-link(url)</code></td>
        <td>A <code>Card</code> of <code>Row</code>s: a <code>CardHeader</code> with the count as its hint and the one action as a small primary <code>Button</code>; <code>Loading</code> while loading; a <code>CardEmpty</code> row with nothing (it adds the first when the action is allowed); a row per item with its name and chip, a monospace "last used · created" / "created · expires" line, the status chip at the end and a ⋮ <code>ActionMenu</code> (Revoke or Delete red; Copy code, Copy share link). The invite list copies and toasts itself ("Invite code copied"), then emits. Not ported: the table (its columns are the row's lines; <code>#extraColumn</code> is a line under the meta), <code>extra-column-title</code> (a line has no column heading; the slot's words name it).</td>
      </tr>
      <tr>
        <td><code>CreateTokenModal</code>, <code>GenerateInviteModal</code></td>
        <td><code>preset-expiries</code>, <code>default-expiry</code>, <code>loading</code>; the token dialog's <code>require-current-password</code>, <code>current-password-label</code>, <code>scope-options</code></td>
        <td><code>close</code>, <code>submit(payload)</code></td>
        <td>A compact <code>Modal</code> (rendered while wanted, with <code>v-if</code>, as the root's): a <code>FormStack</code> of <code>Field</code>s with a <code>TextInput</code> and <code>SegmentedPicker</code>s (the scope, the expiry), each with a help line; Enter submits; the dialog cannot be dismissed while <code>loading</code>. The invite dialog asks only for the note: the server's <code>INVITE_TTL_DAYS</code> is the lifetime, and its <code>preset-expiries</code> / <code>default-expiry</code> are ignored.</td>
      </tr>
      <tr>
        <td><code>TokenRevealModal</code>, <code>InviteRevealModal</code></td>
        <td><code>token</code> + <code>meta</code> / <code>code</code> + <code>meta</code>, <code>base-url</code>, the copy and done labels, the copied texts</td>
        <td>the token dialog's <code>#quickStart</code>; <code>close</code></td>
        <td>The secret shown once: in the monospace beside Copy, which writes the clipboard and says "Token copied" / "Invite code copied" as a toast (a refused write says so as an error). The token's dialog does not close on a click outside and shows a warning <code>InlineNotice</code> and a quick-start snippet; the invite's shows the share link with Copy link.</td>
      </tr>
      <tr>
        <td><code>RevokeTokenModal</code>, <code>RevokeInviteModal</code></td>
        <td><code>token</code> / <code>invite</code>, <code>loading</code>; the token dialog's <code>confirm-word</code>, <code>delete-confirm-word</code></td>
        <td><code>close</code>, <code>confirm</code></td>
        <td>A narrow <code>Modal</code> with what stops working and a summary; the token's with a type-to-confirm field (Delete and its own word for an expired token), the red primary button disabled until the word is typed. A <code>Modal</code> and not a <code>ConfirmDialog</code>: the request runs with the dialog open and a refusal leaves it where it was.</td>
      </tr>
      <tr>
        <td><code>MaskedToken</code>, <code>TokenStatusChip</code>, <code>InviteCodeChip</code>, <code>InviteStatusChip</code></td>
        <td><code>prefix</code>, <code>last4</code>, <code>mask</code>; <code>status</code>; <code>code</code>, <code>selectable</code>; <code>status</code></td>
        <td>—</td>
        <td>The small parts: a token's masked form and an invite's code in 24px framed monospace chips; the statuses as compact <code>ToneChip</code>s with their dot.</td>
      </tr>
      <tr>
        <td><code>AdminUsersPanel</code></td>
        <td><code>routes</code> (<code>createKitRoutes(api).admin</code>), <code>currentUserId</code>, <code>canDelete</code>, <code>baseUrl</code>, <code>resetPath</code></td>
        <td><code>changed</code></td>
        <td>Settings → Instance → Users over backend-kit ≥ 1.10 <code>/admin</code>: a row per account with “joined · last seen”, the admin and disabled chips, and a ⋮ to make or remove an admin, reset a password (a one-time code shown once, as a link to <code>resetPath</code>), disable, enable or delete. Disabling, deleting and removing your own admin role ask first; the caller's own row has no disable or delete. The server's refusals (the last admin) are toasts with its words.</td>
      </tr>
      <tr>
        <td><code>AdminInviteSettings</code></td>
        <td><code>routes</code> (<code>createKitRoutes(api).admin</code>), <code>variant</code> (<code>section</code> · <code>group</code>); <code>presetExpiries</code> is ignored</td>
        <td><code>saved</code></td>
        <td>Registration mode (invite only, open, closed) and who may create invites, each saved on change. An invite's lifetime is not here: the server's <code>INVITE_TTL_DAYS</code>.</td>
      </tr>
      <tr>
        <td><code>ResetPasswordPage</code>, <code>SignUpPage</code> <code>registration</code></td>
        <td><code>resetPassword</code> (<code>createKitRoutes(api).resetPassword</code>); <code>registration</code> (<code>createKitRoutes(api).registration</code>), <code>closedText</code></td>
        <td>—</td>
        <td>The page a reset link opens: the code leaves the address bar once read. The sign-up page follows <code>GET /auth/registration</code>: open drops the invite field, closed shows why, and with no account yet it asks for the setup code (<code>BOOTSTRAP_CODE</code>) and says the account becomes the admin. An invite kept only as a hash lists as <code>THING-••••-••••-K7Q2</code>, without Copy, and is revoked by id.</td>
      </tr>
      <tr>
        <td>the composables</td>
        <td colspan="3"><code>useTokenManager</code>, <code>useInviteManager</code>, <code>useCredentialManager</code>, <code>usePasswordChange</code> (its <code>api</code> a <code>PasswordTransport</code>: anything with <code>post(path, json, options)</code>, which the kit's <code>ApiClient</code> is), <code>requestFailureMessage</code> and the <code>is*Failure</code> helpers, <code>ApiError</code>: moved under <code>src/v2</code> unchanged, the root re-exporting them, so an application on either entry has one module. Not ported: <code>DateTimeFormatSettings</code> (no application renders it).</td>
      </tr>
    </tbody>
  </table>

  <h2>Examples</h2>
  <Example title="SettingsDialog: the whole Settings" description="The nav in groups: Account (Account, API tokens, Invites), Workspace (its switcher, General with the application’s Default currency row, Members, the application’s own Devices page) and Instance (Users, Registration) for an admin. The kit’s pages over the pretend servers through their adapters; every button works. A dialog on a desktop, a sheet with the groups as an index on a phone. The picker beside Open settings puts Registration’s Single sign-on section in one of its states." :code="withDemo(SettingsDialogSource)" width="full">
    <SettingsDialogExample />
  </Example>
  <Example title="AccountSettingsCard with PasswordChangeButton" description="Who is signed in, with Change password in the actions: the dialog asks for the current and the new password twice, offers the API-token switch, and refuses “wrong” as the current password to show the notice." :code="AccountSettingsSource" width="full">
    <AccountSettingsExample />
  </Example>
  <Example title="SettingsSection and SettingsRow" description="A section of rows with a select, a toggle and a small action, and a padded section holding the application's own form with a footer." :code="SettingsSectionSource" width="full">
    <SettingsSectionExample />
  </Example>
  <Example title="TokenSettingsPanel" description="Create token (a name, the current password, a scope and an expiry) reveals the token once with Copy; the row's ⋮ revokes after the word is typed, or deletes an expired token. On a pretend server." :code="withDemo(TokenSettingsSource)" width="full">
    <TokenSettingsExample />
  </Example>
  <Example title="InviteSettingsPanel" description="New invite reveals the code and its share link, each with a Copy that toasts; the row's ⋮ copies or revokes an unused invite." :code="withDemo(InviteSettingsSource)" width="full">
    <InviteSettingsExample />
  </Example>
  <Example title="AdminUsersPanel, AdminInviteSettings and a hashed invite" description="Settings → Instance on a pretend backend-kit: the ⋮ on each account (try removing misaka's admin role: you are asked, then refused as the last admin), the registration settings saving on change, and an invite whose code the server keeps only as a hash." :code="AdminPanelSource" width="full">
    <AdminPanelExample />
  </Example>
  <h2>AdminSsoSettings</h2>
  <p>
    The single sign-on section of Settings → Registration, read only. One status row (the provider, whether it
    works, Test), the redirect URI with Copy, a warning only for what is wrong, and the environment's values
    under a closed Details.
  </p>
  <Example id="sso-unconfigured" title="Not configured" description="No OIDC_ISSUER or OIDC_CLIENT_ID: the variables to set, and the redirect URI for the provider." :code="AdminSsoSource" width="full">
    <AdminSsoExample state="unconfigured" />
  </Example>
  <Example id="sso-untested" title="Configured, not tested" description="Everything is set; Test asks the provider." :code="AdminSsoSource" width="full">
    <AdminSsoExample state="untested" />
  </Example>
  <Example id="sso-connected" title="Connected" description="Test passed: the provider answers and signs with RS256." :code="AdminSsoSource" width="full">
    <AdminSsoExample state="connected" />
  </Example>
  <Example id="sso-hs256" title="Signs with HS256" description="Test answered, but the provider signs only with a shared secret: every ID token would be refused." :code="AdminSsoSource" width="full">
    <AdminSsoExample state="hs256" />
  </Example>
  <Example id="sso-password-off" title="PASSWORD_LOGIN=off, 3 accounts unlinked" description="Only single sign-on signs anyone in, and three accounts have no linked identity." :code="AdminSsoSource" width="full">
    <AdminSsoExample state="password-off" />
  </Example>
  <Example title="The small parts" description="MaskedToken, InviteCodeChip, and the two status chips." :code="CredentialPartsSource" width="full">
    <CredentialPartsExample />
  </Example>
</template>
