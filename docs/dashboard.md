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
timeline horizon) makes the range with `useRangePicker` and gives it to the
header; it does not place a picker itself. One line per application:

```ts
import { useRangePicker } from '@inator3000/ui-kit/v2'

const period = useRangePicker('steaminator.dashboard.period', ['today', '7d', '30d'], '30d')
// the first request already uses the stored period
const load = () => api.stats({ period: period.value.value })
watch(period.value, load)
```

```vue
<DashboardHeader :username="auth.user?.username" :range="period" range-label="Reporting period" />
```

The state lives in the composable, not in the header, because the page's
first request needs the range before anything is rendered: `value` is the
stored range at once (`fallback` when nothing valid is stored), and
`select(value)` changes and stores it. `useRangePicker(null, …)` keeps the
range for this page only. See [RangePicker](#rangepicker) for the tokens and
for ranges outside a dashboard header.

- Wide screens: a small segmented `RangePicker` with the options' `label`s,
  first in the actions area (8px before any `#actions` content, on the same
  row). It is as wide as its labels; set `--inator-dashboard-range-min-width`
  on the header (for example `style="--inator-dashboard-range-min-width: 220px"`)
  to keep it wider.
- Phones: a grey chip with the current `label` and a chevron at the right edge
  of the greeting's first line, before any `#mobile-actions` content. A tap
  opens the kit's action sheet titled `range-label`, one row per option
  (`menuLabel ?? label`), the current one in the brand color with a check
  mark. At 390px "Good evening," keeps the first line beside the chip and the
  username takes the second; at 430px "Good evening, jordan" is one line.
- `range-label` names both controls (the chip reads "Reporting period: 30d")
  and defaults to `Range`. Choosing the current range selects nothing, on
  either width.
- With fewer than two options nothing is rendered, and a header without
  `range` is unchanged.

Do not mirror a picker into both `#actions` and `#mobile-actions`, and do not
render it in `#meta` on phones: the first squeezes the greeting into a column
beside the picker (a 21-character login took five lines at 390px), the second
puts a full-width row under the date, 14px off the cards' edge.

## RangePicker

`RangePicker` shows a `RangePickerState` anywhere a page offers ranges (a
card's header, a chart): segments above the kit's mobile breakpoint, the grey
chip with its sheet at or below it (`mode="auto"`, the default), or one form
at every width with `mode="segmented"` / `mode="chip"`. `aria-label` names it
and titles the sheet; `size` sizes the segments. It keeps no state: a pick
calls `range.select`.

```vue
<script setup lang="ts">
const xpRange = useRangePicker('steaminator.farm.xp-range', ['24h', '7d', '30d'], '7d')
</script>

<PageCard>
  <SectionHeader title="XP">
    <template #actions>
      <RangePicker :range="xpRange" aria-label="XP range" size="small" />
    </template>
  </SectionHeader>
</PageCard>
```

`useRangePicker(storageKey, ranges, fallback)` takes each range as a token or
as an option object:

| Range | Chip and segments | Sheet row |
| --- | --- | --- |
| `'today'` | Today | Today |
| `'1h'`, `'6h'` | 1h, 6h | Last hour, Last 6 hours |
| `'1d'`, `'30d'` | 1d, 30d | Last day, Last 30 days |
| `'1w'`, `'2w'` | 1w, 2w | Last week, Last 2 weeks |
| any other string, a number | itself | itself |
| `{ value, label, menuLabel?, disabled? }` | `label` | `menuLabel ?? label` |

Objects say what tokens cannot (todoinator3000's horizon:
`{ value: 30, label: '30d', menuLabel: 'Next 30 days' }`); the values, tokens
or objects, type the range. A stored value counts only when it is one of the
options (an option removed since is ignored). `select` changes nothing for the
current range, a disabled one or a value that is not an option, and
`RangePicker` calls it only for a different range, so an application that
builds its own state (a store's action that refetches) hears only real
changes.

A store may keep the state in its reactive state (a Pinia setup store's
member, an options store's `state()` field). The store unwraps the refs
inside it, so there `value` is the range itself (`store.period.value`, not
`.value.value`); `RangePicker` and `DashboardHeader` take the state either way,
and their prop type, `RangePickerSource<T>`, says so.

The building blocks stay public: `SelectChip` (the chip with its menu, over
`v-model`) and `readStoredChoice` / `writeStoredChoice` / `useStoredChoice`
([app-runtime.md](app-runtime.md#a-remembered-choice)).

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
