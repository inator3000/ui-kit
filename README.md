# @inator/ui-kit

Shared Vue UI primitives for the Inator3000 application family.

## Install

Route only the `@inator` scope to Gitea in the consuming project's `.npmrc`:

```ini
@inator:registry=https://gitea.misaka.ai/api/packages/inator3000/npm/
//gitea.misaka.ai/api/packages/inator3000/npm/:_authToken=${REGISTRY_PASSWORD}
```

```bash
npm install @inator/ui-kit@dev
```

Applications should commit their lockfile so deployments keep using the exact
immutable snapshot that was reviewed.

## Use

```ts
import { AppLayout, PageHeader } from '@inator/ui-kit'
import '@inator/ui-kit/style.css'
```

See [docs/branding.md](docs/branding.md) for layout and branding conventions,
[docs/api-client.md](docs/api-client.md) for the shared transport/session
client, and [docs/settings.md](docs/settings.md) for Settings page primitives.
