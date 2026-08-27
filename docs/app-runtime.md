# Application runtime helpers

`@inator/ui-kit/runtime` contains app-neutral browser lifecycle helpers shared
by Inator frontends. Domain routes, stores, API adapters, titles, and menu
configuration remain application-owned.

```ts
import {
  collectCursorItems,
  createLatestRequestGate,
  installInatorRouterLifecycle,
  safeNextPath,
} from '@inator/ui-kit/runtime'
```

The runtime entry point currently owns:

- same-origin login redirect normalization;
- latest-request, abortable-request, and durable-mutation gates;
- bounded cursor collection with cycle detection;
- streaming SSE decoding across arbitrary chunk boundaries;
- the common auth guard and document-title router lifecycle.

`NotFoundPage` is exported by the main package because it is a visual
primitive. Register it as each application's catch-all route and keep the route
definition local.

Prefer the dedicated `runtime` subpath in application infrastructure and
controllers. The main package re-exports these helpers for compatibility.
