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
   import { inatorPushServiceWorker } from '@inator/ui-kit/vite'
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
   import { registerPushServiceWorker } from '@inator/ui-kit/v2'
   void registerPushServiceWorker({ navigate: path => router.push(path) })
   ```

3. **The settings row.** `usePushNotifications` takes the app's API client
   (`context.transport`, anything with `get` and `post`) and the path the
   backend kit's router is mounted at, relative to that client:

   ```vue
   <script setup lang="ts">
   import { PushNotificationsRow, usePushNotifications } from '@inator/ui-kit/v2'
   import { api } from '@/api'
   const push = usePushNotifications({ api: api.transport, basePath: '/push' })
   </script>

   <template>
     <PushNotificationsRow :push="push" test />
   </template>
   ```

## `usePushNotifications(options)`

| | |
|---|---|
| `support` | `supported`, `needs-home-screen` (iOS / iPadOS in a Safari tab) or `unsupported` |
| `permission` | `default`, `granted`, `denied`, `unsupported` |
| `subscribed` | this browser holds a subscription the backend was given |
| `busy`, `error` | a call in flight; the last failure's text, `null` after a success |
| `enable()` | asks for the permission, subscribes with the server's key, posts it to `{basePath}/subscribe`. Call it from a click: Safari asks only inside one |
| `disable()` | posts `{basePath}/unsubscribe` first, then drops the browser subscription; if the backend cannot be told, the device stays subscribed and `error` says why |
| `sync()` | runs on creation (`immediate: false` to skip): with the permission granted, it re-sends this browser's subscription (a subscription the backend pruned comes back) and replaces one made with an older server key |
| `sendTest()` | `{basePath}/test`, when the backend router has a sender: `{ delivered, failed }` |

## `PushNotificationsRow`

A `SettingsRow` with a switch, named "Notifications on this device": in a
`SettingsGroup` it is one of the rows, on their inset. Its note says what the
switch does, or why it cannot move: no Web Push in this browser, an iPhone
tab that must be added to the Home Screen first, a permission the browser
blocked. A failed call shows its error there. `test` adds a "Send a test"
button while the device is on. Every text can be replaced through `labels`
(`label`, `on`, `off`, `unsupported`, `needsHomeScreen`, `denied`, `test`,
`testSent`, `testNotDelivered`).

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
