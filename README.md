# @inator3000/ui-kit

Shared Vue UI primitives for the Inator3000 application family.

## Install

The kit is published on npm as
[`@inator3000/ui-kit`](https://www.npmjs.com/package/@inator3000/ui-kit), from
the source at [github.com/inator3000/ui-kit](https://github.com/inator3000/ui-kit).
No registry configuration or token is needed:

```bash
npm install --save-exact @inator3000/ui-kit
```

Pin the exact version and commit the lockfile, so local, CI and production
builds use the same reviewed package. Every release on npm is built and
published by the repository's GitHub Actions workflow with
[npm provenance](https://docs.npmjs.com/generating-provenance-statements):
`npm audit signatures` checks it after an install.

Versions up to 3.2.1 were published as `@inator/ui-kit` on the maintainers'
own registry only. Moving from that name: CHANGELOG 3.3.0.

`vue` and `vue-router` (4.6 or later, 5 included) are required peers. Since
3.0.0 the kit has no `naive-ui` or `@vicons/ionicons5` peer: the root entry
(`@inator3000/ui-kit`) and `style.css` are gone, and an application imports
the subpaths below. Moving from 2.x: CHANGELOG 3.0.0, "Migrating to 3.0".

See [docs/releases.md](docs/releases.md) for the compatibility policy and release gates.

## Use

```ts
import { AppScaffold, Card, CardContent, PageHeader } from '@inator3000/ui-kit/v2'
import { createApiClient } from '@inator3000/ui-kit/api'
import { installInatorRouterLifecycle } from '@inator3000/ui-kit/runtime'
import '@inator3000/ui-kit/style/core.css' // tokens, fonts, base rules, then v2.css
```

The entries: `/v2` (components and composables; its sheet `/v2.css`),
`/v2/measurements` (+ `/v2/measurements.css`), `/api`, `/runtime`, `/vite`,
`/code-editor`, `/data-format`, `/codes` (+ `/codes.css`),
`/style/core.css` and, for component tests, `/testing/web-locks`. [docs/v2.md](docs/v2.md) is the component guide; its
Status table maps every former root name to its v2 one.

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

[docs/migration.md](docs/migration.md) and [docs/branding.md](docs/branding.md)
were written for the root entry (removed in 3.0.0); their tokens, fonts and
glass rules still hold, their components are in docs/v2.md.

## Licence

MIT, see [LICENSE](LICENSE). The bundled fonts and icons keep their own licences:
see [THIRD_PARTY_NOTICES.md](THIRD_PARTY_NOTICES.md).

## Source

[github.com/inator3000/ui-kit](https://github.com/inator3000/ui-kit). Releases
and their notes: [CHANGELOG.md](CHANGELOG.md).
