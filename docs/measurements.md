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

## Composite captures

A definition may be a member of more than one group. Keep the event owned by
the group that represents the physical capture and include all simultaneously
measured values in that one event. For example, a blood-pressure event can own
required systolic/diastolic values plus an optional pulse value, while the same
pulse definition remains the required member of a resting-heart-rate group.

`MeasurementExplorer` keeps native events in their original group and also
projects a foreign event into another group when the event contains **all** of
that destination group's required definitions. Consequently a BP + pulse
capture appears in resting-heart-rate history, while a pulse-only capture does
not appear as a blood-pressure event. Projected history rows show their origin
group, and deleting one still deletes the complete original event. Composite
group cards summarize one latest complete event snapshot; an absent optional
value is omitted instead of being borrowed from an older event.

Set `group.metadata.entry_visible_optional_keys` to an array of definition keys
that belong in the group's normal entry flow, for example `["resting_hr"]`.
The modal displays only those optional inputs immediately, while other optional
members stay behind “Add more parameters”. Validation still requires only
members marked `required`. Without the metadata key, existing disclosure
behavior is unchanged.

Members with `chart_axis: "right"` receive an independent right-side Y domain,
ticks, unit label, and target projection. Left and right series share only the
time axis. This keeps mixed-unit composite charts readable (for example,
SYS/DIA in `mmHg` on the left and pulse in `bpm` on the right).
