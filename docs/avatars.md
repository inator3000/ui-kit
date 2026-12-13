# Account avatars (v2)

The browser half of backend-kit's `avatars` module: one square picture per account, uploaded with a crop in
Settings → Account and shown wherever a person is.

The server half ships in backend-kit 2.1.0 (backend-kit #116); both are provisional until
Thinginator3000 runs on them (thinginator3000 #337), and these components with them.

## Wiring

The pictures are served only with the API's credentials, which an `<img>` cannot send, so `AccountAvatar` and
`WorkspaceAvatar` load them through authed images. An application that makes its transport with
`createInatorApiContext` needs no wiring for that: the context's `images` are the default, and its `clearTokens` (and
auth expiry) release them. Which images an avatar uses:

1. those `provideAccountAvatars(images)` gave above it (`null` loads none);
2. else those of the most recently made `createInatorApiContext` (with several contexts in one page, as in tests,
   the last one's);
3. else none: an API picture (under the page's `/api/`) shows the initials, and in development and tests
   `console.error` says once what is missing. Any other URL is used as it is.

A picture on another site (an absolute URL on another origin than the API's, such as a single sign-on provider's
picture in `avatar_url`) is shown as it is, with or without images: the API's credentials never go there, and the
transport would refuse to send them.

```ts
// Nothing to wire for the pictures: createInatorApiContext's images are the default.
// To use other images (another transport, a test double), in the root component:
// provideAccountAvatars(createAuthedImages(otherTransport))

// The shell: the picture in the account block and its menu.
const account = computed(() => auth.user && { name: auth.user.username, avatar: auth.user.avatar })

// Settings → Account.
const avatar = useAvatarUpload({ api: transport, onChange: () => auth.refreshMe() })
// <SettingsAccountPage :user :avatar="avatar" :avatar-url="auth.user?.avatar ?? null" @avatar-changed="toast" />
// With single sign-on (backend-kit 2.24.0, `avatar_me_extra(..., oidc=sso)`): where the picture came from.
// <SettingsAccountPage … :avatar-source="auth.user?.avatar_source ?? null" :avatar-sso-label="auth.user?.avatar_sso_label ?? null" />

// Members: `avatar` on each row, and the page's `avatars`.
// <SettingsMembersPage :routes :workspace-name avatars />
```

Anywhere else a person is shown in a list, `AccountIdentity`: the avatar, the name, "you" and the account's state,
in one line sized for a table row and a phone:

```vue
<AccountIdentity :name="user.username" :url="user.avatar" :you="user.id === me" />
<AccountIdentity :name="user.username" :url="user.avatar" state="disabled" sub="Admin · joined 3 d ago" />
<AccountIdentity :name="invite.note" state="pending" />
<!-- rows under a group titled "Pending": the title says it once -->
<AccountIdentity :name="invite.note" state="pending" :state-chip="false" />
```

- `state`: `active` (the default); `disabled`, the avatar and the name muted and a **Disabled** chip; `pending`,
  someone invited without an account yet, an envelope in the muted tone on a faint round tile where the avatar would
  be (not a letter, which would read as somebody's initial), the name muted and a **Pending** chip.
- `stateChip: false` leaves the **Disabled** / **Pending** chip out where the list already says the state, as rows
  under a group titled "Pending"; the muted name and the envelope stay, and `#chips` still shows.
- `sub` (or `#sub`) is a line under the name, the avatar beside both; `#chips` adds the page's own chips after the
  state's. `avatar: false` leaves the avatar out (a pending person keeps the envelope). `size` is the avatar's px (24).
- The labels are props: `youLabel`, `disabledLabel`, `pendingLabel`.
- The avatar is always round (a person's is); it and the envelope are hidden from a screen reader, the name beside
  them says who it is.
  The name is cut with an ellipsis before "you" or a chip is.

Members, Users (`SettingsUsersPage`, `AdminUsersPanel`) draw their people with it. Users shows a picture where the
`/admin/users` answer has `avatar`; the initials otherwise.

A bare avatar elsewhere: `<AccountAvatar :name="username" :url="avatar" :size="24" />`.

A person's avatar is always round and a workspace's always a square with rounded corners. The kind decides it,
not the place: `AccountAvatar` is always round (its `shape` is ignored), and an `EntityAvatar` with
`kind="user"` or `kind="workspace"` takes that shape over `shape`.

## Behaviour

- On Settings → Account the avatar is the button (`AccountAvatarMenu`): a pencil on its lower right corner, and a
  click on either, or Enter, Space or ArrowDown, opens a menu (a sheet on a phone): **Upload photo** and, with a
  picture, **Remove photo**. For a picture single sign-on brought (`avatarSource` `"sso"`), **Remove photo** is shown
  off with "Synced from <`avatarSsoLabel`>. Change it there, or upload your own." ("single sign-on" without a label):
  the next sign-in would bring it back. The avatar's button names the same text (`aria-describedby`, a visually hidden
  copy), because the menu's keyboard passes over the row that is off. Nothing on the page shows it otherwise; without
  `avatar` (no menu) nothing marks a synced picture, as nothing there removes it. An upload always replaces it;
  removing that upload brings the synced picture back at the next sign-in. After an upload or a removal the page takes
  the picture as uploaded (or gone) until `avatarSource` changes.
- `AccountAvatarMenu` on its own: `upload` (a `useAvatarUpload()`), `name` (the initials without a picture), `url`,
  `source` and `ssoLabel` (as the page's `avatarSource` / `avatarSsoLabel`), `describedBy` (the id of the text that
  says where the picture came from), `size` (34 by default). It shows no message of its own: a refused file or a
  failed removal is `v-model:problem`, for the page to show beside it (Settings → Account puts it under the e-mail).
  `changed` says the new URL or `null`.
- **Upload picture** (or **Change**; **Upload photo** in the account's menu) opens the file picker for JPEG, PNG,
  WebP and AVIF. Another type or a file over 10 MB is refused beside the controls, before anything is sent.
- `AvatarCropDialog` shows the file whole with a square over it: drag it, drag a corner (the opposite one stays),
  or use the arrows, + and − (Shift for bigger steps). It stays inside the picture and at least 32 of its pixels.
  The keys are not written in the dialog; the square's accessible name tells a screen reader. Pressing the square,
  a corner or the picture gives the square the focus, so the keys work after the mouse too.
  Only the picture round the square is dimmed, darkened without a tint. The previews are the sizes the apps use (72, 44 and
  28), all round, at full brightness.
- **Save picture** sends the file and the square as fractions of the upright picture (`crop_x/y/w/h`); the backend
  cuts, re-encodes and strips it. A refusal stays in the dialog.
- **Remove** (**Remove photo**) asks first, then removes it; the initials stand in again.
- A picture's URL changes with the picture, so the image cache never shows an old one.

## Workspace avatars

A workspace has a picture too (backend-kit 2.7.0, `inator_backend_kit.workspace_avatars`): a square with rounded
corners wherever it is shown, its initials without one.

```ts
import { useAvatarUpload, workspaceAvatarPath } from '@inator3000/ui-kit/v2'

// Settings → Workspace → General: the Picture row, before Name. Set up once beside the dialog, so the path is a
// getter, read at each request: after a switch Upload and Remove act on the workspace in use, not the first one.
const workspaceAvatar = useAvatarUpload({ api: transport, path: () => workspaceAvatarPath(current.value.id), onChange: () => auth.refreshMe() })
// <SettingsGeneralPage :workspace="current" :avatar="workspaceAvatar" :avatar-url="current.avatar"
//   :can-change-avatar="current.role !== 'viewer'" :reasons="{ avatar: 'Only owners and editors can change it.' }" … />

// The switcher and the chip: each workspace's `avatar` from `/auth/me`.
// <AppScaffold :workspaces="auth.workspaces" …>   (AppWorkspace.avatar: the account block's badge, its menu, the phone's More sheet)
// <SettingsDialog :workspaces="auth.workspaces" …> (SettingsWorkspace.avatar: the Workspace group's switcher)
```

- `AvatarField kind="workspace"`: Upload picture / Change / Remove and the same checks; the crop dialog's frame and previews are rounded
  squares and its title "Workspace picture".
- The Picture row shows the picture (or the initials) and, with `canChangeAvatar` (true by default), Upload / Change /
  Remove. Without it the row only shows the picture and `reasons.avatar` ("Owners and editors can change it." by
  default): a viewer's change is refused by the server anyway (403 `workspace_read_only`). Without `avatar` there is
  no Picture row, as before.
- `useAvatarUpload`'s `path` takes a string, a ref or a getter; a ref or a getter is read when each request is made.
- `WorkspaceAvatar` (`name`, `url`, `size`, `tone`): a bare workspace avatar, loaded through the same images as
  `AccountAvatar` (see Wiring), always a rounded square.
- A picture's URL changes with the picture; `avatarChanged` (or `onChange`) says the new one, `null` once removed.
