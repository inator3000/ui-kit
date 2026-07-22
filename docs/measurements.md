# Measurement contracts

All relational identifiers exposed by the shared measurement components use
`EntityId`, the package's UUID-string contract. Numeric measurement values,
decimal precision, targets, and sort order remain numbers.

```ts
import {
  MeasurementEventModal,
  MeasurementExplorer,
  type EntityId,
  type MeasurementEventDraft,
  type MeasurementRepository,
} from '@inator/ui-kit'

const selectedGroupId: EntityId | null = route.query.group_id?.toString() ?? null
const selectedEventId: EntityId | null = route.query.event_id?.toString() ?? null
```

`MeasurementDefinition.id`, `MeasurementGroup.id`, `MeasurementEvent.id`,
`MeasurementValue.id`, and every corresponding `*_id` are `EntityId`. Consumers
must preserve IDs as opaque strings: do not pass them through `Number`,
`parseInt`, arithmetic, or number-keyed collections.

`MeasurementExplorer` accepts UUID strings for `initialGroupId`,
`initialEventId`, and `deletingId`. It emits `update:activeGroupId` whenever its
visible active group changes, allowing host actions to open entry flows in the
same group context. `MeasurementEventModal` emits UUID strings in
`MeasurementEventDraft.group_id` and each value's `definition_id`.
