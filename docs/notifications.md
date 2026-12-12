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
import { NotificationBell, useNotificationInbox } from '@inator3000/ui-kit/v2'
const inbox = useNotificationInbox({ api: transport, navigate: path => router.push(path) })
</script>
<template>
  <NotificationBell
    :inbox="inbox"
    :workspaces="names"
    :current-workspace="activeId"
    :event-icons="{ maintenance: 'tasks' }"
    :labels="{ emptyHint: 'Maintenance coming due shows up here.' }"
    @settings="router.push('/settings/notifications')"
  />
</template>
```

- `AppScaffold`'s `#actions` slot: beside Search at the sidebar's top (the
  bell is Search's 34px height), under the magnifier when the sidebar is
  folded, at the phone bar's end. The account block at the sidebar's foot
  keeps its whole width. Nothing renders without the slot. In the phone bar
  the bell is a 36px button with a 22px glyph, like the search, and as the
  bar's last button its glyph ends where the page's cards do.
- The badge: the unread count, `9+` past nine, dark text on the brand
  orange (about 7:1); the button's name says it ("Notifications, 3 unread").
- `useNotificationInbox` polls `GET /notifications/unread-count` every 60 s
  while the tab is visible and at once when it comes back (`pollMs`).
- Opening the bell loads the newest page. On a desktop a popover under it:
  the "Notifications" title, no × (Escape or a press outside closes it and
  gives the bell its focus back, as the account menu). On a phone the kit's
  bottom sheet, its title and × (a swipe down and the backdrop close it too).
- The panel's actions are on the title's row in every state (empty, Unread,
  All, caught up), right-aligned, so they never move: a quiet ✓ "Mark all as
  read" (its tooltip and accessible name; gone while nothing is unread) and,
  with a `@settings` listener, a quiet ⚙ that closes the panel and emits
  `settings`. On a desktop the ⚙ is the last; on a phone they sit in the
  sheet's header before its × (✓, ⚙, ×), through `Modal`'s
  `#header-actions`. The ⚙ keeps its place whether the ✓ shows or not.
- Under the title, the tabs **Unread (count)** (the default, every time the
  panel opens, on a phone too) and **All** on a row of their own, nothing
  else on it; no tabs over "No notifications". A hairline under that row,
  the open tab's
  underline on it. Unread's count is the server's, the badge's number: an
  older page can hold unread rows the loaded ones do not, and Unread then
  offers "Show older" rather than "All caught up". A notification that
  arrives while the panel is open raises the count past the loaded unread:
  the newest page is fetched and its new rows go on top
  (`inbox.refreshNewest()`), the older pages and a row held by its dot
  staying; a rise during a load, or during that fetch, is answered once it
  ends. If that fetch fails, `inbox.error` is `newest` and the list says so
  above its rows (`newerFailed`, with Try again), also while an older page
  fails or loads; Unread is never "All caught up" under a count its rows do
  not hold. While that fetch, or any load (a reopening over the last
  opening's rows), is on its way an empty view shows the rows' shape; a count above the loaded unread with nothing left to fetch (a row
  marked unread on another device) says `unreadNotShown` with `reload`,
  which fetches the first page again. The ✓ needs rows loaded. A sheet that titles the
  panel itself passes `title: ''`, names the tabs with `tabsLabel` and sends
  the ✓ and ⚙ into its header with `actionsTo` (a selector of an element in
  `Modal`'s `#header-actions`).
- Rows under Today / Earlier (a light label on the rows' inset): the event's
  glyph on a tile (`eventIcons`, by event `maintenance.due` or family
  `maintenance`; the bell otherwise), the title on two lines at most (whole
  in the tooltip when cut), its age short (`notificationAge(…, 'narrow')`:
  "12m ago", "yesterday"; the long form in `title`), one body line with
  another workspace's name after it (" · Office"). A notification the
  application took back (`withdrawn_at`, backend-kit 2.13.0
  `Notifier.withdraw`: an alarm that cleared) ends that line with
  `labels.withdrawn` (" · Resolved"; cookinator passes "Cleared"), never cut
  (a long body is), read out too, and its tile fades; it is read already, so the bell does not count it.
- Pressing a row marks it read, closes the panel and goes to its link;
  without `navigate` (a full navigation, `fullNavigation`, default
  `location.assign`) the page leaves only once the read is answered, so it is
  not aborted. The dot at a row's end flips read/unread (always shown on
  touch, on hover on a desktop); a row so marked read stays in Unread until
  the tab is opened again, so it can be undone. "Mark all as read" sends the
  newest row shown (`up_to`), so one arriving meanwhile stays unread, and
  empties Unread to "All caught up / Nothing unread." (no button: the All tab
  is right above). With no notifications at all: "No notifications" and
  `labels.emptyHint`. A change the server refuses is put back.
- A failed load is `inbox.error` (`load` or `more`), shown with the list's
  `loadFailed` / `moreFailed` / `newerFailed` labels; Try again fetches what failed (`more`:
  the older page, keeping the rows shown). Escape closes the panel also after
  a control that took focus with it went away (Try again, Show older).
- `notificationAge(iso, now?, locale?, style = 'long' | 'narrow')`.

## Settings → Notifications

```vue
<NotificationPreferences :api="transport" @saved="..." />
```

A table: one row per event type the server declares, one column per channel
it delivers (`available`; Push only with VAPID keys), and quiet hours on the
zone the server holds them by (push waits; the in-app list is never held). Each change saves
at once with only that change; `saved` fires with the server's answer. A
refused save draws the boxes again from the saved state and says so.

The table's first row heads the columns **App · Push · ntfy** (labels
`channelInbox`, `channelPush`, `channelNtfy`; a channel the kit does not know
by the server's own name), each with an ⓘ (`InfoTip`, named `about`, "About
Push") that says where it goes: App the bell in this app, Push the browsers
and phones under Devices (`PushDeviceList`), ntfy the user's own topic
(`channelInboxHint`, `channelPushHint`, `channelNtfyHint`). Under each head an
**All** box for the column, named `allVia` ("All events via Push"): on when
every event has the channel, off when none does, mixed (a dash, read as
"mixed") when some do. All on a mixed or empty column turns every event on,
on a full one off, in **one** save (`{events: {<every key>: {push: true}}}`).
ntfy's All waits for a topic URL as its boxes do.

The rows' boxes are bare: the column says which channel. Each is named
`eventVia` for a screen reader, "Maintenance due via Push". The columns keep
one width (52px, 46px under 480px), so the boxes stand under their heads and
on a 360px phone the three fit beside the names with nothing scrolling
sideways. A box is hit anywhere in its cell (the column's width, 24px tall,
44px on a touch screen), an ⓘ a few pixels outside its glyph on a touch
screen. A row is lit as a list row is, with the kit's row hover fill
(`--ik-row-hover`) across its whole width, its boxes' cells included, under
the pointer and while the keyboard is on one of its boxes; so is the head
row. A touch screen lights no row under a finger, only the keyboard's.

Inside quiet hours a muted line under **What you are told about** names the
held channels some event has ticked: **Push and ntfy: Paused until 07:00 ·
quiet hours** (label `pausedUntil` with `{channels}` and `{time}`; the end on
the quiet hours' zone in the locale's short time, `locale` prop, default the
browser's). The in-app list is never held, so never named. The end comes
from backend-kit ≥ 2.6 (`quiet_hours.active_until`, the rule its delivery
worker holds push and ntfy by), never from the page's own sums; with an older
backend the line does not show. At that end, and at the next window's start
(`next_start`), the open page reads the preferences again, so the line comes
and goes on time.

### The time of the day's notices

Where the application sends daily notices (backend-kit ≥ 2.27 answers
`daily: {send_at, time_zone}`; `null` or absent: no row), a **Daily notices**
group (label `daily`) holds a **Time of the day's notices** row (`dailyTime`):
a Select from 00:00 to 23:30 in half hours. A time saved off that grid (an
older page's 07:15) stays listed, in its place, and chosen. Picking a time
saves `{daily: {send_at: "06:30"}}` at once; a refused save puts the old time
back and says so.

The row's words are the application's, `labels.dailyDescription` (empty by
default), what comes at that time:

```vue
<NotificationPreferences
  :api="transport"
  :labels="{ daily: 'Maintenance', dailyDescription: 'Due and overdue entries, and the digest, come at this time.' }"
/>
```

Under them, on a line of its own: **Times in America/New York · change in
Preferences** (`zoneLine` with `{zone}`, `zoneChange`). The zone is the one
the server says it uses, the account's Preferences zone (`_` read as a
space). The link is `settingsLink('preferences', 'time-zone')` under
`settingsBasePath` (default `/settings`), followed by the router when there
is one; `zoneLink` names another target, and `zoneLink: null` leaves the link
out (an application without Preferences). Quiet hours carry the same line,
with the zone they are held by (`quiet_hours.time_zone`). Turning them on
still sends the browser's zone, which an older server keeps; backend-kit
≥ 2.27 holds them on the Preferences zone and answers that one, so the line
always says the zone that counts. Its "change in Preferences" link shows only
from a server that answers `daily` at all (backend-kit ≥ 2.27, `null` without
daily notices): before it the window stays on the zone saved with it, which
Preferences does not change. An application on 2.27 without
`preferences_model` passes `zoneLink: null`.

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
