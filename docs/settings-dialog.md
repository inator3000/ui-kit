# SettingsDialog: settings as a routed dialog

`@inator3000/ui-kit/v2` since 1.53.0. The application's settings open as a dialog
over the page the user is on, as Claude's do, and every screen of it is a URL
(`/settings/workspaces/7`): a reload, a link opened in a new tab, a deep link
and the browser's back all work, and the page under it stays mounted.

## Wiring it

Three parts: the route, the page view and the dialog.

```ts
// router.ts
import { createRouter, createWebHistory } from 'vue-router'
import { installModalRoutes, modalRoute } from '@inator3000/ui-kit/v2'

export const router = createRouter({
  history: createWebHistory(),
  routes: [
    // ...the pages
    // The dialog's route: draws nothing itself. `fallback` is the page under
    // it when it is opened from no page (a deep link, a new tab).
    modalRoute('/settings/:rest(.*)*', { fallback: '/', meta: { requiresAuth: true, title: 'Settings' } }),
    { path: '/:pathMatch(.*)*', component: NotFoundPage },
  ],
})
// Before the app mounts, so the first navigation (a reload on /settings/...) is seen.
installModalRoutes(router)
```

```vue
<!-- App.vue -->
<AppScaffold v-bind="..." :workspace-nav="workspaceNav" @select="onSelect">
  <PageRouterView />
  <SettingsDialog :sections="sections" searchable :sub-label="workspaceName">
    <template #default="{ section, sub, open }">
      <AccountSection v-if="section === 'account'" />
      <WorkspaceScreen v-else-if="section === 'workspaces' && sub" :id="sub" />
      <WorkspacesSection v-else-if="section === 'workspaces'" @open="id => open('workspaces', id)" />
    </template>
  </SettingsDialog>
</AppScaffold>
```

- `PageRouterView` replaces the application's `<RouterView>`: the route's
  page, or with a modal route on screen the page under it. Inside it
  `useRoute()` is that page's route, so `/things/:id` keeps its `id` while
  the dialog is over it, and the page is not mounted again when the dialog
  closes. Its default slot is `RouterView`'s.
- The scaffold's nav keeps the page under the dialog current; the scroll
  restoration (`installInatorRouterLifecycle`) leaves the page where it was;
  `useDiscardGuard` does not ask "Discard changes?" when a modal route opens
  over the page (nothing is left); a navigation from the dialog to another
  page (a link in it) asks, through a router guard the page holds while it is
  mounted, and closing the dialog back onto the page asks nothing.

## The dialog

`SettingsDialog` is shown while the route is under `basePath` (`/settings`).
The path after it is `section/sub`: `section` one of `sections`' keys, `sub`
the rest (a workspace's id), both given to the default slot with
`open(section, sub?)` and `close()`.

| Prop | Default | |
| --- | --- | --- |
| `sections` | | `{ key, label, icon?, keywords?, anchors? }[]`: the nav's rows, in order. `icon` an 18px glyph component (`navIcons.account`, `.workspaces`, `.tokens`, `.invites`, `.preferences`), looked up by the key and the label when left out, none with `null`. `keywords` more words the search finds it by. | `anchors` (`{ key, label, keywords? }[]`) the settings on its page the search finds by name, each a link to the field (see Settings links).
| `title` | `Settings` | The dialog's title, the nav's name, the phone's index title. |
| `basePath` | `/settings` | |
| `subLabel` | | The name of the screen under the section: the heading reads "Workspaces › Home" (the section a link back), the phone's bar "Home" with "‹ Workspaces". |
| `searchable` | `false` | A search at the top of the nav: filters the sections by label, keywords and their `anchors`; a setting it finds is listed under its section, a link to the field; Enter opens the first section, or its first setting found when the words match only that setting. |
| `searchPlaceholder`, `noMatchesLabel`, `closeLabel` | | The words. |

Slots: the default (the screen), `#heading` (after the heading's words: a
"current" chip), `#actions` (what the screen adds, "+ Create token", at the
end of the title's line) and `#description` (a line under the title); each
gets the slot props, so one slot serves every screen. It exposes `open` and
`close`. The header is `SettingsPageHead`: its title line is one standard
Button (32px) tall, so a screen with an action and one without start their
content at the same place. On a phone the description and the action open
the screen's body.

**A desktop**: a 900×680 card (less on a small screen) with the modal's
surface, border, radius, shadow and scrim. On its left a 232px column on the
first surface with the title, the search and the sections as 40px rows like
the sidebar's (the current one in the brand colour on its tint; links, so a
middle click opens a section in a new tab). On the right the heading, the ×
and the screen, which scrolls; a new screen starts at its top. With no
section in the URL the first one is shown.

**A phone** (767px and narrower): a sheet over the whole height from the
bottom edge, its bar the drag handle (a swipe down closes it): back, the
title in the middle and the ×, 56px on every screen, so nothing in it moves
when "‹ Settings" comes. `/settings` is
the index (the sections as 48px rows with a chevron); a section's screen has
"‹ Settings" back to the index, a screen under it "‹ Section". Back is the
browser's back when the entry before is that screen (so the button and the
browser's back agree), a replace otherwise (a deep link). A section opened
from the index is an entry of its own: the browser's back (Safari's edge
swipe) shows the index with the sheet still open, a second back closes it.
Android's back (Chrome's button and gesture) is no history back while the
sheet is open: Chrome hands it to the open dialog as a close request, as it
does Escape. On a section it is the back button, on the index it closes the
sheet, one level per press; Escape still closes from any screen.
An iOS home screen web app (`navigator.standalone`) has no edge swipe of its
own; there a swipe right from the screen's left edge (starting within 24px,
64px or more) is the back button. Not on Android or a desktop installed app,
whose own back gesture would go back a second time.

**Closing**: the ×, Escape, a click on the scrim, the swipe. It goes back
through the history to the page the dialog was opened over (past every screen
visited in it), or (a deep link, a reload in a new tab) replaces the URL with
that page: the route's `fallback`. A reload keeps the page the dialog was
opened over (it is kept in the history entry's state).

**Focus**: a native `<dialog>` on the top layer, the page inert, Tab stays
inside. It starts on the search (`searchable`) or the current section's row on
a desktop, on the screen's title on a phone, and moves to the new screen's
title when a phone screen changes; the browser gives it back on close. A
`Modal` or `ConfirmDialog` opened from a screen stands over it.

## The content

The screens are `SettingsGroup`s of `SettingsRow`s (the label on the left,
the control on the right; `layout="stacked"` for a wide one):

```vue
<SettingsGroup title="Members" :count="members.length">
  <template #actions><Button size="small" @click="invite">Invite member</Button></template>
  <SettingsRow v-for="m in members" :key="m.id" :label="m.name" :description="m.joined">
    <Select v-model="m.role" :options="roles" />
  </SettingsRow>
</SettingsGroup>
<SettingsDangerZone>
  <SettingsRow label="Leave workspace" description="You are the only owner.">
    <Button variant="quiet" tone="danger" disabled>Leave</Button>
  </SettingsRow>
</SettingsDangerZone>
```

- `SettingsGroup`: a heading line (`title`, `count` beside it in the
  monospace, `#actions` at its right end) and the rows in a frame of their
  own (a border, a 12px radius, as `ListSection` frames a picker's rows),
  `description` under the heading, `#empty` for a frame with no rows,
  `tone="danger"` for the danger colour. A `<section>` named by its heading.
  The title is a label: one line, cut with an ellipsis and whole in its
  tooltip; the description is prose and wraps (a long word anywhere).
  `#actions` stay whole (2.32.2+): when the title, its count and the
  actions do not fit on one line, the actions go under the title, still at
  the head's end, instead of being squeezed or cut; the count stays beside
  the title. On a computer a short title and its actions share the line.
- `SettingsDangerZone`: a `SettingsGroup` in the danger tone titled "Danger
  zone", its controls quiet `tone="danger"` Buttons, each asking before it
  acts. Say in a disabled action's row why it is disabled.

## Groups and the kit's pages

A section's `group` puts it under a heading in the nav: `account`,
`security`, `workspace`, `instance` (the kit's labels and order) or the application's
own key (named and ordered by the dialog's `groups`). With no grouped
section the nav is the flat list it always was. The Workspace heading carries
a switcher when the dialog has `workspaces` (`activeWorkspace`,
`workspaceActions`, `@select-workspace`). A long name (one unbroken
80-character word) is cut with an ellipsis on the switcher and in its menu,
whole in a tooltip; the menu hangs from the switcher's left end, as wide as
it at the least and 360px at the most, inside the screen. Leave the Instance sections out for
anyone who is no admin: a group with no section is not drawn.

`settingsSections` are the kit's sections, each at one flat URL: its pages
(`/settings/account`, `/tokens`, `/invites`, `/sessions`, `/general`,
`/members`, `/users`, `/registration`), and `notifications`, a page the
application draws. List the ones the application uses with its own.
`settingsSections.sessions` (Security → Sessions, 2.30+) is
`SettingsSessionsPage` over `createKitRoutes().sessions` (backend-kit
2.10.0+ `/auth/sessions`): where the account is signed in, this device first
with its badge, each session's browser and system, address, last activity
and sign-in day; Sign out per row (this device's asks first, then emits
`signedOut`: forget the tokens and go to the sign-in page) and "Sign out
all other sessions" (asks first). A session the server could not describe
(no `BrowserSessionClientMixin`, or one from before it) is "Unknown device"
with no address. A chip under the device says how the session signed in
(backend-kit 2.11.0+ with `BrowserSessionSignInMixin`): "Password", or for
single sign-on the provider's name ("Authentik"; "SSO" when it has none). A
session the server does not say this for has no chip, never "Unknown".
Every row has the same shape at every width (2.32.1+): the device's name on
one line, cut with an ellipsis; its chips on a line of their own, "This
device" first, then the sign-in method (no line when it has neither);
"address · last active" on one line; "Signed in <date>" on its own line; and
Sign out in a column at the row's end, centred on the row. On a narrow
screen "Sign out all other sessions" goes under the "Signed in" title, still
at the head's end, as every `SettingsGroup`'s actions do.
`settingsSections.notifications` (`/settings/notifications`, a bell, found
by "push") names a page the application draws itself: a
`SettingsHeadParts` and a `SettingsGroup` with `PushNotificationsRow` and the
application's own notification rows.

```vue
<script setup lang="ts">
const sections = computed(() => [
  settingsSections.account, settingsSections.tokens, settingsSections.invites,
  settingsSections.general, settingsSections.members,
  { key: 'devices', label: 'Devices', group: 'workspace' },          // the application's own page
  ...(me.is_admin ? [settingsSections.users, settingsSections.registration] : []),
])
</script>

<SettingsDialog :sections="sections" :workspaces="workspaces" :active-workspace="current.id" @select-workspace="switchTo">
  <template #default="{ section }">
    <!-- `sso`: createSsoRoutes(transport), backend-kit's single sign-on (optional) -->
    <SettingsAccountPage v-if="section === 'account'" :user="me" :password="password" :sso="sso" />
    <!-- `workspaces` / `activeWorkspace` (2.42.0): only with backend-kit >= 2.22.0 and create_auth_bundle(token_every_workspace=True) -->
    <SettingsTokensPage v-else-if="section === 'tokens'" :manager="tokens" :base-url="origin" :workspaces="workspaces" :active-workspace="current.id" />
    <!-- `settings`: may this account create invites; the lifetime is the server's INVITE_TTL_DAYS -->
    <SettingsInvitesPage v-else-if="section === 'invites'" :manager="invites" :base-url="origin" code-prefix="THING" :settings="kit.inviteSettings" />
    <!-- Security → Sessions: `signedOut` after this device signed itself out -->
    <SettingsSessionsPage v-else-if="section === 'sessions'" :routes="kit.sessions" @signed-out="auth.signedOut" />
    <!-- `workspaceAvatar`: useAvatarUpload({ api: transport, path: () => workspaceAvatarPath(current.id) }), a getter: the workspace in use at each request; the Picture row (2.8) -->
    <SettingsGeneralPage v-else-if="section === 'general'" :workspace="current" :rename="rename" :leave="leave" :remove="remove"
      :avatar="workspaceAvatar" :avatar-url="current.avatar" :can-change-avatar="current.role !== 'viewer'" @avatar-changed="auth.refreshMe"
      :leave-consequences="[`API tokens that act in ${current.name} stop working.`]">
      <template #rows>                                               <!-- after Name -->
        <SettingsRow label="Default currency"><ComboBox v-model="currency" :options="currencies" /></SettingsRow>
      </template>
      <template #groups>                                             <!-- own frames, before the danger zone (1.79) -->
        <SettingsGroup title="Warranties"><SettingsRow label="Warranty ends soon">…</SettingsRow></SettingsGroup>
      </template>
    </SettingsGeneralPage>
    <SettingsMembersPage v-else-if="section === 'members'" :routes="memberRoutes" :workspace-name="current.name" />
    <DevicesPage v-else-if="section === 'devices'" />                <!-- SettingsHeadParts for its description -->
    <SettingsUsersPage v-else-if="section === 'users'" :routes="kit.admin" :current-user-id="me.id" can-delete />
    <SettingsRegistrationPage v-else-if="section === 'registration'" :routes="kit.admin" :sso="sso" />
  </template>
</SettingsDialog>
```

The pages take adapters, not fetches: `SettingsMemberRoutes` (`members`,
`setRole`, `remove`, `invite?`), `AdminUserRoutes`, `AdminSettingsRoutes`,
a `TokenManager`, an `InviteManager`, a `usePasswordChange()`. Their slots,
kept few: Account `#rows` (in the profile) and `#danger`; General `#rows`
(after Name, in the same group), `#groups` (the application's own
`SettingsGroup`s, each framed under its heading, between that group and
the danger zone) and `#danger`. What a row may do is the
server's: a member's `can_remove` / `can_change_role`, an account's
`can_disable` / `can_delete` / `can_change_admin` / `can_reset_password`,
with `reasons`; false switches the action off and says why under it and in
its tooltip, and the row cannot be picked for a bulk action. The pages apply
no role rules of their own. Members' roles are backend-kit's `WorkspaceRole`
(`DEFAULT_SETTINGS_ROLES`: owner, editor, viewer; Owner and Editor chips in
the brand colour, Viewer neutral), a filter each after All with its count;
`roles` gives an application's own (`plural` names its filter). The
instance's Admin (Users page) is another role, an account's `is_admin`.
What fails is said where it failed, from the manager's errors (1.65): API
tokens and Invites that could not load say so in an error notice with Try
again where the rows would be (not "No active tokens"); a refused create is
said in its dialog, which stays open with what was typed; a refused revoke
in a toast, the row kept; a refused Delete of a dead token (`remove`) in a
toast worded by the manager like a revoke (`errorMessage` with operation
`remove`), the row kept; in Select → Revoke/Delete/Remove N each refusal is
its own toast named by the token, the success line counts only what went
("1 of 2 tokens removed") and the refused rows stay picked. API tokens' own Create dialog asks for no
password (1.68.0; backend-kit 1.12 mints without one, and the old
`requireCurrentPassword` is ignored), so no application dialog is needed
(`onCreate` still opens one). Account's
password dialog offers "Also revoke all API tokens", off until ticked
(`offerTokenRevocation`, true by default; false for an application without
tokens; `revokesTokens` for a backend that revokes them on every change),
and `passwordChanged` says `{ revokedApiTokens }`. General's
`leaveConsequences` are sentences the Leave question says after its own
("API tokens that act in Home stop working.").

When a row goes from its ⋮ (a delete after the kit's question), focus goes
to the same control of the row now in its place, else the row before. The
kit's own rows need nothing for it (`Row`, a table's `tr`, the credential
rows); an application's own row element marks itself with `data-row-id`.
With no row left, focus goes to the list's search box, else the nearest
heading still there of what held the list: its card's, or, when the card
went with its last row (drawn only while it has rows), the section's over
it. Never the page's body.

A page's action and its line of description go to the dialog's header (`SettingsHeadParts`, an application's page can use it
too); the long lists (API tokens, Invites, Members, Users) take the pane
whole: the box, counted filters, sortable heads, 15 rows then 25 more,
Select and bulk actions.

## Settings links

A link can name one setting, not only its page:
`settingsLink('general', 'default-search')` is
`/settings/general#default-search` (the hash is the setting's `anchor`,
`basePath` the third argument). The anchor is a stable name: a hint on a
page, an error message that points at a setting, a document or a message
keeps working while the page around it changes.

Mark the setting with `anchor` on its `SettingsRow` (or on a
`SettingsGroup`, for a group with no control of its own):

```vue
<SettingsRow label="Default search" anchor="default-search">
  <TextInput v-model="search" aria-label="Default search" />
</SettingsRow>
```

Followed (a `RouterLink`, `router.push`, a reload, a pasted address), the
dialog opens on that page, waits for the row to be drawn (a page that loads
its data first draws it later; a few seconds at most), scrolls it to the
middle of the pane, marks it for a moment (`ik-settings-anchor--flash`, a
brand wash and a 2px ring that fade; the wash stands still under reduced
motion) and focuses
its first control, or the row itself when it has none. The same on a phone,
in the sheet. A new link while one is waiting wins. The ring is drawn
inside the row (2.44.1): a row lies edge to edge in its group's frame,
which clips what passes its border, so a ring around it lost its sides.

List a page's settings in its section's `anchors` so the dialog's search
finds them by name (`filterSettingsAnchors(sections, query)` is the same
match for an application's own search).

## Useful pieces

- `useModalRoute()`: `{ open, page, close(), push(to), back(to) }` for an
  application's own modal route.
- `SettingsPageHead` (`title`, `description`, `#leading`, `#actions`,
  `#trailing`): the dialog's screen header for a screen that draws its own
  (a list with its tools under the header), the same height.
- `isModalRoute(route)`, `settingsPath(base, section?, sub?)`,
  `settingsLink(section, anchor?, base?)`, `settingsLocation(path, base)`,
  `filterSettingsSections(sections, query)`, `filterSettingsAnchors(sections, query)`.

## The account menu

`AppScaffold`'s `workspaceNav` (and `AppAccount`'s `workspaceEntries`) are
rows under the workspaces in the account menu: "New workspace" as an action
key (emitted as `select`), "Manage workspaces" as the route
`/settings/workspaces`. With them the workspaces' group is shown for a single
workspace too. These two labels carry no trailing "…", though "New
workspace" opens a dialog.
