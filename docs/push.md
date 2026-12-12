# Web Push notifications

The browser half of the kits' Web Push. The backend half is
`inator_backend_kit.push` (inator-backend-kit, README "Web Push
notifications"): VAPID keys, the subscribe routes and `PushSender`, which
shows, replaces and withdraws notifications by tag.

## Wiring an application

1. **The service worker.** Add the plugin; the build writes `/sw.js` and the
   dev server serves it:

   ```ts
   // vite.config.ts
   import { inatorPushServiceWorker } from '@inator3000/ui-kit/vite'
   plugins: [vue(), inatorPushServiceWorker({ icon: '/icon-192.png', badge: '/badge-72.png' })]
   ```

   Options: `fileName` (default `sw.js`, at the site root so its scope is the
   whole app), `icon` and `badge` for a message that names none,
   `defaultUrl` (default `/`) for a click on a notification without a `url`.
   The worker has no `fetch` handler: it never stands between the app and the
   network. An application that writes its own worker puts
   `inatorPushServiceWorkerSource(options)` into it.

2. **Registration at start-up**, so a click on a notification reaches the
   router whatever page is open:

   ```ts
   // main.ts
   import { registerPushServiceWorker } from '@inator3000/ui-kit/v2'
   void registerPushServiceWorker({ navigate: path => router.push(path) })
   ```

3. **The settings row.** `usePushNotifications` takes the app's API client
   (`context.transport`, anything with `get` and `post`) and the path the
   backend kit's router is mounted at, relative to that client:

   ```vue
   <script setup lang="ts">
   import { PushNotificationsRow, usePushNotifications } from '@inator3000/ui-kit/v2'
   import { api } from '@/api'
   const push = usePushNotifications({ api: api.transport, basePath: '/push', devices: true })
   </script>

   <template>
     <SettingsGroup title="This device">
       <PushNotificationsRow :push="push" />
     </SettingsGroup>
     <PushDeviceList :push="push" />
   </template>
   ```

   The device list needs backend-kit 2.9.0 (its device routes), `devices:
   true` and an API client with `patch` and `delete` (`context.transport`
   has them). Without `devices` the subscribe body is the one a backend
   before 2.9.0 accepts (it answers 422 to unknown fields): leave it out
   until the backend is on 2.9.0.

## `usePushNotifications(options)`

| | |
|---|---|
| `support` | `supported`, `needs-home-screen` (iOS / iPadOS in a Safari tab) or `unsupported` |
| `permission` | `default`, `granted`, `denied`, `unsupported` |
| `subscribed` | this browser holds a subscription the backend was given |
| `busy`, `error` | a call in flight; the last failure's text, `null` after a success |
| `enable()` | asks for the permission, subscribes with the server's key, posts it to `{basePath}/subscribe`. Call it from a click: Safari asks only inside one |
| `disable()` | posts `{basePath}/unsubscribe` first, then drops the browser subscription; if the backend cannot be told, the device stays subscribed and `error` says why |
| `sync()` | runs on creation (`immediate: false` to skip): with the permission granted, it re-sends this browser's subscription (a subscription the backend pruned comes back) and replaces one made with an older server key. With `devices: true` it sends `resume: true`, and a device the user removed in the device list is refused once (409 `push_subscription_removed`): the browser's subscription is dropped and the switch is off |
| `devices` | `true` when made with `devices: true` (backend-kit 2.9.0+); `PushDeviceList` needs it |
| `sendTest()` | `{basePath}/test` with this browser's endpoint, when the backend router has a sender: the test reaches this device only. `{ delivered, failed }` |
| `deviceHash` | SHA-256 (hex) of this browser's endpoint while it is subscribed; the device list marks "This device" by it |
| `listDevices()`, `renameDevice(id, name)`, `removeDevice(device)`, `sendTestTo(id)` | the device routes (`{basePath}/devices`); each throws what the request threw. `removeDevice` of this browser's own device is `disable()` |

With `devices: true` each subscribe sends the device's name as its browser and system make it
(`pushDeviceName()`: "Chrome · Android", "Safari · iOS", "Firefox ·
Windows"; an iPad asking for the desktop site is iPadOS). The backend keeps
it while the device has no name, so a rename stays.

## `PushNotificationsRow`

A `SettingsRow` with a switch, named "Notifications on this device": in a
`SettingsGroup` it is one of the rows, on their inset. Its note says what the
switch does, or why it cannot move: no Web Push in this browser, an iPhone
tab that must be added to the Home Screen first, a permission the browser
blocked. A failed call shows its error there. Every text can be replaced
through `labels` (`label`, `on`, `off`, `unsupported`, `needsHomeScreen`,
`denied`).

The row has no test button: `PushDeviceList` beside it offers Send test in
every row, this device's included, so a page shows one way to send a test.
`test` (a "Send a test" button under the note while the device is on, with
the labels `test`, `testSent` and `testNotDelivered`) is deprecated since
2.33.0: it still works and is removed in 3.0. A page that shows the row
without the device list can call `push.sendTest()` from its own button.

## `PushDeviceList`

The user's devices that get notifications, as a `SettingsGroup` titled
"Devices" with the count: a row per subscription, newest first and this
browser's own first, marked "This device". A row names the device (what the
browser called itself until the user renames it with the pencil; "Unknown
browser" for one from before names) and says "Added 3 days ago · last sent
today" (calendar days on the page's clock; the exact moments in the
tooltip). Its buttons are quiet and small: Send test (to that device alone;
`:test="false"` hides it) and Remove in the danger tone. Remove asks first
for another device, then the backend stops sending to it whether or not it
is online, and its page does not subscribe it again on its next visit; on
this device it turns notifications off as the switch does. A device the
push service reports gone is pruned by the backend and is not listed. The
list reloads when the switch turns this device on or off. A list narrower
than 520px (a phone, a settings dialog's narrow pane) puts the buttons under
the name. Every text can be replaced
through `labels`; `{name}` and `{when}` are filled in, `locale` sets the
language of "3 days ago". Given a `push` made without `devices: true` it
loads nothing and says the list is not available (`unavailable`), with a
console warning: there a removed device's page would subscribe it again on
its next visit.

## What each platform does

| platform | show / replace by tag | withdraw (close by tag) |
|---|---|---|
| Android: Chrome, Edge, Firefox, Samsung Internet | yes | yes |
| desktop Chrome, Edge, Firefox | yes | yes |
| Safari on macOS 13+ | yes | not sent by the backend |
| iOS / iPadOS 16.4+ | only for the app added to the Home Screen and opened from there; the permission is asked from a tap | not sent by the backend |
| iOS in a Safari tab, older iOS | no Web Push | — |

- Safari (macOS and iOS) revokes a site's permission when a push shows
  nothing, so the backend does not send a withdraw to Apple's push service.
  There, replace the notification with the same tag ("Coffee was taken").
- Chrome accepts an occasional push that leaves no notification on screen;
  when a site does it often, it shows its own "This site has been updated in
  the background". A withdraw is for the notification that became wrong, not
  for routine traffic.
- A notification with the same tag replaces the one on screen everywhere.
  `send` alerts again (`renotify`); `replace` updates it quietly.
- When the browser renews a subscription on its own, the backend learns of the
  new one the next time the app opens (`sync`).
