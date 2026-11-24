# Account avatars (v2)

The browser half of backend-kit's `avatars` module: one square picture per account, uploaded with a crop in
Settings → Account and shown wherever a person is.

The server half ships in backend-kit 2.1.0 (backend-kit #116); both are provisional until
Thinginator3000 runs on them (thinginator3000 #337), and these components with them.

## Wiring

```ts
// The root component: every AccountAvatar loads through the API's credentials.
import { createAuthedImages, provideAccountAvatars } from '@inator/ui-kit/v2'
const images = createAuthedImages(transport)
provideAccountAvatars(images)

// The shell: the picture in the account block and its menu.
const account = computed(() => auth.user && { name: auth.user.username, avatar: auth.user.avatar })

// Settings → Account.
const avatar = useAvatarUpload({ api: transport, onChange: () => auth.refreshMe() })
// <SettingsAccountPage :user :avatar="avatar" :avatar-url="auth.user?.avatar ?? null" @avatar-changed="toast" />

// Members: `avatar` on each row, and the page's `avatars`.
// <SettingsMembersPage :routes :workspace-name avatars />
```

Anywhere else a person is shown: `<AccountAvatar :name="username" :url="avatar" :size="24" />`.

A person's avatar is always round and a workspace's always a square with rounded corners. The kind decides it,
not the place: `AccountAvatar` is always round (its `shape` is ignored), and an `EntityAvatar` with
`kind="user"` or `kind="workspace"` takes that shape over `shape`.

## Behaviour

- **Upload picture** (or **Change**) opens the file picker for JPEG, PNG, WebP and AVIF. Another type or a file
  over 10 MB is refused under the buttons, before anything is sent.
- `AvatarCropDialog` shows the file whole with a square over it: drag it, drag a corner (the opposite one stays),
  or use the arrows, + and − (Shift for bigger steps). It stays inside the picture and at least 32 of its pixels.
  The keys are not written in the dialog; the square's accessible name tells a screen reader. Pressing the square,
  a corner or the picture gives the square the focus, so the keys work after the mouse too.
  Only the picture round the square is dimmed, darkened without a tint. The previews are the sizes the apps use (72, 44 and
  28), all round, at full brightness.
- **Save picture** sends the file and the square as fractions of the upright picture (`crop_x/y/w/h`); the backend
  cuts, re-encodes and strips it. A refusal stays in the dialog.
- **Remove** removes it at once; the initials stand in again.
- A picture's URL changes with the picture, so the image cache never shows an old one.
