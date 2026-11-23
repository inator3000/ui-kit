# @inator/ui-kit

Shared Vue UI primitives for the Inator3000 application family.

## Install

Route only the `@inator` scope to Gitea in the consuming project's `.npmrc`:

```ini
@inator:registry=https://gitea.misaka.ai/api/packages/inator3000/npm/
//gitea.misaka.ai/api/packages/inator3000/npm/:_authToken=${REGISTRY_PASSWORD}
```

```bash
npm install --save-exact @inator/ui-kit@1.2.0
```

After the release is published, applications should pin the exact immutable version and commit their lockfile,
so local, CI, and production builds use the same reviewed package.

`vue` and `vue-router` (4.6 or later, 5 included) are required peers. `naive-ui` and `@vicons/ionicons5`
are optional peers: the root entry (`@inator/ui-kit`) needs both installed,
while an application that imports only `@inator/ui-kit/v2`, `/api`,
`/runtime` and the stylesheets may leave them out (see
[docs/v2.md](docs/v2.md), "Leaving naive-ui").

Version 1.0.0 establishes the stable compatibility baseline without changing
the runtime API or dependencies from 0.14.0. See
[docs/releases.md](docs/releases.md) for the compatibility policy and release gates.

## Use

```ts
import { AppScaffold, PageHeader, PageShell } from '@inator/ui-kit'
import '@inator/ui-kit/style.css'
```

See [docs/branding.md](docs/branding.md) for layout and branding conventions,
[docs/api-client.md](docs/api-client.md) for the shared transport/session
client, [docs/dashboard.md](docs/dashboard.md) for the canonical dashboard
heading, [docs/settings.md](docs/settings.md) for Settings page primitives,
[docs/settings-dialog.md](docs/settings-dialog.md) for settings as a routed dialog, and
[docs/data-controllers.md](docs/data-controllers.md) for cursor and credential
lifecycle composables. See [docs/app-runtime.md](docs/app-runtime.md) for
navigation, request, pagination, SSE, and router lifecycle helpers (the
lifecycle also returns back/forward to the page's scroll offset). See
[docs/push.md](docs/push.md) for Web Push notifications (service worker,
`usePushNotifications`, `PushNotificationsRow`) and what each platform allows. See
[docs/equipment.md](docs/equipment.md) for the Equipment page
(`EquipmentPage`, `createEquipmentClient`) over the backend kit's equipment
routes. See [docs/avatars.md](docs/avatars.md) for account avatars (`AvatarField`,
`AccountAvatar`, `provideAccountAvatars`) over the backend kit's `avatars` module.

Use [docs/migration.md](docs/migration.md) as the canonical checklist when
moving another Inator frontend onto the shared shell, page surfaces, modals,
theme, auth pages, API client, or Settings primitives. Update that guide when a
new cross-application pattern is added to ui-kit.
