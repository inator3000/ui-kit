# Inator frontend migration guide

> **3.0.0:** this guide was written for the root entry (`@inator3000/ui-kit`),
> which 3.0.0 removed together with `style.css` and naive-ui. The tokens,
> fonts, glass and brand colours it describes still hold (they are in
> `style/core.css`); for components read [v2.md](v2.md) (its Status table
> maps every root name to its v2 one) and CHANGELOG "Migrating to 3.0".

This is the canonical playbook for moving an existing Inator frontend onto
`@inator3000/ui-kit`. It documents the patterns already shared by Moneyinator and
Healthinator and should be updated whenever another cross-application primitive
is extracted.

The goal is not to make every application visually identical. ui-kit owns the
application shell, geometry, common interaction patterns, and reusable account
flows. Each app keeps its brand colors, domain components, data contracts, and
purpose-specific internal layouts.

## 1. Pin and import the package

Use an exact immutable snapshot, not `latest`, `dev`, `^`, or `~`:

```bash
npm install --save-exact @inator3000/ui-kit@0.2.0-dev.YYYYMMDDHHMMSS
```

Commit both `package.json` and the lockfile. Import the shared stylesheet once,
normally in `App.vue` or the frontend entry point:

```ts
import '@inator3000/ui-kit/style.css'
```

Do not copy compiled ui-kit CSS into the app.

`style.css` carries the styles of every kit component. An application that
does not use `MeasurementExplorer` or `MeasurementEventModal` can import
`core.css` instead, which is the same stylesheet without them (about 23 kB
smaller, 3 kB gzip). An application that uses them imports both, `core.css`
first:

```ts
import '@inator3000/ui-kit/style/core.css'
import '@inator3000/ui-kit/style/measurements.css' // only with MeasurementExplorer
```

Together the two carry exactly the rules of `style.css`. An application that
imports `core.css` alone and renders the explorer gets an unstyled explorer,
so switch only after checking `MeasurementExplorer`/`MeasurementEventModal`
are not imported anywhere in the application. `style.css` stays the default.

## 2. Shared ownership map

| Concern | Shared API | Application responsibility |
| --- | --- | --- |
| Provider/layout shell | `AppScaffold` | auth state, routes, navigation handlers |
| Sidebar/drawer | `AppScaffold` (renders `AppLayout`) | menu options; direct `AppLayout` use is deprecated (0.10.0, removed in 0.11.0) |
| Brand/theme | `InatorLogo`, `BrandFooter`, `createInatorTheme` | brand colors and app name |
| Auth pages | `AuthPageTemplate`, `SignInForm`, `SignUpForm`, `useAuthPageController`; from `/v2`: `SignInPage` / `SignUpPage` or the same parts (`description` for the root's `tagline`, an `AuthBackdrop` with the app's own art for `backdrop`), the controller and `safeNextPath` from `/v2` too (one module) | endpoint payloads, copy, navigation, toast/error mapping, the backdrop art |
| Page geometry | `PageShell` | bottom clearance value and optional content class |
| Page heading | `PageHeader`, `DashboardHeader` | title, informative subtitle, page actions |
| Search filters | `FilterToolbar`, `FilterField`, `FilterPopover` | domain values, options and filter state |
| Standard select | `FilterField` + `NSelect` from `naive-ui` | domain values, options and menu content |
| Date range filter | `FilterDateRange` | date values and query serialization |
| Outer page surface | `PageCard` / `.inator-page-card`; from `/v2`: `Card` + `CardContent` (a card of text, key/value lists, a framed photo) | domain content and internal layout |
| Card heading | `SectionHeader` / `.inator-section-header`; from `/v2`: `CardHeader` (`title`, `hint`, `badge`, `description`, `#actions`) inside a `Card` | section title, hint, actions |
| Card or row icon action | `CardAction` | label, icon, and the handler or route |
| Metric hierarchy | `MetricGrid`, `MetricCard`, `Eyebrow` | values, formatting, finance/domain meaning |
| Empty presentation | `EmptyState` | empty copy, icon, and recovery actions |
| Semantic chip shape | `ToneChip` | domain status-to-tone/icon mapping |
| Entity identity | `EntityAvatar` | image URL, display name, and entity semantics |
| Compact credentials | `CredentialBar`, `CredentialBarItem` | values, masking, optional trailing domain controls |
| Compact trend | `Sparkline` | data series, colors, and analytical meaning |
| Grouped history | `DateGroupHeader` | grouping, date labels, totals, and actions |
| Ranked breakdown | `RankedBarRow` | ranking, formatted values, glyphs, and tones |
| Mobile primary action | `FloatingActionButton` | action semantics and modal state |
| Context action menu | `ActionMenu` | options, permissions, and handlers |
| Range picker (segments, a chip on phones, remembered) | `useRangePicker`, `RangePicker`, `DashboardHeader` `range` | the ranges, the storage key, and the requests |
| Single choice as a chip | `SelectChip` | options, labels, and the chosen value |
| Interactive list row | `InteractiveRow`; from `/v2`: `CardRows` + `Row` + `RowTile` (a list in a card, no line between rows) | domain row content, trailing values, and actions |
| Data table look | kit stylesheet (`.n-data-table` rules) | columns, cell content, and `max-height` |
| Table selection and near-end loading | `selectionColumn`, `useTableAutoLoad` | row keys, row names, selection state, pager |
| Page-scroll near-end loading (grids, feeds) | `AutoLoadMore`, `usePageAutoLoad` | items, pager, labels |
| Selection action card | `BatchActionBar persistent`, `BatchRunner` | actions, permissions, and handlers |
| Responsive detail surface | `ResponsiveDrawer` | selected entity and drawer body content |
| Responsive primary action | `ResponsivePageAction` | action semantics and modal state |
| Loading presentation | `LoadingState` | fetch lifecycle and error handling |
| Modal toggle | `ToggleField` | setting value and domain copy |
| Bounded number with − / + buttons | `NumberStepper` | value, bounds, step, prefix, and labels |
| A record's photos (grid, viewer, adding) | `PhotoGallery`, `createAuthedImages` | photo list, cover, limit, upload/delete/cover requests and their errors |
| A full-screen photo viewer | `PhotoViewer`, `PhotoBackdrop` | items, actions and what they do, the info slot's content |
| Destructive confirmation | `useConfirmAction`; from `/v2`: `ConfirmDialog` (a component with `v-model:show`, no dialog provider) | operation, copy, and post-confirm side effect |
| Async mutation | `useAsyncAction` | validation, API operation, success/error handling |
| Cursor pagination | `useCursorPager` | endpoint filters, page fetcher, optional keyed merge |
| Standard modal | `ModalCard` / `.inator-modal-card`; from `/v2`: `Modal` (a native `<dialog>`) for a dialog without naive popovers in it (a select menu, a date picker cannot open inside), `ModalCard` for the rest until the v2 controls land | form state and `busy` / `dirty` binding |
| Custom modal surface | `.inator-modal-surface` | custom header/body structure only |
| Modal actions | `ModalFooter` / `.inator-modal-footer`; from `/v2`: `ModalFooter` with `Button` | buttons and destructive actions |
| Form label/error and page control surface | `FormField`; from `/v2`: `Field` (no `surface`: a v2 control owns its look) | control, validation state, domain help |
| Form field spacing | `FormStack`; from `/v2`: `FormStack`, `FormGrid` | field order, values, and validation state |
| Inline feedback | `InlineNotice` | message copy, retry/action behavior, and severity |
| Settings account/sections | `AccountSettingsCard`, `SettingsSection`, `SettingsRow`; from `/v2`: the same names (`SettingsSection` takes `description` for the root's `subtitle` and has no `eyebrow`; the rows sit in the card's `CardRows`) | domain settings |
| Tokens/invites | lists/modals plus `useTokenManager` / `useInviteManager`, and `createKitRoutes` for the `/tokens` and `/invites` calls; from `/v2`: `TokenSettingsPanel` / `InviteSettingsPanel`, or the lists and dialogs under the same names, the managers exported from `/v2` too (one module) | routes of its own (token scopes), permissions, toast copy (the v2 lists' and reveals' copies toast themselves) |
| Transport/session | `createApiClient`, `createRequestScope`, `createWorkspaceStore`, shared failure helpers | endpoint types, domain methods, and app-specific path additions |

Component form is preferred for new markup. Global utility classes exist for
large existing templates where wrapping everything in a component would add
noise without changing behavior.

The data lifecycle migration contracts, including old-ref mappings and
stale-request behavior, are documented in
[data-controllers.md](data-controllers.md).

## 3. Application shell and theme

Replace the repeated Naive UI provider chain, `AppLayout`, logo, and footer
markup with `AppScaffold`:

```vue
<script setup lang="ts">
import { AppScaffold, createInatorTheme } from '@inator3000/ui-kit'
import { dateEnUS, enUS } from 'naive-ui'

const themeOverrides = createInatorTheme({
  primary: '#22d3ee',
  primaryHover: '#67e8f9',
  primaryPressed: '#06b6d4',
  success: '#5be7a9',
  warning: '#fbbf24',
  error: '#fb7185',
})
</script>

<template>
  <AppScaffold
    :authenticated="auth.isAuthenticated"
    :public-page="isPublic"
    :menu-options="menuOptions"
  :bottom-menu-options="bottomMenuOptions"
  :menu-value="menuValue"
  :menu-expanded-keys="menuExpandedKeys"
    brand-name="Netrun"
    :theme-overrides="themeOverrides"
    :locale="enUS"
    :date-locale="dateEnUS"
    @menu-select="onMenuSelect"
  >
    <template #public><router-view /></template>
    <router-view />
  </AppScaffold>
</template>
```

Install the router with `installInatorRouterLifecycle` (docs/app-runtime.md).
Besides the auth guard and titles it returns back/forward to the page's scroll
offset in the shell's content element; do not add a router `scrollBehavior`
or an app-local scroll memory for list pages.

Keep `createInatorTheme` inputs in the app. Do not duplicate a complete Naive
UI `GlobalThemeOverrides` object unless the app has a real component-specific
override beyond shared brand/status colors.

Long selects inside `ModalCard` or `.inator-modal-surface` are capped to 5.5
visible options and scroll inside their menu. Keep the default Naive UI
teleport target and automatic top/bottom placement; do not add app-local menu
height, `to="body"`, or modal overflow workarounds. A popover opened inside
`ModalCard` (select menu, date picker calendar, dropdown, popselect, tooltip)
may reach past the card's edge and stays whole and clickable, on a phone's
sheet too, so a date field there needs no inline `panel` picker.
`.inator-modal-surface` scrolls itself and still clips its popovers: use
`ModalCard` for a dialog with menus. Selects outside modals keep
the standard menu height. Modal inputs and closed select controls also share
the same moderately contrasted surface, inset boundary and placeholder tone;
disabled controls are deliberately darker. Do not add local control-surface or
select-background overrides.

Focus rings show for the keyboard only. `AppScaffold`, `AppLayout` and the
auth pages keep `data-inator-modality="pointer|keyboard"` on `<html>`, and
while it is `pointer` every outline on a `:focus-visible` element (and its
`::before`/`::after`) is off, the application's own rings included: a click,
then Shift alone, no longer rings the clicked link (1.51.2). Draw an
application's ring as an outline and it follows; one drawn with a box-shadow
needs `:root[data-inator-modality="pointer"] .my-thing:focus-visible {
box-shadow: none }`. Text fields keep their ring on a click. An application
that renders its own frame calls `installInputModality()` from
`@inator3000/ui-kit/v2` once, and `installSubmitShortcut()` for Ctrl/⌘+Enter
(1.61.0).

Pass `menu-expanded-keys` through `AppScaffold` when an application has menu
groups that must stay expanded. Do not fall back to a local `AppLayout` wrapper
for this standard navigation case.

For an authenticated route that owns its complete mobile viewport (for example,
a live workout or media controller), pass `:focus-mode="true"`. On mobile this
removes the global header, drawer, page padding, pull-to-refresh, and page scroll,
and renders the route in a safe-area-aware `100dvh` frame. Desktop navigation and
layout remain unchanged unless compact-height focus is enabled. The legacy
default also enters focus mode at `height <= 540px`; set
`:compact-height-focus="false"` when short desktop windows must retain the
sidebar. Leave height focus enabled only for routes that own their navigation
and escape controls. The route must own its internal overflow; destructive
controls must not depend on swipe gestures.

## 4. Every authenticated route uses `PageShell`

Remove local wrappers such as `money-page`, `money-page-shell`, `health-page`,
`health-shell`, per-view `max-width`, and responsive outer padding.

```vue
<PageShell :padding-bottom="96" content-class="documents-page">
  <PageHeader title="Documents" :subtitle="`${documents.length} documents`" />
  <PageCard>...</PageCard>
</PageShell>
```

`PageHeader.eyebrow` and `PageHeader.subtitle` are absent by default. Use an
eyebrow only for a real parent scope or mode that is not already clear from
navigation and the title. Use a subtitle only for changing or actionable
information that is not already visible elsewhere on the page: a relevant
count, active range, current status, or warning. Remove generic section labels,
feature descriptions, welcome slogans, copy such as “Manage documents”, and
title restatements. If removing the line does not change how the user
understands or acts on the page, do not render it.
Desktop title copy keeps the canonical `56.7px` two-line rhythm when the
subtitle is absent; mobile removes that reserved height. Root dashboards use
`DashboardHeader` so greeting, local date, and ISO week never drift between
applications. See [dashboard.md](dashboard.md).

`PageShell` owns:

- `--inator-page-padding-top`;
- `--inator-page-gutter`;
- full available content width inside `AppLayout`;
- `--inator-page-section-gap` between direct page sections;
- safe-area-aware bottom padding.

Use `padding-bottom` only for app-specific FAB/navigation clearance. Use
`max-width` only for a deliberately narrower workflow, not to recreate the
global content cap. Use `content-class` for domain layout rules; do not put
page geometry back into that class.

Public login/register routes use `AuthPageTemplate`, not `PageShell`.

Shared neutral text tokens are owned by ui-kit. Applications may override
brand/status colors, but must not hardcode different `--color-text`,
`--color-text-muted`, `--color-text-dim`, or `--color-text-disabled` values.
Tailwind theme entries should map to their `--inator-color-text-*` source.
Use `muted` for secondary copy and `dim` for tertiary labels/metadata; both are
kept readable at small sizes on shared surfaces. Use `disabled` only for
inactive controls, never for ordinary supporting text.

## 5. Page-level spacing and card radius

These tokens apply to every authenticated route:

| Token | Default | Scope |
| --- | ---: | --- |
| `--inator-page-gutter` | `16px`, `12px` mobile | page horizontal inset |
| `--inator-page-padding-top` | `26px`, `18px` mobile | first page heading offset |
| `--inator-page-section-gap` | `14px` | gaps between outer page sections/cards |
| `--inator-page-card-radius` | `14px` | outer page cards and modal surfaces |
| `--inator-page-card-padding` | `20px`, `16px` mobile | default `PageCard` content padding and shared card inset |
| `--inator-page-card-content-gap` | `14px` | standard gap between a flush `SectionHeader` and card body |
| `--inator-page-card-border` | `--color-border` | outer card border |
| `--inator-page-card-background` | `--color-surface-1` | outer card surface |
| `--inator-section-divider` | `--color-divider` | card header/body divider |
| `--inator-sheet-divider` | `--color-border-strong` (`rgba(255,255,255,.16)`) | line above a phone sheet's footer (`ModalCard`, confirm, bottom `ResponsiveDrawer`); `--color-divider` cannot be seen on the sheet |
| `--inator-popup-divider` | `--color-border-strong` (`rgba(255,255,255,.16)`) | line between a v2 popup menu's groups (`ActionMenu`, its flyouts and phone sheet, the account menu under the name) and above an action sheet's Cancel; `--color-divider` cannot be seen on the popup (1.51.1) |

Use the tokens directly only when a domain component cannot use the shared
primitive:

```css
.records-page,
.records-content {
  display: grid;
  gap: var(--inator-page-section-gap);
}

.record-summary {
  border-radius: var(--inator-page-card-radius);
}
```

Do not replace intentional inner geometry. Compact chips, controls, table
rows, segmented buttons, inset panels, and nested stats may keep smaller radii
and gaps. The shared page tokens standardize outer hierarchy, not every shape.

## 6. Outer cards and section headers

Use `PageCard` for a normal outer surface:

```vue
<PageCard>
  <SectionHeader title="Recent activity" hint="Last 30 days">
    <template #actions><SoftButton>View all</SoftButton></template>
  </SectionHeader>
  <div class="inator-page-card__body">
    <ActivityList />
  </div>
</PageCard>
```

The body helper owns the standard header-to-content gap. Do not replace it
with local `margin-top` utilities. Default card padding is responsive. Use
`flush` for an edge-to-edge card and `compact` for a card that holds a single
control row (`10px 14px`, `8px 10px` at ≤560px) instead of overriding its
numeric padding. A search card is the usual case; see §7.

Use `flush` when the card body owns edge-to-edge rows or tables:

```vue
<PageCard flush>
  <SectionHeader title="API tokens" :flush="false" />
  <TokenRows />
</PageCard>
```

For existing semantic markup, apply global utility classes:

```vue
<section class="inator-page-card inator-page-card--flush domain-card">
  <header class="inator-section-header domain-card__header">...</header>
  ...
</section>
```

Available modifiers:

- `.inator-page-card--compact` sets the single-row padding of `compact`;
- `.inator-page-card--flush` removes card padding;
- `.inator-page-card--interactive` supplies shared transition behavior;
- `.inator-page-card--overflow-visible` allows intentional overlays to escape the card;
- `.inator-page-card__body` supplies the standard header-to-body gap;
- `.inator-section-header--flush` omits standard padding/divider.

A non-flush `SectionHeader` uses `--inator-page-card-padding` for its
horizontal inset, so headers in edge-to-edge cards align with ordinary card
content and adapt at the same mobile breakpoint. Rows and tables may compact
at their own responsive breakpoints, but outer card headers, padded settings
bodies, and empty states should consume the shared card inset instead of
hard-coded `20px`/`16px` values.

A naive-ui `NDataTable` takes the fleet table look from the kit stylesheet,
with no class or prop: mono uppercase column titles on a lifted header row,
body text at `--inator-font-body`, a row hover, and the first and last cells
inset by `--inator-page-card-padding` so a table in a `PageCard flush` lines
up with the cards around it. Below 760px the inner cell edges close up to
12px. Put the table straight into the flush card with `:bordered="false"`;
do not copy these rules into the application. A table that should scroll
inside the page takes `:max-height` from `useTableHeight(offset)`, where the
offset is everything on the page above and below the table at the desktop
breakpoint.

A selectable table uses `selectionColumn` instead of naive-ui's
`{ type: 'selection' }`, whose checkboxes have no accessible name: a screen
reader says only "checkbox" for every row. The kit's column names each one.
Its cells keep naive-ui's selection geometry; the boxes are native inputs
styled by the kit stylesheet (`.inator-checkbox`, filled with
`--color-brand`), so the column adds nothing of naive-ui's to the bundle:

```ts
const columns: DataTableColumns<Domain> = [
  selectionColumn<Domain>({
    rowKey: domain => domain.id,
    rows: () => shownDomains.value,
    checkedRowKeys: () => selectedIds.value,
    onUpdateCheckedRowKeys: (keys) => { selectedIds.value = keys.map(String) },
    rowLabel: domain => `Select ${domain.root_domain}`,
    disabled: () => deleting.value,
  }),
  // ...the other columns
]
```

The column owns the checked state it reads and reports, so drop the table's
`checked-row-keys` and `@update:checked-row-keys`. The header checkbox
("Select all rows", `allLabel`) selects or clears the shown, enabled rows and
keeps selected keys of rows not shown; shift-click extends from the last
clicked row, as in naive-ui. `onUpdateCheckedRowKeys(keys, { action, rows })`
also says what was clicked, with naive-ui's names (`check`, `uncheck`,
`checkAll`, `uncheckAll`) and the rows the click applied to, those already
in that state included: the keys alone do
not tell the header's clear from unticking the last row. Near-end loading for such a table is
`useTableAutoLoad` ([data-controllers.md](data-controllers.md)).

Prefer component props for new code. Keep app-specific typography selectors
scoped under the domain class instead of redefining shared surface geometry.
Use `overflow="visible"` only for content that deliberately paints beyond the
card; the default remains `hidden`.

### Card and row actions: `CardAction`

An action that belongs to a card or a row ("Add an event", the pencil that
edits one row, "All things") is a `CardAction`: one icon with no button
chrome until it is hovered. Its `label` is its accessible name and, with a
mouse, its tooltip; on a touch screen the tooltip is off, so a tap does not
leave it standing over the popup the tap opened.

```vue
<SectionHeader title="Events" size="sm">
  <template #actions>
    <CardAction label="Add an event" :icon="AddOutline" @click="adding = true" />
  </template>
</SectionHeader>

<CardAction label="Edit this event" :icon="CreateOutline" @click="edit(event)" />
<CardAction label="All things" :icon="ArrowForwardOutline" to="/things" />
```

Props: `label` (required), `icon` (a component, e.g. from
`@vicons/ionicons5`), `disabled`, `to` (a link, as on `SoftButton`) and
`page`. It emits `click`. Attributes such as a `class` or a `data-*` hook go
to the button. The card icon is 17px in a 28px `tiny` `quiet` button, centred
on a `SectionHeader` title of either size. `page` is the `small` `soft`
button of `ActionMenu`'s ⋮, for an icon action beside it in a `PageHeader`.

Use `SoftButton` instead when the action has a visible word ("Save",
"View all"), when it is a form's or a dialog's button, or when it needs
`loading`, `tone="danger"` or another size. Do not wrap an icon-only
`SoftButton` in an `n-tooltip` for a card action, and do not keep an
application copy of this component.

### Tips: `InfoTip`

A breakdown or an explanation behind a value (what a total is made of, why a
number is grey) goes in an `InfoTip`, not a raw `n-tooltip`: naive's tooltip
opens on hover only, so a phone or a touch tablet never shows it. `InfoTip`
opens on hover where the pointer can hover and stays open while the pointer
is on the trigger or on the tip (so it can move onto the tip and read it), on
a tap where it cannot (a second tap or a tap elsewhere closes it), on keyboard
focus, and with Enter or Space. Escape closes an open tip wherever focus is,
and only the tip, not a dialog around it. The trigger is a `<button>` without chrome of its own around the `#trigger` slot;
attributes (`class`, `aria-label`) go on it.

```vue
<InfoTip placement="bottom-start">
  <template #trigger><ToneChip compact>€120 inside</ToneChip></template>
  <dl class="value-tip">…</dl>
</InfoTip>
```

`SoftButton`'s `aria-label` is its accessible name, on an icon-only button
and on a button or link with visible text alike. A text button's name is its
text, so give it an `aria-label` only when the text alone says too little,
such as a chip that shows a value without saying what it is. The label must
then contain the visible text as it is shown, ideally at its start (WCAG
2.5.3, "Label in Name"), so that a voice-control user can say what they see.
"Import item filter presets from JSON" for a button reading "Import JSON"
fails: the words are there, the text is not. A chip that shows a
suggested patronymic:

```vue
<SoftButton size="tiny" aria-label="Patronymic: Андріївна (from father)" @click="edit">
  Андріївна
</SoftButton>
```

## 7. Search and detailed filters

Keep the primary text search visible. Use `FilterToolbar` for the shared search
control, responsive toolbar geometry, and `FilterPopover` trigger. Wrap each
secondary facet in `FilterField`; the shared components own control surfaces,
the active-count badge, popover geometry, field spacing, label hierarchy, and
reset action. The app owns filter values, domain options, and the actual
filtering/query.

```vue
<FilterToolbar
  v-model:search="search"
  v-model:show-filters="filtersOpen"
  search-placeholder="Search records…"
  search-aria-label="Search records"
  :active-count="activeFilterCount"
  @reset="resetDetailedFilters"
>
    <FilterField label="Type">
      <n-select v-model:value="filters.type" clearable :options="typeOptions" />
    </FilterField>
    <FilterField label="Status">
      <n-select v-model:value="filters.status" clearable :options="statusOptions" />
    </FilterField>
</FilterToolbar>
```

Attributes for the search text field go through `search-input-props`, for
example `:search-input-props="{ enterkeyhint: 'search', autocomplete: 'off' }"`
so phones label the Enter key "Search" and browsers keep their form history off
the results. The field's `aria-label` stays `search-aria-label` unless these
props set one.

A search row in a card of its own — a search, maybe Filters, and a
"matching / total" count — is a compact `PageCard` around a `FilterToolbar`.
`#trailing` goes at the end of the row and is hidden at ≤767px, where the page
header's `#mobile-actions` shows the count instead. A toolbar without filter
fields (no default slot) has no Filters button, so a page with search only
uses it too:

```vue
<PageHeader title="Inventory">
  <template #mobile-actions>
    <ToneChip compact tone="info">{{ shown }} / {{ total }}</ToneChip>
  </template>
</PageHeader>

<PageCard compact>
  <FilterToolbar v-model:search="search" search-aria-label="Search domains">
    <template #trailing>
      <ToneChip compact tone="info">{{ shown }} / {{ total }}</ToneChip>
    </template>
  </FilterToolbar>
</PageCard>
```

Use `SearchInput` directly only when a page needs shared search without detailed
filters or a toolbar row. Do not recreate the search icon/surface, funnel icon, count badge,
reset footer, popover width, toolbar layout, or filter-label CSS locally.
`NSelect` and `NDatePicker` remain low-level controls inside `FilterField`, so
apps retain their complete domain-specific APIs while ui-kit owns the popover
single surface inset and scoped filter surface. Do not add app-local popover
padding, because it will stack with the shared inset. `FilterField` can also be
used for always-visible inline filters;
the control surface stays identical to fields inside `FilterPopover`. For
two-part ranges use `:columns="2"` and label each control
for assistive technology. Search text does not count toward the detailed-filter
badge, and resetting detailed filters does not clear search.

Use `FilterDateRange` for the standard pair of start/end date pickers. It owns
the two-column surface, accessible labels, placement, and ordered endpoint
selection. Keep timezone conversion and URL serialization in the application.

## 8. Modals and fields

The clean layer has its own dialog: `Modal` from `@inator3000/ui-kit/v2`, a native
`<dialog>` (the page behind it inert, focus kept by the browser), with
`ConfirmDialog`, `ModalFooter`, `Button`, `Field`, `FormStack` and `FormGrid`
beside it; see `docs/v2.md`. Use it for a dialog whose controls are native
or v2: a naive popover (a select menu, a date picker) renders at the end of
`<body>` and cannot be used inside. For the rest, until the v2 controls
land, `ModalCard`:

```vue
<ModalCard
  v-model:show="show"
  title="Edit record"
  subtitle="Changes apply immediately"
  size="compact"
  :busy="saving"
>
  <FormStack>
    <FormField label="Name" :error="errors.name">
      <n-input v-model:value="form.name" />
    </FormField>
  </FormStack>
  <template #footer>
    <ModalFooter>
      <SoftButton :disabled="saving" @click="show = false">Cancel</SoftButton>
      <ActionButton :loading="saving" @click="submit">Save</ActionButton>
    </ModalFooter>
  </template>
</ModalCard>
```

Use `FormStack` around a sequence of modal or page-form fields instead of
copying a local `display: grid; gap: 14px` wrapper. Its default gap is 14px,
and `gap` accepts a number of pixels or any CSS length when a domain form has a
real density requirement. It also keeps shared date pickers and number inputs
at full field width.

Name naive-ui date pickers, time pickers, sliders and selects with
`v-focus-label`, not `aria-label`. naive-ui puts `aria-label` on an outer
`<div>` that never takes focus: Tab lands on the picker's input wrapper (its
`<input>` is `tabindex="-1"` until Enter), on the slider handle, or on the
select's value wrapper, which a screen reader then announces without a name.
A `FormField` label does not reach them either, because a `<label>` only
names its first `<input>`.

The kit's own `FormSelect` does this with its `ariaLabel` (`aria-label` in a
template): pass the name there, without the directive.

```vue
<script setup lang="ts">
import { vFocusLabel } from '@inator3000/ui-kit'
</script>

<template>
  <FormField label="Watch date">
    <n-date-picker v-model:value="watchedOn" type="date" v-focus-label="'Watch date'" />
  </FormField>
  <n-slider v-model:value="rating" :min="1" :max="10" v-focus-label="'Rating'" />
</template>
```

The directive puts the label on exactly one element per field (the picker's
focus stop, given `role="group"`; each slider handle), so Playwright's
`getByLabel('Watch date')` still finds one element with the `<input>` inside.
`FilterDateRange` names its two pickers this way.

A select's Tab stop is its value wrapper. The directive makes it a
`role="combobox"` with the name, `aria-expanded` and `aria-disabled`, so a
screen reader says "Rating, combo box, 7, collapsed": the name, what it is,
the chosen option and whether the list is open. (A named group would be read
with its name alone.) `getByLabel(name)` and `getByRole('combobox', { name })`
find that one element.

A filterable select is the exception to "one element": focus moves to its
filter's text field once it opens, so that field carries the label as well;
without it a screen reader says "edit text, blank" there. It is hidden from
assistive technology until it has focus, so that it is not read as part of
the value. Find a filterable select with `getByRole('combobox', { name })`
(closed) or `getByRole('textbox', { name })` (open), not with `getByLabel`,
which matches both. `FormSelect` and `BatchRunner` name their selects this
way; `BatchRunner` also keeps `aria-label="Batch action"` on the select's
outer element.

A `multiple` select named with the directive is read with its tags' close
buttons in the value ("US dollar close Euro close"). They are controls a
user can activate, so the directive does not hide them from assistive
technology as it hides the arrow. `FormSelect` has no `multiple`.

Use `InlineNotice` for non-blocking load warnings, recoverable errors, and
contextual information:

```vue
<InlineNotice tone="warning">
  Existing records may be out of date.
  <template #action>
    <SoftButton size="tiny" @click="reload">Retry</SoftButton>
  </template>
</InlineNotice>
```

A page whose load failed takes `LoadFailure`: the error tone, the message
and a «Try again» `SoftButton` that emits `retry`, which runs the load again.
`retrying` shows the button busy (and it cannot be pressed twice);
`retry-label` renames it; the default slot replaces `message`.

```vue
<LoadFailure
  v-if="loadError"
  :message="loadError"
  :retrying="loading"
  @retry="load"
/>
```

`warning` and `info` default to `role="status"`; `error` defaults to
`role="alert"`. Pass an explicit `role` when urgency differs from visual tone,
such as a warning-colored pagination failure that must be announced
immediately. Keep retry or other controls in the `#action` slot rather than
recreating the notice layout.

Sizes are `narrow`, `compact`, `medium`, `default`, and `wide`.
`title`/`subtitle` props cover the standard heading. Use the `#title` and
`#subtitle` slots for structured metadata, and the `#footer` slot with
`ModalFooter` for actions. Keep date/user context in `#subtitle`, not as the
first row of the form body. `ModalCard` owns close behavior, header hierarchy,
surface, width, scroll bounds, control styling, and focus.

**Footer.** The `#footer` slot sits under the scrolling body, with a divider
above it, on the centred card as on the phone sheet: only the body scrolls,
so a long form never scrolls Cancel/Save out of view. Put the actions in
`#footer` (a `ModalFooter`, or an element the application fills by
`Teleport`); a `ModalFooter` there drops its own margin and divider. `#footer`
content that renders nothing (a `v-if` that is false) leaves no footer. Do not
make the footer sticky in the app or restate the card's padding around it.

**Body inset.** `--inator-modal-body-inset` is the body's side padding: 22px
on the card, 18px on the sheet, 16px on both at 640px and below. A row that
runs edge to edge (a list, a divider) cancels it instead of copying the
numbers:

```css
.record-picker__list {
  margin-inline: calc(-1 * var(--inator-modal-body-inset));
}
```

**Focus.** Once a `ModalCard` has opened, focus is inside it: on the first
control of its body (the footer's actions do not count), else on the card
itself, which is then announced by its title. That also holds for a dialog
whose content arrives after it opened (a form still loading): the card waits
for its first control and moves focus there, as long as focus is still on the
card. It never takes focus from something already focused inside, and only
the topmost dialog (by stacking order) moves focus, so a confirmation opened
over a form keeps it; a form that arrived under the confirmation gets focus
once the confirmation has closed.
An application's `@after-enter` runs after this. A dialog that places focus
itself turns naive's `auto-focus` off (`:auto-focus="false"`, as the kit's
credential dialogs do); the card leaves it alone. Do not add an app-local
"focus the popup" helper (`ResponsiveDrawer` does the same after it opens).

For a mutation form rendered directly inside a page card, add `surface` to
`FormField`. This applies the same shared control background, boundary,
placeholder, disabled state, and radius without app-local deep CSS. Omit it
inside `ModalCard`, which already owns those styles.

```vue
<FormField label="Name" surface>
  <n-input v-model:value="form.name" />
</FormField>
```

For create/edit forms, wrap the complete mutation lifecycle in
`useAsyncAction` and bind its `pending` ref to `ModalCard.busy` and the submit
button. The guard starts synchronously, so repeated clicks share one promise
and cannot start duplicate requests. Return values and thrown/rejected errors
pass through unchanged; `pending` resets after success or failure so the action
can be retried.

```vue
<script setup lang="ts">
import { ActionButton, ModalCard, useAsyncAction } from '@inator3000/ui-kit'
import { ref } from 'vue'

const show = ref(false)

const { pending: saving, run: submit } = useAsyncAction(async () => {
  const created = await api.createRecord(form.value)
  show.value = false
  return created
})
</script>

<template>
  <ModalCard v-model:show="show" title="New record" :busy="saving">
    <form @submit.prevent="submit">
      <!-- fields -->
      <ActionButton html-type="submit" :loading="saving" :disabled="saving">
        Save
      </ActionButton>
    </form>
  </ModalCard>
</template>
```

While `busy` is true, `ModalCard` exposes `aria-busy`, hides its close control,
and ignores mask, Escape, and `update:show=false` dismissal attempts. Still
bind `pending` to app-owned cancel/destructive buttons inside custom slots,
because those buttons mutate application state directly rather than using the
modal's dismissal contract. Keep request-key validation and stale-response
sequencing in the application unless the same generic contract has multiple
consumers.

**Unsaved changes.** Bind `dirty` on a form's `ModalCard` or
`ResponsiveDrawer` (the draft differs from what was loaded). While it is
true, Escape, a click on the mask, the close button and a swipe down ask
"Discard changes?" (the kit's confirmation: Keep editing / Discard) before
closing; Keep editing leaves the form as it was. Give the form's Cancel the
same path with the `requestClose` the default and footer slots pass (or
`ref.requestClose()`); Save still closes by setting `show` itself, without a
question. While open and dirty, reloading or leaving the page asks the
browser's "Leave site?" too (`:warn-on-unload="false"` turns that off).
`discard-prompt` rewords the question (`title`, `content`, `confirmLabel`,
`cancelLabel`). Do not build an app-local discard prompt or veto
`update:show` yourself.

```vue
<ModalCard v-model:show="show" title="Edit thing" :busy="saving" :dirty="dirty">
  <!-- fields -->
  <template #footer="{ requestClose }">
    <ModalFooter>
      <SoftButton :disabled="saving" @click="requestClose">Cancel</SoftButton>
      <ActionButton :loading="saving" @click="submit">Save</ActionButton>
    </ModalFooter>
  </template>
</ModalCard>
```

For a surface that is not a kit dialog (a full-page editor),
`useDiscardGuard({ dirty, active?, prompt?, warnOnUnload?, route? })` gives
the same `confirmDiscard()` (true: go on) for its Cancel and the same unload
warning. `route: true`, in the setup of the component a route renders, also
asks before the router leaves the page or reuses it for another path
(`/classes/a` → `/classes/b`); a query change alone does not ask. It replaces
an app's own `onBeforeRouteLeave` + "Leave without saving?" prompt.

Existing `n-modal preset="card"` markup may use the equivalent classes. Put
the actions in naive's `#footer` slot: the card pins that under the body. A
footer left at the end of the body scrolls with it on a desktop.

```vue
<n-modal preset="card" class="inator-modal-card inator-modal-card--wide">
  ...
  <template #footer>
    <div class="inator-modal-footer">...</div>
  </template>
</n-modal>
```

Use `.inator-modal-surface` only when the modal has a custom header/body that
cannot use Naive's card preset:

```vue
<n-modal v-model:show="show">
  <div class="inator-modal-surface" style="--inator-modal-width: 720px">
    ...
    <div class="inator-modal-footer inator-modal-footer--split">...</div>
  </div>
</n-modal>
```

Do not keep app-local copies of `ModalField`, modal width classes, base modal
shadow/border/radius CSS, or footer divider/alignment CSS. Domain-specific form
grids and nested panels remain local.

Use `SegmentedPicker` for mutually exclusive choices inside forms and modals.
It owns the shared control surface, 13px/600 typography, active/inactive and
disabled states, keyboard/radio semantics, and compact mobile density. Options
may provide a `tone`, icon, or dot indicator; use
`hide-indicators-on-mobile` when four or more labels need the extra width.
Use `size="small"` when the picker sits beside toolbar buttons or inside a
compact filter row; the default `medium` size remains appropriate for forms.
Segments share the width equally by default. When labels differ in length
and one of them would be cut off on a phone (five statuses at 390px, one of
them "Watching"), pass `fit="content"`: each segment is as wide as its label
and the segments share the rest. Do not override the picker's
`grid-template-columns` or read its `--ik-segment-count` from the app.
Wrap it in `<FormField group>` so the label renders as a semantic
`fieldset`/`legend`; ordinary single controls keep the default label mode.
A group spaces itself: its caption sits as far above the first control as a
plain field's label (6px), the controls inside one group (a picker, a search,
its results, Done) sit 10px apart, and an error stays 6px under the last one.
Do not add padding to the `legend` or a gap to the `fieldset` in the app.
Where a row has no room for every segment, either wrap the segments in
order onto more rows with `phoneColumns` (up to 767px) or `columns` (any
width): a date's six qualifiers are two rows of three on a phone with
`phoneColumns: 3`, the thumb on the chosen one's row (3.1.0). Or, for one
chip in the row's place (a dashboard's range on a phone), `SelectChip` shows the current option as a chip that opens `ActionMenu` (an
action sheet on phones); it takes the same values with an optional longer
`menuLabel` per option. A range (a reporting period, a chart's window) is
`useRangePicker` with `RangePicker`, which renders both and remembers the
choice; a dashboard's range goes through `DashboardHeader` `range`
([dashboard.md](dashboard.md#rangepicker)).

Use `ToggleField` for a standard inset boolean row inside a modal. Settings
pages should keep using `SettingsRow`; purpose-specific popover switches may
keep their own plain layout. The switch is named by `label` and described by
its note, so a screen reader reads both.

A note that stays the same in both states is `description` (or the
`description` slot) and is shown as it is. A note that changes with the switch
is `on-description` + `off-description`: the kit shows the one for the
current state and starts it with «On: » or «Off: », so the reader knows which
state it describes. Pass the text without the prefix, and do not compute a
`description` from the value in the app. A state without its own note shows
none.

```vue
<ToggleField
  v-model="keepLocations"
  label="Keep photo locations"
  on-description="photos in the ZIP keep where they were taken (GPS)."
  off-description="photos in the ZIP don't say where they were taken (GPS)."
/>
```

Use `NumberStepper` for a small bounded number (servings, a count, a retry
limit) that is edited both by typing and by − / + buttons. Bind it with
`v-model` (`number | null`, `null` shows an empty field); the buttons step by
`step`, and typed and stepped values are clamped to `min`/`max` (default `0`
and `Number.MAX_SAFE_INTEGER`; an emptied field commits `0`, clamped the same
way). A typed value is only clamped, not rounded to `step`, so validate whole
numbers in the application where a fraction is not allowed. It can show a
short `prefix` and is named by `aria-label`, with
`decrease-label`/`increase-label` for its buttons. Do not keep an app-local
copy of it.

Apply `.inator-modal-control-surface` only to other domain-specific custom
interactive panels inside a modal. It keeps their enabled surface and subtle
boundary aligned with shared inputs/selects. Do not recreate a segmented picker
with app-local inline styles. `ModalFooter` also normalizes shared `SoftButton`
and `ActionButton` heights; consumers should not add local footer button-height
overrides.

## 9. Metrics, empty states, chips, avatars, and sparklines

Use `MetricGrid` and `MetricCard` for repeated KPI layouts. `MetricGrid` owns
responsive columns and shared gaps. `MetricCard` owns surface, label/value/meta
hierarchy, semantic tones, and interactive focus/hover states:

```vue
<MetricGrid :columns="3" :mobile-columns="1">
  <MetricCard label="Income" tone="positive" surface="page" value-size="md">
    <template #value>{{ formatMoney(income) }}</template>
    <template #meta>Current month</template>
  </MetricCard>
  <MetricCard label="Expense" tone="negative" surface="page" value-size="md">
    <template #value>{{ formatMoney(expense) }}</template>
  </MetricCard>
</MetricGrid>
```

A metric card must expose a dynamic or directly actionable value that helps the
user notice change, compare state, or make a decision. Counts, rates, balances,
capacity, health, and recency qualify. Static capabilities and implementation
facts do not: do not build cards such as “Transport / WSS / outbound only”,
“Updates / signed / atomic A/B”, or “Storage / gzip / immutable chunks”. Omit
decorative feature inventory; place necessary technical detail in a focused
status/details view or project documentation.

Use `Eyebrow` for standalone uppercase micro-headings. Use `EmptyState` for
both default and compact empty surfaces; its icon, copy, and actions remain
application-owned:

```vue
<EmptyState title="No activity yet" description="New records appear here.">
  <template #actions><ActionButton @click="create">Add record</ActionButton></template>
</EmptyState>
```

Use `ToneChip` for the shared pill geometry and semantic visual tone. Domain
adapters may map a business kind to `tone`, `color`, dot, or a `#leading` icon,
but must not recreate pill CSS. Existing `TokenStatusChip` and
`InviteStatusChip` remain public domain adapters and now render `ToneChip`.

Use `EntityAvatar` for image/fallback initials, size, and circle/rounded shape;
`kind="user"` (always round) or `kind="workspace"` (always a rounded square) decides it by whose avatar it is.
The application decides which entities receive an avatar and provides the name,
image URL, and optional domain color. Use `Sparkline` for compact generic series;
the application owns the values, status color, label, and interpretation.

Use `CredentialBar` for the compact Steaminator-style account credential row.
It owns the exact 8px/12px surface inset, 4px/8px wrapping rhythm, 12px labels,
tiny copy controls, and optional right-aligned `trailing` slot. Compose ordinary
label/value pairs with `CredentialBarItem`; place countdowns, download actions,
links, or other domain controls directly in the default or `trailing` slots.
The row breaks between items, never between a label and its value: a value
wider than the row is cut off beside its label, and `trailing-label` stays
beside the trailing content, which wraps in its own box.
Secrets mask their display but always copy the original value. Keep notes or
long descriptive content in a separate surface below the bar.

### Photos: `PhotoGallery`

`PhotoGallery` is a record's photos as one card, as thinginator shows a
Thing's: the cover large with up to two more beside it (three under it on a
phone, the last one counting the rest), the full-screen `PhotoViewer` (below)
to page through them with Set as cover, Download and Delete (asked in a
centred dialog), and adding by picker (several
files at once), the phone camera, or files dropped from outside the page. A
drag that starts in the page (a photo nudged with the mouse) is never an
upload. With no photos the card is one line that adds the first.

The gallery knows no API. The application maps its photos onto
`PhotoGalleryPhoto` (`id`, `thumbnailUrl`, optional `originalUrl`, `name`,
`sizeBytes`, `width`, `height`, `alt`) and passes the `cover` id, the `max`
the record holds and what it `accept`s (default `PHOTO_ACCEPT`: JPEG, PNG,
WebP, AVIF). It emits `upload` with the files to add (already filtered by
`accept` and cut to the room `max` leaves; the rest are named in the card),
`delete` once Delete is confirmed and `set-cover`, and the application runs the
requests:

```vue
<PhotoGallery
  :photos="photos"
  :cover="coverId"
  :max="limit"
  :images="images"
  :label="thing.name"
  :uploads="uploads"
  :busy="busy"
  :action-error="actionError"
  @upload="uploadAll"
  @delete="removePhoto"
  @set-cover="makeCover"
/>
```

Report the batch back through `uploads` (`{ name, state: 'queued' | 'uploading'
| 'done' | 'failed', error? }` per file, reset at the next batch): the card
shows "Uploading 2 of 3…", takes no more files meanwhile, and lists failed
files as `name: error`. `busy` holds the viewer's actions while a cover
change or delete runs and `action-error` shows why one failed (clear it when
the next starts); the viewer stays on its photo as it becomes the cover and
closes when its photo leaves `photos`. Its info shows the file name, the
size and a Cover mark. `loading` and `error` cover the first
load, `label` names the photos for screen readers (`"<label>, photo 2"`, or
the photo's own `alt`), `title` defaults to "Photos", and `readonly` drops
adding, Set as cover and Delete.

Images that the API serves only with its credentials load through the
application's transport: `createInatorApiContext(...).images` (or
`createAuthedImages(transport)` for another transport; `baseUrl` defaults to
`/api`, so the URLs the API hands out are not prefixed twice). Thumbnails are cached as object URLs, the
viewer's original is held only while it is shown, and `images.clear()` drops
the cache (the context's `clearTokens` does that for its own `images`), so
call it where the credentials are cleared. Without `images` the
URLs are used as they are. The same loader serves other authenticated images
through `useAuthedImage(images, url)` (cached) and
`useOwnedObjectUrl(images, url)` (one large file, released when the URL
changes or the scope ends). Do not keep an app-local copy of the gallery or of
these composables.

### Photos: `PhotoViewer`

`PhotoViewer` shows one photo at a time, full screen, out of a list: the
viewer of every app (familyinator's media, thinginator's and cookinator's
photos through `PhotoGallery`). Use it wherever a photo opens large; do not
build a viewer on `ModalCard`. It is teleported to `body` as a modal dialog
(`role="dialog"`, `aria-modal`, named by `label`), keeps focus inside, gives
it back to the opener on close, and anything the application opens from it
(a drawer, a `ModalCard`, the kit's confirmation) stacks above it.

Its layout follows the width (the kit's 767px breakpoint):

- **Desktop:** a dark screen. A glass bar on top holds the counter, the zoom
  pill (−, %, +, Fit), the actions, (i) and ×. The photo fits (`contain`) the
  room the chrome leaves, on the dark screen (no blurred copy since 1.51.0);
  44px glass arrows sit at its sides, a 300px glass info panel on the right
  (open by default, toggled by (i) and remembered), and a filmstrip under the
  photo, centred under the photo area, with the current photo ringed in the
  brand colour. A long strip scrolls: sideways, and under a vertical wheel
  or trackpad scroll too, and a glass arrow at each side scrolls it by about
  its width (each hidden at its end; none while the strip fits). The arrows
  are a mouse's: the keyboard pages and the strip follows.
- **Phone:** variant A's layout at full height (`100dvh`, safe areas): a
  glass row with the sheet's grab handle, the counter, the actions as quiet
  icons, a divider and ×. A swipe down on the row closes, as on the kit's
  sheets. The stage is pinned under the row (56dvh), and the glass info
  scrolls under it; a blurred copy of the photo fills the screen behind
  both.
  There is no filmstrip and no zoom buttons: pinch or double-tap zooms, a
  drag pans while zoomed, and a sideways swipe pages. Actions that do not
  fit the row (seven or more at 360px) go into a ⋯ menu before the divider.

The chrome is the kit's glass, lighter than its default (the viewer sets
`--inator-glass-mix: 55%` and `--inator-glass-filter: blur(20px)
saturate(160%)` on its root, as familyinator's tree does): the arrows and
the filmstrip at 55 %, the bar and the info, which carry text, at 75 %, so
their text keeps 4.5:1 over a white and over a black photo.

The frame never changes size: not between a portrait and a landscape photo,
not while the next item loads, not for a longer description. Paging keeps the
photo on screen until the next one has decoded (`HTMLImageElement.decode()`),
then swaps the image and the info together, and the previous and the next
item are preloaded, so nothing blinks. A request overtaken by a later one is
dropped. Paging wraps around; one item has no arrows and no filmstrip.

Zoom lives in the top bar, never over the photo: the photo's bottom-right
corner (a film's date stamp) stays clear. Wheel, pinch, double-click or
double-tap, the buttons and `+` / `-` / `0` zoom up to 6×. A photo paged to
always opens fitted (100 %, centred), and a double-click or double-tap
counts only when both presses were on the photo on screen with no press
on a button between them, so clicking
through quickly on the arrows (which a browser reports as double-clicks)
never zooms; a drag and the
arrow keys pan once zoomed. A pan stops where the photo's edge meets the
frame's, so a corner panned to stops at the frame's corner, clear of the
chrome. ←/→ page while fitted, Esc closes (unless a confirmation or a popup
over the viewer is open: that one closes first).

```vue
<PhotoViewer
  v-model:index="openIndex"
  :items="items"
  :images="images"
  :actions="actions"
  :busy="busy"
  :action-error="actionError"
  label="Media"
  info-key="familyinator.media.info"
  @action="run"
>
  <template #info="{ item }">
    <!-- the application's part of the info: links, chips, notes -->
  </template>
</PhotoViewer>
```

- **`index`** (`v-model`): the item shown; `null` closes. The viewer sets it
  when it pages and sets `null` on close (never while `busy`).
- **Items** (`PhotoViewerItem`): `id`; `previewUrl`, the image the stage
  shows and the neighbours preload; `thumbnailUrl` for the filmstrip (the
  preview without it); `originalUrl`, the full file; `title` (the info's
  heading and the alt text without `alt`); `meta`, lines under the title
  (`['Photo · 14 Jun 1987 · Dibrova', 'now Dibrova']`, one per entry);
  `description`; `alt`; `placeholder`. An item without `previewUrl` (a
  document scan without a preview) shows a placeholder in the same frame:
  an icon, its title and `placeholder` ("PDF"; "No preview" by default). An
  image that fails to load says so in the same place.
- **Actions** (`PhotoViewerAction`): `key`, `label`, `icon`, optional
  `tone: 'danger'`, `disabled`, `hidden` and `confirm`. Each renders as an
  icon-only quiet `SoftButton` with the label as its tooltip and accessible
  name. The viewer emits `action` with the key and the item on screen; the
  application runs it (a download, a request, opening its own drawer).
  `busy` disables every action and the close while one runs; `action-error`
  shows as an `InlineNotice` at the top of the info (where the panel would be
  while it is closed), never moving the stage, until the viewer moves on.
- **Confirms:** an action with `confirm: { title, text, confirmLabel?,
  cancelLabel? }` opens the kit's `useConfirmAction` dialog, centred on
  phones too (`mobileSheet: false`), danger-toned for a `danger` action.
  `action` is emitted only once it is confirmed; Cancel, Esc and the mask
  emit nothing. The viewer brings its own dialog provider, so it needs none
  from the application. Recompute `actions` (and their confirm text) from
  the current item: the viewer reads them when the button is pressed.
- **Info:** the title, the meta lines and the description come from the
  item, and the `info` slot (`{ item, index }`) adds the application's part
  under them: plain kit components (`ToneChip`, `RouterLink`, `SoftButton`)
  fit the 300px panel and the phone's column without application CSS. The
  slot gets the item on screen, so it swaps with the image; an application
  that loads details per item keeps showing the previous ones until the
  next have loaded (no spinner in place of the panel).
- **Originals:** `originals="zoom"` (the default) loads `originalUrl` only
  once the photo is zoomed in, for the photo on screen only, and holds it
  only while it is shown; familyinator's originals (up to 25 MB) stay out of
  memory and out of the image cache until then. `originals="open"` loads it
  as soon as the photo is shown (`PhotoGallery`, whose preview is the 480px
  thumbnail). Neighbours are preloaded by their previews, never by their
  originals. Through `images` (`createAuthedImages`) the previews come from
  the cached object URLs and the original is a `useOwnedObjectUrl`.
- **`info-key`:** where the panel's open/closed choice is remembered
  (`useStoredChoice`); `inator.photo-viewer.info` by default, shared by every
  viewer of an application unless it passes its own.

`PhotoBackdrop` is deprecated and draws nothing since 1.51.0: the blurred
copy it put behind a whole photo showed as a grey smudge round a cut-out.
It stays exported so a template that places it builds; drop it.

familyinator's `MediaViewer` maps onto it like this:

| `MediaViewer` (ModalCard + `ZoomImage`) | `PhotoViewer` |
| --- | --- |
| `ids` + `index` model, a `mediaItem` request per id | `items` built from the gallery's list (id, `preview_url` → `previewUrl`, `thumbnail_url` → `thumbnailUrl`, `file_url` → `originalUrl`, title); the record request stays in the app and feeds the `info` slot and `meta` |
| title, subtitle `kind · date · place` | `title`, `meta: ['Photo · 14 Jun 1987 · Dibrova']` |
| "now …", description, link chips with unlink ×, delete consequences | `meta` line `now …`, `description`, the chips in the `info` slot |
| Edit, Link to…, Set as / Change portrait, Remove portrait, Download, Delete | `actions` (icons `CreateOutline`, `LinkOutline`, `PersonCircleOutline`, `DownloadOutline`, `TrashOutline`, `tone: 'danger'`); Delete's `confirm.text` is `deleteConsequences(record)`; `hidden` for what a viewer of the workspace may not do |
| the two-tap Delete | the centred confirmation |
| `ZoomImage` (zoom buttons over the photo's corner) | the zoom pill in the top bar; `ZoomImage` can go |
| the original once zoomed past 1.4× | `originals="zoom"` (the default) |
| the document placeholder with a Download button | an item without `previewUrl` (`placeholder: 'PDF'`), Download in the actions |
| `MediaEditDrawer`, `MediaLinkDrawer` | opened by the app from `@action`, rendered next to the viewer; they open above it |
| `busy`, `failure` | `busy`, `action-error` |

## 10. Context actions, confirmations, and responsive detail surfaces

Use `ActionMenu` for contextual dropdowns on any viewport. It owns the default
ellipsis trigger, placement, accessibility label, and generic option contract:

```vue
<ActionMenu :options="actions" aria-label="Record actions" @select="runAction" />
```

For a programmatically controlled menu, set `trigger="manual"` and bind
`v-model:show`. Other triggers continue to update the same model internally.

`MobileActionMenu` was removed in 0.2.9. Import `ActionMenu` directly; it owns
the same responsive trigger behavior and supports controlled `v-model:show`.

Use `BatchRunner` for list-wide actions that operate on selected rows. It owns
the selection count, action picker, explicit Run/Cancel step, progress and
result helpers, and the select-by-login modal. Its action picker deliberately
reuses the same native `NSelect` and shared filter-control surface as inline
application filters instead of defining a competing select theme. The owning
table controls its header checkbox. For remote pagination, expose a server-aware
`Select all matching` action through the `selection-actions` slot only after
all currently loaded rows are selected; do not imply that loaded rows are the
whole result set. Pass `resolve-by-login` when pasted logins must resolve
against remote pages instead of only the supplied `items`. Keep the two-step
`NSelect`-then-Run interaction for destructive actions; do not turn it into an
immediate contextual menu. Set `show-log-action` only when the consumer handles
the `show-log` event.

`BatchActionBar` is the lighter selection bar: a count, Select All / Copy
Logins / Clear helpers, and the page's own buttons in its default slot. By
default it appears with the first selected row. Set `persistent` to keep it
on the page as a card with "0 selected" (the same card as `BatchRunner`'s
toolbar): helpers that need a selection are disabled instead of hidden, so
selecting rows adds no element and moves nothing below the bar. Disable the
slot's own buttons at zero from the slot's `selected` prop. `helpers` picks
which built-in helpers a persistent bar shows (`['clear']` for a list
without logins):

```vue
<BatchActionBar v-model:selected="selectedIds" :items="rows" persistent :helpers="['clear']">
  <template #default="{ selected }">
    <SoftButton tone="danger" :disabled="!selected.length" @click="remove">Delete</SoftButton>
  </template>
</BatchActionBar>
```

Use `useConfirmAction` instead of `window.confirm` or app-local Naive dialog
boilerplate. It resolves exactly once for confirm, cancel, close, and backdrop:

```ts
const confirmAction = useConfirmAction()

if (await confirmAction({
  title: 'Delete record?',
  content: 'This action cannot be undone.',
  confirmLabel: 'Delete',
  tone: 'danger',
})) await removeRecord()
```

Use `ResponsiveDrawer` for a detail panel that becomes a mobile bottom sheet.
`placement="auto"` means right on desktop and bottom at the canonical mobile
breakpoint. The component owns layer/surface/header/close behavior, safe-area
insets, scrolling, animation through Naive UI, and swipe-down close for bottom
placement. The app owns title/subtitle values and body/footer content.
Set `height-preset="viewport"` for scrollable sheets so long bodies scroll
inside a definite viewport-bounded height. The default `content` preset keeps
auto-height behavior; an explicit `height` always wins.

Use `InteractiveRow` when a full row activates one action while contextual
buttons remain separate siblings. It owns button semantics, divider,
hover/focus hit area, action reveal, a 12px inline inset (the card padding as a
direct row of a flush `PageCard`, below), indentation, and mobile action
policy. Leading icons and trailing values share the same
edge inset; tree indentation is added after that base inset. Domain layout
stays in the leading/content/trailing/action slots. The leading slot centres
its avatar or icon on the row's content; put one element there.

A row that opens a page takes `to` (a router location) instead of an
`activate` handler that pushes the route. The row's main part is then an
`<a href>`: a plain click navigates in the application, while Ctrl/Cmd/Shift/
Alt+click, a middle click and a phone's long-press menu are the browser's (a
new tab, a window, a download) as on any link, and hovering shows the
address. `activate` is still emitted for the plain click only, before the
navigation; a listener
that calls `preventDefault()` keeps the page and does something else (select
a person on a canvas) while the modified clicks still open the link. The link
has one name (`aria-label`, else its text), and the `actions` slot stays
outside it, so put no buttons or links in the leading, default or trailing
slots. A `disabled` row with `to` keeps `role="link"` with
`aria-disabled="true"` and no `href`.

```vue
<InteractiveRow v-for="person in people" :key="person.id" :to="`/person/${person.id}`">
  <template #leading><Avatar :person="person" /></template>
  {{ person.name }}
  <template #actions><SoftButton icon-only aria-label="Edit" @click="edit(person)" /></template>
</InteractiveRow>
```

A list of rows goes straight into a `PageCard flush`, each row a direct child
of the card. There the inset is the card's own padding
(`--inator-page-card-padding`, 20px, 16px on mobile) instead of 12px, so row
content lines up with the padded cards above and below the list. Do not wrap
the rows in another element or override the inset per row; a row anywhere
else keeps 12px. A flush card whose own header sits at another inset sets
`--inator-page-card-padding` on that card, and its rows follow.

### Popups on phones: bottom sheets

Below `INATOR_MOBILE_BREAKPOINT` (767px) every kit popup opens as a bottom
sheet: `ModalCard` (and every kit dialog built on it: password change,
tokens, invites, `BatchRunner`'s select-by-login), the `useConfirmAction`
dialog, `FilterPopover` and `ActionMenu`. Desktop is unchanged.

- `ModalCard` spans the width, rests on the bottom edge with rounded top
  corners, and grows with its content up to 92dvh; its body scrolls and its
  `footer` slot stays below the body with full-width buttons and the bottom
  safe-area inset. Its grab handle and a downward swipe close it, except
  while `busy` and when `closable` or `mask-closable` is off (a swipe is a
  dismissal, like a backdrop tap).
- The `useConfirmAction` dialog is a compact sheet: title, text, and the two
  buttons stacked at full width, confirm above Cancel.
- `FilterPopover` opens its fields in a sheet titled by `label`, with Reset
  (`reset-label`) and Done (`done-label`) at the bottom.
- `ActionMenu` opens an action sheet: one 52px row per option (groups and
  submenus become a heading over their options, dividers a rule), then a
  Cancel row (`cancel-label`). The sheet is named by `aria-label`.
- Behind a sheet the page is dimmed more and lightly blurred.
- The sheets stay dialogs: `role="dialog"`, `aria-modal`, named by their
  title, focus moves in and returns to the control that opened them, Escape
  closes them.

Opt out per instance where a popup must stay centred (or a popover):
`<ModalCard :mobile-sheet="false">`, `<FilterPopover :mobile-sheet="false">`,
`<ActionMenu :mobile-sheet="false">`, `confirmAction({ ..., mobileSheet: false })`.

**On-screen keyboard.** `useKeyboardInset(element, active)` keeps a sheet
above the keyboard: it reads the VisualViewport API and writes
`--inator-keyboard-inset` and `--inator-visual-viewport-height` on the sheet,
and scrolls the focused text field (input, textarea, select, contenteditable)
into view inside it; a focused container, such as a form a drawer focuses on
open, leaves the sheet's scroll alone. `ModalCard` and bottom
`ResponsiveDrawer`s use it; a hand-built sheet can too. iOS Safari needs
nothing else. For Android Chrome add `interactive-widget=resizes-content`
to the viewport meta, so the page itself shrinks above the keyboard:

```html
<meta name="viewport" content="width=device-width, initial-scale=1, viewport-fit=cover, interactive-widget=resizes-content">
```

Keyboard-only hints ("esc to close") go in a v2 `KeyboardHint`
(`<KeyboardHint><kbd>Esc</kbd> close</KeyboardHint>`, 3.2.0): it is hidden
on touch screens without a mouse. The base class `.inator-keyboard-hint`
did the same and is deprecated (removed in the next major).

## 11. Grouped histories and ranked breakdowns

Use `DateGroupHeader` for repeated activity/date sections. It owns heading,
count/meta, action placement, optional sticky behavior, and compact layout. The
app keeps grouping and domain totals; the day's title comes from the kit's
`formatDayHeading` (or `formatDate`), so it follows the user's date format
([app-runtime.md](app-runtime.md#dates-and-times)):

```vue
<DateGroupHeader :title="formatDayHeading(group.day)" :count="group.items.length">
  <template #actions>{{ formatMoney(group.total) }}</template>
</DateGroupHeader>
```

Use `RankedBarRow` for category/ranking breakdowns. Pass raw finite numeric
`value`/`max`; keep formatted amount, label lookup, icon, and semantic color in
slots/props. The primitive owns bar geometry, clamping, progress semantics, and
mobile layout.

## 12. Page actions and responsive behavior

- Put `ResponsivePageAction` in `PageHeader` when one action should render as an
  inline desktop button and a compact-screen FAB.
- Use separate `ActionButton` / `FloatingActionButton` only when their behavior differs.
- Set `floating-compact` when the page scrolls inside a fixed internal viewport
  (for example, a virtual list), so the FAB stays icon-only instead of waiting
  for outer-page scroll. Always provide an icon for a forced-compact FAB.
- Hide the FAB while its modal is open and preserve the action's disabled state.
- Keep contextual actions (row actions, Asset/Trade, section add buttons) near
  their content instead of moving every action into the FAB.
- Import `INATOR_MOBILE_BREAKPOINT` when JavaScript must match shared responsive
  behavior. The canonical breakpoint is `767px`; do not introduce `760px` media
  queries or duplicate the number in TypeScript.
- Do not recreate shared mobile drawer, header, or page-gutter breakpoints.

### Actions that open another page

An action that goes to another page ("See all", "View profile", "Back to
library") is a link, not a button: give `SoftButton` or `ActionButton` a `to`
(a vue-router `RouteLocationRaw`) instead of an `@click` that pushes a route.

```vue
<SoftButton size="tiny" :to="{ name: 'library', params: { user: username } }">
  View library
</SoftButton>
```

With `to` the component renders `<a href>` through `RouterLink`, so middle
click, "open in new tab" and a screen reader's "link" work, and the link to the
current page carries `aria-current="page"`. Sizes, tones, variants, the icon
slot, hover and the focus ring stay the button's. A plain click navigates in
the application and still emits `click`; a listener that calls
`preventDefault()` keeps it from navigating. While `disabled` or `loading` the
link has no `href` (`role="link"`, `aria-disabled="true"`, out of the tab
order) and a click does nothing. `html-type` applies to buttons only. Do not
style a `router-link` like a button (`text-brand hover:underline` plus an
arrow) for these actions; keep plain links for links inside sentences, titles
and rows.

Use `LoadingState` as the content of a card for standard initial loading. It
deliberately does not own the card, retry/error state, or data lifecycle. Use
`.inator-tertiary-link` for quiet navigation while keeping consumer font size
and spacing local.

### Glass surfaces over a canvas

`.inator-glass` is a translucent, blurred surface for chrome that floats over a
full-bleed canvas or map: cheatinator3000's radar, familyinator3000's tree. Put
it on toolbar buttons, a floating legend, a side or bottom panel over the
canvas. Never use it for page cards, forms or popups: over a plain page there
is nothing to see through it, and a popup must read the same everywhere.

```vue
<button type="button" class="tree-tool inator-glass">View</button>
<aside class="person-panel inator-glass">…</aside>
```

The class sets the border, background, shadow and backdrop filter, so the
element's own rules keep only geometry (size, padding, radius). A `button` or
`a` with the class takes the strong border on hover and 6 points more of the
surface (at most 100 %). Hover fills apply only with a mouse
(`(hover: hover) and (pointer: fine)`, as on the kit's buttons), so a tap on a
phone leaves none behind. `.inator-glass-control` is a control inside a glass
surface (a segment, a toggle): a faint fill and the glass border, a brand fill
on hover, and the pressed fill when `aria-pressed="true"`. Do not outweigh the
classes with extra specificity or `!important`.

| Token | Default | Meaning |
| --- | --- | --- |
| `--inator-glass-mix` | `88%` | How much of `--color-surface-1` stays opaque |
| `--inator-glass-filter` | `blur(16px)` | The backdrop filter |
| `--inator-glass-border` | brand 14 % into `--color-border` | The border |
| `--inator-glass-border-strong` | brand 30 % into `--color-border` | The border on hover |
| `--inator-glass-shadow` | `0 0 16px -5px rgba(0, 0, 0, .5)` | The shadow |
| `--inator-glass-control-background` | `rgba(255, 255, 255, .035)` | A glass control at rest |
| `--inator-glass-control-background-hover` | brand 10 % | A hovered glass control |
| `--inator-glass-control-background-pressed` | brand 13 % | A pressed glass control |

The brand is `--color-brand`, which `AppScaffold` sets from the theme; without
it the tint falls back to the muted text colour.

The background and the filter are computed on each surface from
`--inator-glass-mix` and `--inator-glass-filter`, so a page sets those two on a
container and every glass surface inside follows, hover included.
familyinator3000's tree, where the dark canvas hardly shows through 88 %:

```css
.tree-page {
  --inator-glass-mix: 55%;
  --inator-glass-filter: blur(20px) saturate(160%);
}
```

The kit's `PhotoViewer` sets the same two on its root.

Legibility: below about 50 %, what is under the glass starts to compete with
the text on it. Stay at 50 % or more for surfaces that carry text, and check
the muted text over the lightest thing that can be under it: over a white
photo the viewer's bar and info need 75 % for 4.5:1.

Phones: the backdrop is filtered again on every frame while the canvas pans
under it. If a large panel stutters on a phone, drop the filter there
(`--inator-glass-filter: none` on that panel, or in a phone media query) and
keep the translucent fill.

### Floating panel over a canvas

`FloatingPanel` (1.7.0) is a non-modal glass window over a full-bleed canvas
or map: a settings or inspector window that leaves the canvas around it in
view, where a change shows at once (familyinator3000's tree View, from
cheatinator3000's radar preferences). It is not a form container: a form that
is saved or cancelled stays in `ModalCard`, and a page's own settings stay on
the page.

It is one window at a time, opened by one button: it opens centred, keeps no
position, sits at one fixed layer and closes on a press outside it. A stack of
persistent windows that the page positions and raises (cheatinator's player
windows) is not what it is for: two open `FloatingPanel`s close each other.

```vue
<FloatingPanel
  v-model:show="viewOpen"
  title="Tree view"
  subtitle="Changes apply at once and stay as your view of this archive."
  :surface="pageElement"
  :width="680"
>
  <TreeViewFields />
  <template v-if="isMobile" #footer>
    <ModalFooter><ActionButton @click="viewOpen = false">Done</ActionButton></ModalFooter>
  </template>
</FloatingPanel>
```

| Prop | Default | Meaning |
| --- | --- | --- |
| `show` (`v-model:show`) | `false` | Open or closed |
| `title` | — | The window's name: its heading and its accessible name |
| `subtitle` | `''` | One muted line under the title |
| `width` | `560` | The most it takes; it shrinks to the surface's width − 24 |
| `surface` | the viewport | The element whose box it centres on and stays inside |
| `closeLabel` | `Close <title>` | The × button's label |
| `phone` | `'sheet'` | Below the mobile breakpoint: `'sheet'` or `'window'` |

Slots: the body (default) and `footer`. The header holds the title, the
subtitle and a ×; the body scrolls once the content is taller than the
surface's height − 24, and the header and the footer stay put.

- **Opening.** It opens centred on the surface, every time: no position is
  remembered. Focus moves to its ×, and comes back to the element that had it
  when it opened.
- **Moving.** The header drags it with the pointer. Its title is also a
  keyboard handle (`role="button"`, "drag handle") that moves it with the
  arrow keys while it has focus (Shift for longer steps); its label is "Move
  <title> window. Use arrow keys to move." It stays 12 px inside the surface
  while dragged and when the surface or the window resizes.
- **Closing.** Escape and × close it. So does a pointerdown outside it, with
  two exceptions. The layers that its own content opens (select menus,
  dropdowns, popovers, tooltips, date pickers, which naive-ui teleports out of
  the window) count as inside: the kit points naive-ui at a layer host of the
  window, so a `FormSelect` inside needs no `:to`. The button that opened it
  (or any `aria-haspopup="dialog"` button with `aria-expanded="true"`) counts
  as neither, so its own toggle closes it instead of reopening it. A modal,
  confirm dialog or drawer opened from the window's content is not outside
  either: presses and Escape inside it are its own, and the window stays
  open under it. Escape with one of the menus open closes the menu only. After a pointerdown
  outside, focus goes back to the opener unless the pointer put it on another
  control.
- **Accessibility and motion.** `role="dialog"` named by the title, without
  `aria-modal`: the page behind stays usable. Under `prefers-reduced-motion`
  it opens and closes without a transition.
- **Phones.** Below the mobile breakpoint, `phone: 'sheet'` renders the
  kit's bottom sheet (`ResponsiveDrawer`) with the same title, subtitle, body
  and footer, and a body that scrolls (the subtitle wraps, as in the
  window), so an application needs one component for both widths, as with
  `ModalCard`. Give the sheet a Done footer there. `phone: 'window'` keeps
  the floating window on a phone.
- **Glass.** The window is an `.inator-glass` surface teleported to `<body>`,
  so it takes the kit's 88 % mix, legible over a busy canvas, and not a mix
  that the page sets on its canvas container. To give it another mix, set the
  tokens on the window itself through a class:

  ```vue
  <FloatingPanel class="radar-preferences" … />
  ```

  ```css
  .radar-preferences { --inator-glass-mix: 72%; }
  ```

  It sits at `z-index: 1800`, under naive-ui's layers and modals (2000 and
  up), so the menus it opens and a modal opened from it come above it.

## 13. Settings, auth, and transport

Immediately after `PageHeader`, the first three Settings content blocks must
be, in this exact order:

1. `AccountSettingsCard` with its default `Signed in as` caption;
2. `TokenList` with its default `API tokens` title and shared subtitle;
3. `InviteList` with its default `Invites` title and shared subtitle.

Do not insert app-specific blocks between them, reorder them, or override their
caption, title, or subtitle. App-owned `SettingsSection` blocks come after these
three shared blocks. From `/v2` the three are the same names (or
`TokenSettingsPanel` / `InviteSettingsPanel` for the whole lifecycle), in the
same order.

Use the shared token/invite create, reveal, and revoke modals. Keep backend
permissions in the app; the `/tokens` and `/invites` calls come from
`createKitRoutes`, and only routes of the application's own (token scopes)
stay in its client.

The root `TokenList` and `InviteList` own their responsive table behavior,
including early column collapse below `1180px`; on mobile they become compact
identity rows: name/note plus the token suffix or invite code, followed by
status and the shared action menu. The `/v2` lists are a card of `Row`s with no
table at any width: the name and its chip on one line, "last used · created"
(or "created · expires") under them, the status chip at the row's end and the
⋮ menu, shown on hover and always without a fine pointer that hovers (a touch
screen, a stylus); the token list's
`#extraColumn` is a line of the row. Do not add app-local overflow rules,
column hiding, or action-button breakpoints around either.

During migration, remove stale product-name, workspace, and implementation-
detail overrides instead of preserving slightly different copy in every app.

Use `AuthPageTemplate`, `SignInForm`, and `SignUpForm` for public auth pages.
Unlike ordinary authenticated page headers, auth cards should include a clear
action headline, a useful product-specific tagline, and an explicit alternate
action (`Create account` or `Sign in`). Keep the eyebrow optional unless it
communicates a real tenant, environment, invite, or security boundary.
Use `createApiClient` and `createWorkspaceStore` for shared token refresh,
15-second session deadlines, error normalization, and workspace headers.
Install `createRequestScope` on the client, add only application-specific
public/system paths, and delete local path classifiers, session-timeout fetch
wrappers, and copied `requestFailureMessage`/status predicates. A `401`
invalidates authentication; a `403` is authorization failure and must preserve
credentials. See [settings.md](settings.md), [branding.md](branding.md), and
[api-client.md](api-client.md).

Use `createAuthStoreController` only where the session/workspace lifecycle
matches. The established `AuthStoreMessages`, `AuthStoreControllerOptions`, and
`AuthStoreController` contracts remain revoke-capable: they require the
revoke-all endpoint/message and expose `logoutEverywhere`; the factory's
`AuthStoreControllerWithRevoke` subtype adds the `true` capability marker. A
backend without that endpoint uses the separately named `AuthStoreControllerWithoutRevokeOptions`
and `AuthStoreControllerWithoutRevoke` contracts. Capability-driven adapters
can use the corresponding `AuthStoreControllerCapability*` union types and
check `canLogoutEverywhere`. Never substitute ordinary logout for revoke-all.
App-specific account/workspace binding belongs in `onUserApplied` and, for a
switch to another workspace, `onWorkspaceSwitched`; a bounded
flush that must still have valid credentials belongs in `beforeLogout`.

Use `useAuthPageController` to remove public-page request generations and
branching without moving the router or product behavior into ui-kit. It owns
loading/error state, saved-session retry availability, first-value invite query
normalization, and the `authenticated` / `created-unverified` / `rejected` /
`failed` / `stale` outcomes. Inject endpoint closures, navigation callbacks,
error mapping, warning/error toasts, and product copy from the application.
Only endpoint request failures pass through `mapError` and `onError`. Injected
navigation/toast callback failures propagate to the caller and are not
reclassified as authentication failures; loading state still settles.

`SignInPage` and `SignUpPage` are the whole login and register views on top
of these: replace an application's `LoginView` / `RegisterView` with one of
them and the store's calls. Attributes other than their props (`tagline`,
…) go to `AuthPageTemplate`; the `brand`, `background` and `footer` slots pass
through. The `background` slot holds the app's own backdrop art in the kit's
`AuthBackdrop` frame (branding.md, "The backdrop"); the `backdrop` attribute
with a kit variant is deprecated since 1.14.0.

From `/v2` the pages and their parts have the same names (`docs/v2.md`,
Status): `tagline` is `description` and `headline` is `title`; there is no
`backdrop` and no `variant` (an application on a kit art draws its own in
`#background` first); `#brand`, `submit-label`, `show-email` and the other
props no application passed are gone; `FloatingField` is a `Field` with
`floating` around a `TextInput` (1.42.0); `AuthLayout` and `AuthCard` have
no v2 twin. `useAuthPageController`, `signInError`,
`registrationError` and `safeNextPath` are the same functions from either
entry.

```vue
<!-- views/auth/LoginView.vue -->
<SignInPage
  logo-name="Health"
  tagline="Your health overview is waiting."
  :login="({ username, password }) => auth.login(username, password)"
  :retry-session="auth.retrySession"
  :session-error="auth.sessionError"
  :has-credentials="hasCredentials"
  register-path="/register"
>
  <template #background>
    <AuthBackdrop art="trace"><HealthBackdropArt /></AuthBackdrop>
  </template>
</SignInPage>

<!-- views/auth/RegisterView.vue -->
<SignUpPage
  logo-name="Health"
  :register="({ invite, username, email, password }) =>
    auth.register({ username, password, invite_code: invite, email: email || undefined })"
  :session-error="auth.sessionError"
  invite-hint="Paste the invite code from this instance admin."
>
  <template #background>
    <AuthBackdrop art="trace"><HealthBackdropArt /></AuthBackdrop>
  </template>
</SignUpPage>
```

`SignInPage` opens `safeNextPath(?next=)` (or `home-path`) after a sign-in,
marks the password for bad credentials and shows any other failure in the
form (`signInError`), shows the store's `session-error` at first and after a
rejected sign-in, and offers **Retry saved session** while that error is set
and `has-credentials()` is true. `register-path` adds "no account? use an
invite". `SignUpPage` fills the invite from `?invite=`, opens `home-path` when
the new account is signed in, and otherwise `login-path?next=<home-path>` with
`created-message` as a notice; its failures go through `registrationError`. It
links "already have one? sign in" to `login-path`. The notice is a v2 warning
toast (`useToast` from `@inator3000/ui-kit/v2`), shown by the `Toaster` that
`AppScaffold` renders on its public branch; an application on no scaffold
mounts one `Toaster` at its root, outside any branch that hides its public
pages. Neither page needs a `NMessageProvider`.

Use `signInError` and `registrationError` from `@inator3000/ui-kit/api` as
`mapError` for `SignInForm` and `SignUpForm`. They read the error codes of
inator-backend-kit ≥ 0.23 (`invalid_credentials`, `username_taken`,
`username_or_email_taken`, `username_invalid`, `password_policy_violation`,
`invite_code_invalid`, the three `*_rate_limited` / `invite_failures_exhausted`
429s) and return the forms' field codes (`'wrong-password'`, `'username-taken'`,
`'bad-invite'`, `'weak-password'`), a wait taken from `Retry-After`, or the
server's own message; a 5xx, timeout or network failure gets
`requestFailureMessage` copy, never a wrong-password mark. Against an older
backend, a plain 401 is still a wrong password and its three fixed registration
texts still mark their field; every other text is shown as it is. Delete
app-local mappers that look for words like `username` in the message: a
one-letter username is not "already taken".

```ts
await authenticate(() => auth.login(username, password), {
  onAuthenticated,
  mapError: error => signInError(error),
})
await register(() => auth.register(payload), {
  onAuthenticated,
  mapError: error => registrationError(error),
})
```

## 14. What remains application-owned

Do not extract a component merely because two files contain a `<div>` or a
grid. Keep these local unless their behavior and contract genuinely match:

- domain cards and charts;
- endpoint types and API methods;
- business validation and permissions;
- domain-specific modal bodies;
- inner table/list row geometry;
- empty-state copy, icons, and recovery actions;
- domain status-to-tone/icon mappings and business labels;
- metric values, formatting, calculations, and chart meaning;
- brand palette and app-specific status semantics.

Auth-store factories should only be shared after their bootstrap, registration,
logout, refresh, and workspace contracts are identical. The optional revoke-all
capability is the bounded exception; similar-looking stores with other lifecycle
differences are not yet a safe shared primitive.

## 15. Migration checklist

- [ ] Pin an exact ui-kit snapshot and commit the lockfile.
- [ ] Import `@inator3000/ui-kit/style.css` once.
- [ ] Replace provider/layout/logo/footer duplication with `AppScaffold`.
- [ ] Replace hand-written theme overrides with `createInatorTheme`.
- [ ] Use `PageShell` on every authenticated route.
- [ ] Remove per-view max-width, outer gutter, and top-padding CSS.
- [ ] Use `PageHeader` for page title/actions; omit eyebrow/subtitle unless it
      adds non-duplicated, changing, or actionable context.
- [ ] Treat public auth cards as the documented exception: provide useful
      headline/tagline/action copy through `AuthPageTemplate`.
- [ ] Replace login/register request counters with `useAuthPageController`;
      keep endpoint payloads, navigation, copy, toasts, and error mapping local.
- [ ] Use `DashboardHeader` for the authenticated root dashboard greeting,
      local date, and ISO week.
- [ ] Use `PageCard` / `.inator-page-card` for every outer page card.
- [ ] Use `SectionHeader` / `.inator-section-header` for shared card headings.
- [ ] Use `--inator-page-section-gap` for nested page-level stacks.
- [ ] Use `--inator-page-card-radius` for outer surfaces that remain custom.
- [ ] Replace duplicated modal base CSS with shared modal primitives/classes.
- [ ] Move standard modal context into `#subtitle` and actions into `#footer`.
- [ ] Wrap modal mutations with `useAsyncAction` and bind `pending` to
      `busy` (`Modal` from `/v2` for a dialog without naive popovers in it,
      else `ModalCard`) plus action buttons.
- [ ] Replace local field wrappers with `Field` (`/v2`) or `FormField` where
      contracts match.
- [ ] Replace repeated field-stack grids with `FormStack` / `FormGrid` (`/v2`)
      or the root `FormStack`.
- [ ] Replace repeated warning/retry surfaces with `InlineNotice`.
- [ ] Replace repeated real KPI wrappers with `MetricGrid` / `MetricCard`; do
      not turn static feature or implementation copy into metrics.
- [ ] Replace local empty surfaces, chip shapes, avatars, and sparklines with
      `EmptyState`, `ToneChip`, `EntityAvatar`, and `Sparkline`.
- [ ] Replace contextual dropdowns with `ActionMenu`; remove legacy
      `MobileActionMenu` imports before pinning 0.2.9.
- [ ] Replace `window.confirm`/dialog boilerplate with `useConfirmAction`.
- [ ] Replace hand-built bottom sheets with `ResponsiveDrawer`.
- [ ] Replace repeated history/ranking presentation with `DateGroupHeader` and
      `RankedBarRow` where the contracts match.
- [ ] Standardize shared mobile CSS/JS behavior on `767px` and
      `INATOR_MOBILE_BREAKPOINT`.
- [ ] Use `TokenSettingsPanel` / `InviteSettingsPanel` for the standard
      credential lifecycle (from `/v2`: the same names); keep endpoint adapters,
      permissions, and the toasts after create and revoke local (the v2 lists'
      and reveals' copies toast themselves: drop a local "copied" toast).
- [ ] Install `createRequestScope` on `createApiClient`; keep only app-specific
      public/workspace-free additions in the consumer.
- [ ] Remove local `fetchWithSessionTimeout`; rely on the client's default 15s
      `/auth/me` and refresh deadline.
- [ ] Replace copied API status/message helpers with shared classifiers and
      `requestFailureMessage`; never classify `403` as invalid credentials.
- [ ] Keep the first Settings blocks exactly `Signed in as` → `API tokens` → `Invites`.
- [ ] An app that offers the date-format preference puts the root
      `DateTimeFormatSettings` directly after `Invites` (after `API tokens`
      where it has no invites), before its own blocks. It is optional: no
      application renders it today, and `/v2` has no twin, so a v2 Settings
      page omits it.
- [ ] Write dates with the kit's `formatDate`, `formatTime`, `formatDateTime`,
      `formatMonth` and `formatDayHeading` instead of local
      `Intl.DateTimeFormat(undefined, …)` / `toLocale*String` helpers, so the
      user's date and time format reaches them; keep `YYYY-MM-DD` days as days.
- [ ] Put `PasswordChangeButton` with `usePasswordChange({ api })` and
      `:username="auth.user.username"` in `AccountSettingsCard`'s `actions`
      (from `/v2`: the same names; the composable is exported from both
      entries), before the sign-out action, once the backend is on backend kit 0.3.0,
      which serves `POST /auth/password`. If `.ci/smoke.json` declares
      `api.tagged_operations`, add `"POST /api/auth/password"` to its `auth`
      list; a file without `tagged_operations` needs no entry.
- [ ] Remove shared account/token/invite caption, title, and subtitle overrides.
- [ ] Remove dead local components and legacy CSS selectors.
- [ ] Run typecheck, production build, tests, production dependency audit, and
      `git diff --check`.
- [ ] Search for legacy wrapper/modal/card selectors before committing.
- [ ] Smoke-test root, Settings, representative deep routes, health/version,
      and confirm the deployed CSS contains the shared tokens/classes.

Suggested residue search (adapt names for the source app):

```bash
rg -n 'app-page|app-shell|local-modal-card|local-modal-actions|local-section-head|modal-fields|refresh-warning|settings-warning' src
```

## 16. Documentation rule for future extractions

When a new pattern moves into ui-kit:

1. export and test the primitive;
2. document ownership and usage here;
3. add or update the focused guide when the API needs more detail;
4. migrate at least two real consumers before treating the pattern as stable;
5. record what must remain app-owned;
6. publish a snapshot, pin it exactly, and verify deployed consumers.

This guide should describe the current target architecture, not a changelog of
temporary migration steps.
