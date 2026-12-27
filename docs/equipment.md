# Equipment

The v2 `Equipment*` components are an application's Equipment page: the
devices it reaches through installed providers, each with its live state, an
add/configure wizard that renders the provider's settings form, connection
tests, diagnostics and delete. They are the browser half of
inator-backend-kit's `inator_backend_kit.equipment` (its `docs/equipment.md`
is the server contract) and reproduce fitnessinator3000's equipment page, so
every application shows the same page.

```ts
import { createEquipmentClient } from '@inator3000/ui-kit/api'
import { EquipmentPage } from '@inator3000/ui-kit/v2'

const equipment = createEquipmentClient(api)          // api: the app's ApiClient
// createEquipmentClient(api, { basePath: '/devices' }) if mounted elsewhere
```

```vue
<EquipmentPage :client="equipment" app-name="Cookinator" note="Offline equipment never blocks cooking." />
```

The application keeps its page shell and heading. The backend kit's API is
provisional until fitnessinator3000 runs on it, and these components with it.

## The client

`createEquipmentClient(api, { basePath = '/equipment' })` answers an
`EquipmentClient` over the application's `ApiClient` (same session,
workspace and refresh as every other call):

| Method | Route |
| --- | --- |
| `providers()` | `GET /equipment/providers` |
| `list()` | `GET /equipment` |
| `create(input)` | `POST /equipment` |
| `update(id, input)` | `PUT /equipment/{id}` |
| `remove(id)` | `DELETE /equipment/{id}` |
| `test(id)` | `POST /equipment/{id}/test` |
| `testDraft(input)` | `POST /equipment/test` |
| `diagnostics(id, { after, limit })` | `GET /equipment/{id}/diagnostics` |
| `streamDiagnostics(id, after, handlers)` | SSE `GET /equipment/{id}/diagnostics/events` |
| `streamStatus(handlers)` | SSE `GET /equipment/status/events` |

Ids are escaped in the path. The streams reconnect after a drop, and on the
server's `revoked` event (sent when the access token the stream opened with
has expired) reopen at once with a fresh one; they end only when the server
refuses them, or keeps revoking them before any frame (`onError` says why: a
401 or a revoke asks the user to sign in again). An
application with another transport implements `EquipmentClient` itself; the
two stream methods are optional, and without them the page polls.

## Components

| Component | Props | Events · slots |
| --- | --- | --- |
| `EquipmentPage` | `client`, `appName`, `addLabel` ("Add equipment"), `showAdd`, `emptyTitle`, `emptyText`, `note`, `meta(item)`, `hasDiagnostics(item)`, `choiceBlocked(manifest)`, `choiceAction(manifest)`, `draftProblems(manifest, draft)`, `canChangeSecrets`, `readonly` | slots `icon`, `chips`, `extra` (to the cards), `wizard-before-fields`, `wizard-extra` (into the form); exposes `openWizard()` and `controller` |
| `EquipmentCards` | `equipment`, `testing`, `meta(item)`, `hasDiagnostics(item)`, `readonly` | `diagnostics`, `test`, `configure`, `remove` · slots `icon`, `chips`, `extra` |
| `EquipmentEmptyState` | `eyebrow`, `title`, `text`, `kinds`, `addLabel`, `disabled`, `readonly` | `add` · slot `icon`. Lays itself out by its own width (an inline-size container: the glyph goes above the words under 560px), so it takes its parent's width: give it a block or a stretched parent, as `EquipmentPage` and `PageShell` do, not one that sizes it to its content. |
| `EquipmentWizard` | `show`, `providers`, `equipment` (null adds), `create`, `update`, `testDraft`, `appName`, `choiceBlocked`, `choiceAction`, `draftProblems`, `canChangeSecrets` | `update:show`, `saved` · slots `icon`, `before-fields`, `extra` |
| `EquipmentConfigForm` | `fields`, `storedSecrets`, `errors`, `disabled`, `secrets`, `v-model:values`, `v-model:clear-secrets` | |
| `EquipmentDiagnosticsModal` | `show`, `equipment`, `client`, `note`, `readonly` | `update:show`, `tested` |
| `EquipmentStatus` | `state` | |

Composables: `useEquipment(client, { live, pollSeconds })` (providers,
equipment, live state, create/update/remove/test) and
`useEquipmentDiagnostics(client, equipmentId, { maxEvents, pollSeconds })`
(snapshot, then the stream's new events on top; "Clear view"). Helpers:
`equipmentDraft`, `equipmentConfigPayload`, `equipmentClearedSecrets`,
`equipmentDraftProblems`, `equipmentErrorFields`, `equipmentTone`,
`capabilityLabel`, `equipmentGlyph`. The wire types are exported as well.

### A person who may only look

`readonly` on `EquipmentPage` is for a workspace's viewer, whose changes the
server refuses: the cards keep their state and diagnostics, and nothing offers
to add, test, configure or delete. An empty page says "No equipment yet".

### An application's own settings

A provider with `extra_config` (backend kit) takes settings outside its
`fields`, which the application renders itself in the wizard's
`before-fields` slot (before the provider's settings) or `extra` (after
them). Both get `{manifest, draft, errors, problems, disabled}`: the slot
writes `draft.values[key]`, which is sent with the rest; `errors` holds the
server's refusals by key, `problems` what `draftProblems(manifest, draft)`
found. While `draftProblems` finds anything, Save and Test connection stay
disabled. `choiceBlocked(manifest)` answers why a provider cannot be chosen
yet ("Add gateway first"; null when it can), `choiceAction(manifest)` its
action word ("Configure" by default). `canChangeSecrets: false` (the
person the server's `may_change_secrets` refuses) leaves secret fields out
of the form; a provider with a required secret is then blocked for them
(«Needs a secret you cannot set»), and a problem on a hidden secret is said
above the buttons. A blocked provider is never opened directly, even when
it is the only one. `hasDiagnostics(item)` false drops a card's diagnostics action.

## Behaviour

- The settings form is the provider's manifest: `string`/`text` inputs,
  numbers with their bounds, a `select`, a switch for `boolean`; a secret is a
  password field (`autocomplete="new-password"`).
- A choice and a switch start at their default; a typed setting shows its
  default as the placeholder and is left out when empty, so the server
  applies it.
- A stored secret is never put back into the form: its field is empty, says
  "Stored — leave empty to keep it", and an empty one is left out of the
  request (the server keeps it). An optional stored secret is removed only
  with its own switch (`clear_secrets`); a required one has none. A typed
  secret is wiped from the form when the dialog closes.
- Required settings (a stored secret counts) and number bounds are checked
  before sending; the server's per-field refusals
  (`equipment.config_invalid`, `detail.fields`) land on their fields and the
  wizard stays open. Leaving a changed form asks first.
- Test connection in the wizard tests the unsaved settings, using the stored
  secret when its field is empty (`equipment_id`). A card's test answers in a
  toast and shows the state the test saw.
- The cards follow the status stream; a frame naming equipment the page does
  not have, or leaving out some it has, re-reads the list (added or deleted in
  another tab). A stale good state is shown as a warning.
- Diagnostics: state, freshness, parsed metrics and facts, then the event
  feed newest first, each event with its parsed data and raw payload. The
  stream resumes after the snapshot's newest event and stops when the dialog
  closes.
