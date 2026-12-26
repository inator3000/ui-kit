# Measurement contracts

All relational identifiers exposed by the shared measurement components use
`EntityId`, the package's UUID-string contract. Numeric measurement values,
decimal precision, targets, and sort order remain numbers.

```ts
import type { EntityId } from '@inator3000/ui-kit/api'
import {
  MeasurementEventModal,
  MeasurementExplorer,
  type MeasurementEventDraft,
  type MeasurementRepository,
} from '@inator3000/ui-kit/v2/measurements' // and '@inator3000/ui-kit/v2/measurements.css' once

const selectedGroupId: EntityId | null = route.query.group_id?.toString() ?? null
const selectedEventId: EntityId | null = route.query.event_id?.toString() ?? null
const selectedDefinitionId: EntityId | null = route.query.definition_id?.toString() ?? null
```

The v2 components (2.69.0, 2.70.0) took over the root's props and events;
3.0.0 removed the root's (and `style/measurements.css`).

`MeasurementDefinition.id`, `MeasurementGroup.id`, `MeasurementEvent.id`,
`MeasurementValue.id`, and every corresponding `*_id` are `EntityId`. Consumers
must preserve IDs as opaque strings: do not pass them through `Number`,
`parseInt`, arithmetic, or number-keyed collections.

`MeasurementExplorer` accepts UUID strings for `initialGroupId`,
`initialEventId`, `initialDefinitionId`, and `deletingId`. It emits
`update:activeGroupId`, `update:selectedDefinitionId`, and
`update:pinnedEventId` whenever committed navigation changes. An unknown
requested event is never replaced by the latest event, and a missing or
group-incompatible requested definition is never replaced by the primary
parameter. The component renders an unavailable state and emits
`targetMissing` with `kind: 'event' | 'definition'` so the host can perform a
guaranteed lookup or show a durable not-found result. A missing definition
keeps the chart unavailable until the host clears `initialDefinitionId`; the
`Show default parameter` action requests that by emitting
`update:selectedDefinitionId` with `null`. `MeasurementEventModal` emits UUID
strings in `MeasurementEventDraft.group_id` and each value's `definition_id`.
Its value fields read a decimal comma as well as a point (`80,5` is 80.5) and
refuse text that is not one number with a field error, with Log disabled.
Left with something typed or the date or time changed, it asks "Discard
changes?" as a `Modal` with `dirty` does.

## Date ranges, links, and embedded charts

The explorer defaults to `All` and supports `7d`, `30d`, `90d`, `1y`,
`Custom`, and horizontal brush zoom. `initialDateFrom` and `initialDateTo` are
inclusive `YYYY-MM-DD` calendar dates. A committed preset, picker change, or
brush emits `update:dateRange` with:

```ts
type MeasurementDateRange = {
  dateFrom: string | null
  dateTo: string | null
  preset: '7d' | '30d' | '90d' | '1y' | 'all' | 'custom'
}
```

Pass the URL/API IANA zone through `timezone`; exact timestamps are assigned to
calendar days in that zone, while imported date-only observations always keep
their source `measured_on`. This makes the same permalink reproducible in
browsers with different local zones. Chart points, history rows, and event
counts use the visible range. Group summaries can continue to show the global
latest value.

The shared component does not construct application URLs. `copyEvent` emits
the physical event plus an optional focused definition. `copyView` emits the
active group, focused definition, and inclusive date strings. The host owns
route serialization and clipboard feedback.

For a compact condition/report preview, reuse the same component with
`compact`, `showGroupNavigation=false`, `showHistory=false`, and
`allowDelete=false`. This preserves the full chart implementation, including
dual axes and date-only behavior, without duplicating it in the host.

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
