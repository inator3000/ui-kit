# Dashboard header

Use `DashboardHeader` as the first child of `PageShell` on authenticated root
dashboards. It standardizes the local-time greeting and the only canonical
dashboard subtitle: the browser-local calendar date plus ISO week number.

```vue
<DashboardHeader :username="auth.user?.username ?? ''">
  <template #actions>
    <ResponsivePageAction label="New transaction" @click="createTransaction" />
  </template>
</DashboardHeader>
```

The rendered contract is:

- `Good morning, username`, `Good afternoon, username`, `Good evening, username`,
  or `Late night, username`, based on browser-local time;
- `Sat, July 25, 2026 · week 30`, based on the same local date;
- the username on one line: a login too long for the line ends in `…`
  (`misaka.mikoto-rail…` at 390px) and the full name is its `title`;
- the dashboard's range, when it has one (below);
- desktop actions in `#actions`, optional contextual metadata in `#meta`, and
  exceptional mobile-only controls in `#mobile-actions`.

## Dashboard range

A dashboard that shows its numbers for a chosen range (a reporting period, a
timeline horizon) gives the header the range instead of placing a picker
itself, and keeps the range with `useStoredChoice` so it is the same on the
next visit:

```ts
import { useStoredChoice } from '@inator/ui-kit'

const periods = ['today', '7d', '30d'] as const
const period = useStoredChoice('steaminator.dashboard.period', periods, '30d')
watch(period, load) // the first load already uses the stored period
```

```vue
<DashboardHeader
  :username="auth.user?.username"
  v-model:range="period"
  :range-options="[
    { value: 'today', label: 'Today' },
    { value: '7d', label: '7d', menuLabel: 'Last 7 days' },
    { value: '30d', label: '30d', menuLabel: 'Last 30 days' },
  ]"
  range-label="Reporting period"
/>
```

- Wide screens: a small `SegmentedPicker` with the options' `label`s, first in
  the actions area (8px before any `#actions` content, on the same row). It is
  as wide as its labels; set `--inator-dashboard-range-min-width` on the header (for example
  `style="--inator-dashboard-range-min-width: 220px"`) to keep it wider.
- Phones: a grey `SelectChip` with the current `label` and a chevron at the
  right edge of the greeting's first line, before any `#mobile-actions`
  content. A tap opens the kit's action sheet titled `range-label`, one row per
  option (`menuLabel ?? label`), the current one in the brand color with a
  check mark. At 390px "Good evening," keeps the first line beside the chip
  and the username takes the second; at 430px "Good evening, misaka" is one
  line.
- `range-label` names both controls (the chip reads "Reporting period: 30d")
  and defaults to `Range`. Choosing the current option emits nothing, on
  either width.
- The options' values decide the type: `range` must be one of them. A range
  restored at run time must be checked against the options (an option may have
  been removed since it was stored): `useStoredChoice` and `readStoredChoice`
  do that and fall back to the default. A range outside the options shows a
  chip without a label and no checked segment.
- With fewer than two options nothing is rendered, and a header without
  `range-options` is unchanged.

Do not mirror a picker into both `#actions` and `#mobile-actions`, and do not
render it in `#meta` on phones: the first squeezes the greeting into a column
beside the picker (a 21-character login took five lines at 390px), the second
puts a full-width row under the date, 14px off the cards' edge. The range's
state, its storage and the first load stay with the application (the header
does not read or write storage).

Do not append a workspace name such as `Personal` or recreate greeting, date,
or ISO-week helpers in applications. Workspace scope already belongs to the
authenticated session and should only appear when it carries useful,
non-duplicated information.

## Page-header supporting copy

`PageHeader` eyebrows and subtitles are optional and should be absent by
default. Add one only when removing it would make the page meaningfully harder
to interpret or act on:

- an eyebrow may identify a real parent scope or mode that is not already clear
  from navigation and the title;
- a subtitle may carry changing or actionable context such as a relevant count,
  active range, current status, or warning.

Do not use either slot for a generic section label, title restatement, feature
description, welcome slogan, or marketing copy such as “Manage accounts”. Put
instructions beside the control they explain, and reserve warnings for the
appropriate notice or status primitive. If the title and page content remain
equally clear without the supporting line, omit it.

This convention applies to authenticated application pages. Public login and
registration cards are the intentional exception: follow the useful
headline/tagline/action guidance in [branding.md](branding.md#auth-pages--authpagetemplate).

On desktop the title block keeps the canonical `56.7px` two-line rhythm even
when no subtitle is rendered, so actions retain their normal height and
alignment. Mobile removes that reserved height; an absent subtitle consumes no
space, while a real informational subtitle expands naturally.

## Metric cards

Use `MetricGrid` and `MetricCard` only for values that are dynamic or directly
actionable: counts, rates, balances, capacity, health, recency, and comparable
KPIs. A card must help the user notice a change, compare state, or decide what
to do next.

Do not turn static feature or implementation facts into metric cards. Labels
such as “Transport / WSS / outbound only”, “Updates / signed / atomic A/B”, or
“Storage / gzip / immutable chunks” are documentation, not metrics, and should
normally be omitted from the dashboard. Put genuinely necessary technical
details in a focused status/details view instead.

A count can go straight into the card: `<MetricCard label="Accounts" :value="report.accounts.total" />`
shows `1,234` (grouped by `formatCount` for the reader's locale), a string
`value` as given and `null` as `—`. The `value` slot still wins for formatted
money, units or markup.
