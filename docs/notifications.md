# Notifications: the bell and its settings

The browser half of backend-kit's `inator_backend_kit.notifications`
(`/notifications` routes). Web Push for a device stays `usePushNotifications`
and `PushNotificationsRow` (docs/push.md).

## The bell

```vue
<AppScaffold ...>
  <template #actions><AppBell /></template>
</AppScaffold>
```

```vue
<!-- AppBell.vue: rendered only signed in (the shell's private branch) -->
<script setup lang="ts">
import { NotificationBell, useNotificationInbox } from '@inator/ui-kit/v2'
const inbox = useNotificationInbox({ api: transport, navigate: path => router.push(path) })
</script>
<template><NotificationBell :inbox="inbox" :workspaces="names" :current-workspace="activeId" /></template>
```

- `AppScaffold`'s `#actions` slot: beside the account block at the
  sidebar's foot (a 20px wordmark fills the 200px sidebar's top), above the
  avatar when collapsed, at the phone bar's end. Nothing renders without it,
  and the account block's layout is unchanged then. In the phone bar the bell
  is a 36px button with a 22px glyph, like the search, and as the bar's last
  button its glyph ends where the page's cards do.
- The badge: the unread count, `9+` past nine; the button's name says it
  ("Notifications, 3 unread").
- `useNotificationInbox` polls `GET /notifications/unread-count` every 60 s
  while the tab is visible and at once when it comes back (`pollMs`).
- Opening the bell loads the newest page (desktop: a popover under it; phone:
  the kit's bottom sheet). Pressing a row marks it read, closes the panel and
  goes to its link; without `navigate` (a full navigation, `fullNavigation`,
  default `location.assign`) the page leaves only once the read is answered,
  so it is not aborted. Escape closes the
  panel, also after a control that took focus with it went away (Mark all as
  read, Try again, Show older). A failed load is `inbox.error` (`load` or
  `more`), shown with the list's `loadFailed` / `moreFailed` labels; Try
  again fetches what failed (`more`: the older page, keeping the rows shown). The dot at a row's end flips read/unread. "Mark all as
  read" sends the newest row shown (`up_to`), so one arriving meanwhile stays
  unread. A change the server refuses is put back.

## Settings → Notifications

```vue
<NotificationPreferences :api="transport" @saved="..." />
```

One row per event type the server declares, with a checkbox per channel it
delivers (`available`; Push only with VAPID keys), and quiet hours on the
browser's zone (push waits; the in-app list is never held). Each change saves
at once with only that change; `saved` fires with the server's answer. A
refused save draws the boxes again from the saved state and says so.

Where the application has ntfy, the preferences carry the caller's
`ntfy: {url, token_set}` and the page adds an **ntfy app** group, all of it the
user's own:

- **ntfy topic URL**: `https://ntfy.sh/my-random-topic` or their own server
  (`https://ntfy.example.com/things`). **Generate topic** fills
  `https://ntfy.sh/` and 24 random letters and digits
  (`generateNtfyTopicUrl()`), for a user without a server. Empty: no ntfy for
  them, and the ntfy boxes above are off.
- **Access token**, optional, for a server with access control. It is
  write-only: the server answers only `token_set`, the field stays empty and
  says "Set"; **Remove token** sends `token: null`.
- **Save** sends `{ntfy: {url}}`, with `token` only when one was typed.
  backend-kit refuses anything but a public `https://…/<topic>` (400, its
  sentence shown under the group, the typed URL kept). **Open** links the
  saved topic in a new tab. **Send test** (`POST {basePath}/ntfy/test`) saves
  a changed URL first, then says whether ntfy took the message and, if not,
  ntfy's reason (`ntfy refused it (401)`).

Without ntfy the group is not there and no ntfy column is offered.
