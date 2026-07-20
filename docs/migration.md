# Inator frontend migration guide

This is the canonical playbook for moving an existing Inator frontend onto
`@inator/ui-kit`. It documents the patterns already shared by Moneyinator and
Healthinator and should be updated whenever another cross-application primitive
is extracted.

The goal is not to make every application visually identical. ui-kit owns the
application shell, geometry, common interaction patterns, and reusable account
flows. Each app keeps its brand colors, domain components, data contracts, and
purpose-specific internal layouts.

## 1. Pin and import the package

Use an exact immutable snapshot, not `latest`, `dev`, `^`, or `~`:

```bash
npm install --save-exact @inator/ui-kit@0.2.0-dev.YYYYMMDDHHMMSS
```

Commit both `package.json` and the lockfile. Import the shared stylesheet once,
normally in `App.vue` or the frontend entry point:

```ts
import '@inator/ui-kit/style.css'
```

Do not copy compiled ui-kit CSS into the app.

## 2. Shared ownership map

| Concern | Shared API | Application responsibility |
| --- | --- | --- |
| Provider/layout shell | `AppScaffold` | auth state, routes, navigation handlers |
| Sidebar/drawer | `AppLayout` | use directly only for exceptional shells |
| Brand/theme | `InatorLogo`, `BrandFooter`, `createInatorTheme` | brand colors and app name |
| Auth pages | `AuthPageTemplate`, `SignInForm`, `SignUpForm` | API calls, copy, invite rules |
| Page geometry | `PageShell` | bottom clearance value and optional content class |
| Page heading | `PageHeader` | title, subtitle, page actions |
| Search filters | `FilterToolbar`, `FilterField`, `FilterPopover` | domain values, options and filter state |
| Outer page surface | `PageCard` / `.inator-page-card` | domain content and internal layout |
| Card heading | `SectionHeader` / `.inator-section-header` | section title, hint, actions |
| Mobile primary action | `FloatingActionButton` | action semantics and modal state |
| Standard modal | `ModalCard` / `.inator-modal-card` | form state and submission |
| Custom modal surface | `.inator-modal-surface` | custom header/body structure only |
| Modal actions | `ModalFooter` / `.inator-modal-footer` | buttons and destructive actions |
| Form label/error | `FormField` | control, validation state, domain help |
| Settings account/sections | `AccountSettingsCard`, `SettingsSection`, `SettingsRow` | domain settings |
| Tokens/invites | `TokenList`, `InviteList` and their modals | API methods and permissions |
| Transport/session | `createApiClient`, `createWorkspaceStore` | endpoint types and domain methods |

Component form is preferred for new markup. Global utility classes exist for
large existing templates where wrapping everything in a component would add
noise without changing behavior.

## 3. Application shell and theme

Replace the repeated Naive UI provider chain, `AppLayout`, logo, and footer
markup with `AppScaffold`:

```vue
<script setup lang="ts">
import { AppScaffold, createInatorTheme } from '@inator/ui-kit'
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

Keep `createInatorTheme` inputs in the app. Do not duplicate a complete Naive
UI `GlobalThemeOverrides` object unless the app has a real component-specific
override beyond shared brand/status colors.

Long selects inside `ModalCard` or `.inator-modal-surface` are capped to 5.5
visible options and scroll inside their menu. Keep the default Naive UI
teleport target and automatic top/bottom placement; do not add app-local menu
height, `to="body"`, or modal overflow workarounds. Selects outside modals keep
the standard menu height. Modal inputs and closed select controls also share
the same moderately contrasted surface, inset boundary and placeholder tone;
disabled controls are deliberately darker. Do not add local control-surface or
select-background overrides.

For a single-value select whose visible value is always short all-caps text
(for example, `USD` or `USDT`), add
`.inator-modal-select--optical-uppercase` to the `NSelect`. It applies an
opt-in optical baseline correction inside modal
surfaces without moving ordinary mixed-case select labels. Override
`--inator-modal-select-uppercase-offset-y` only when a different shared font
has been measured; do not shift every select globally.

Pass `menu-expanded-keys` through `AppScaffold` when an application has menu
groups that must stay expanded. Do not fall back to a local `AppLayout` wrapper
for this standard navigation case.

For an authenticated route that owns its complete mobile viewport (for example,
a live workout or media controller), pass `:focus-mode="true"`. On mobile this
removes the global header, drawer, page padding, pull-to-refresh, and page scroll,
and renders the route in a safe-area-aware `100dvh` frame. Desktop navigation and
layout remain unchanged; compact landscape viewports use the focus frame. The route must own its internal layout and any local
overflow; destructive controls must not depend on swipe gestures.

## 4. Every authenticated route uses `PageShell`

Remove local wrappers such as `money-page`, `money-page-shell`, `health-page`,
`health-shell`, per-view `max-width`, and responsive outer padding.

```vue
<PageShell :padding-bottom="96" content-class="documents-page">
  <PageHeader title="Documents" subtitle="Stored health records." />
  <PageCard>...</PageCard>
</PageShell>
```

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
with local `margin-top` utilities. Default card padding is responsive; keep the
numeric `padding` prop only for compatibility with existing deliberate
exceptions, not as a per-page density control.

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

- `.inator-page-card--flush` removes card padding;
- `.inator-page-card--interactive` supplies shared transition behavior;
- `.inator-page-card__body` supplies the standard header-to-body gap;
- `.inator-section-header--flush` omits standard padding/divider.

A non-flush `SectionHeader` uses `--inator-page-card-padding` for its
horizontal inset, so headers in edge-to-edge cards align with ordinary card
content and adapt at the same mobile breakpoint. Rows and tables may compact
at their own responsive breakpoints, but outer card headers, padded settings
bodies, and empty states should consume the shared card inset instead of
hard-coded `20px`/`16px` values.

Prefer component props for new code. Keep app-specific typography selectors
scoped under the domain class instead of redefining shared surface geometry.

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

Use `SearchInput` directly only when a page needs shared search without detailed
filters. Do not recreate the search icon/surface, funnel icon, count badge,
reset footer, popover width, toolbar layout, or filter-label CSS locally.
`NSelect` and `NDatePicker` remain low-level controls inside `FilterField`, so
apps retain their complete domain-specific APIs while ui-kit owns their scoped
filter surface. For two-part ranges use `:columns="2"` and label each control
for assistive technology. Search text does not count toward the detailed-filter
badge, and resetting detailed filters does not clear search.

## 8. Modals and fields

Use `ModalCard` for standard Naive UI card modals:

```vue
<ModalCard v-model:show="show" title="Edit record" size="compact">
  <FormField label="Name" :error="errors.name">
    <n-input v-model:value="form.name" />
  </FormField>
  <ModalFooter>
    <SoftButton @click="show = false">Cancel</SoftButton>
    <ActionButton @click="save">Save</ActionButton>
  </ModalFooter>
</ModalCard>
```

Sizes are `narrow`, `compact`, `medium`, `default`, and `wide`. Existing
`n-modal preset="card"` markup may use the equivalent classes:

```vue
<n-modal preset="card" class="inator-modal-card inator-modal-card--wide">
  ...
  <div class="inator-modal-footer">...</div>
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

Apply `.inator-modal-control-surface` only to other domain-specific custom
interactive panels inside a modal. It keeps their enabled surface and subtle
boundary aligned with shared inputs/selects. Do not recreate a segmented picker
with app-local inline styles. `ModalFooter` also normalizes shared `SoftButton`
and `ActionButton` heights; consumers should not add local footer button-height
overrides.

## 9. Page actions and responsive behavior

- Put the page's primary desktop action in `PageHeader`.
- Use `FloatingActionButton` for the same primary action on compact screens.
- Hide the FAB while its modal is open and preserve the action's disabled state.
- Keep contextual actions (row actions, Asset/Trade, section add buttons) near
  their content instead of moving every action into the FAB.
- Do not recreate shared mobile drawer, header, or page-gutter breakpoints.

## 10. Settings, auth, and transport

Immediately after `PageHeader`, the first three Settings content blocks must
be, in this exact order:

1. `AccountSettingsCard` with its default `Signed in as` caption;
2. `TokenList` with its default `API tokens` title and shared subtitle;
3. `InviteList` with its default `Invites` title and shared subtitle.

Do not insert app-specific blocks between them, reorder them, or override their
caption, title, or subtitle. App-owned `SettingsSection` blocks come after these
three shared blocks.

Use the shared token/invite create, reveal, and revoke modals. Keep backend
permissions and API methods in the app.

`TokenList` and `InviteList` own their responsive table behavior, including
early column collapse below `1180px`. Do not add app-local overflow rules,
column hiding, or action-button breakpoints around these components.

During migration, remove stale product-name, workspace, and implementation-
detail overrides instead of preserving slightly different copy in every app.

Use `AuthPageTemplate`, `SignInForm`, and `SignUpForm` for public auth pages.
Use `createApiClient` and `createWorkspaceStore` for shared token refresh,
error normalization, and workspace headers. See [settings.md](settings.md),
[branding.md](branding.md), and [api-client.md](api-client.md).

## 11. What remains application-owned

Do not extract a component merely because two files contain a `<div>` or a
grid. Keep these local unless their behavior and contract genuinely match:

- domain cards and charts;
- endpoint types and API methods;
- business validation and permissions;
- domain-specific modal bodies;
- inner table/list row geometry;
- unique empty states and explanatory copy;
- brand palette and app-specific status semantics.

Auth-store factories should only be shared after their bootstrap, registration,
logout, refresh, and workspace contracts are identical. Similar-looking stores
with different lifecycle rules are not yet a safe presentation primitive.

## 12. Migration checklist

- [ ] Pin an exact ui-kit snapshot and commit the lockfile.
- [ ] Import `@inator/ui-kit/style.css` once.
- [ ] Replace provider/layout/logo/footer duplication with `AppScaffold`.
- [ ] Replace hand-written theme overrides with `createInatorTheme`.
- [ ] Use `PageShell` on every authenticated route.
- [ ] Remove per-view max-width, outer gutter, and top-padding CSS.
- [ ] Use `PageHeader` for page title/subtitle/actions.
- [ ] Use `PageCard` / `.inator-page-card` for every outer page card.
- [ ] Use `SectionHeader` / `.inator-section-header` for shared card headings.
- [ ] Use `--inator-page-section-gap` for nested page-level stacks.
- [ ] Use `--inator-page-card-radius` for outer surfaces that remain custom.
- [ ] Replace duplicated modal base CSS with shared modal primitives/classes.
- [ ] Replace local field wrappers with `FormField` where contracts match.
- [ ] Use shared Settings, token, invite, auth, and API primitives when relevant.
- [ ] Keep the first Settings blocks exactly `Signed in as` → `API tokens` → `Invites`.
- [ ] Remove shared account/token/invite caption, title, and subtitle overrides.
- [ ] Remove dead local components and legacy CSS selectors.
- [ ] Run typecheck, production build, tests, production dependency audit, and
      `git diff --check`.
- [ ] Search for legacy wrapper/modal/card selectors before committing.
- [ ] Smoke-test root, Settings, representative deep routes, health/version,
      and confirm the deployed CSS contains the shared tokens/classes.

Suggested residue search (adapt names for the source app):

```bash
rg -n 'app-page|app-shell|local-modal-card|local-modal-actions|local-section-head' src
```

## 13. Documentation rule for future extractions

When a new pattern moves into ui-kit:

1. export and test the primitive;
2. document ownership and usage here;
3. add or update the focused guide when the API needs more detail;
4. migrate at least two real consumers before treating the pattern as stable;
5. record what must remain app-owned;
6. publish a snapshot, pin it exactly, and verify deployed consumers.

This guide should describe the current target architecture, not a changelog of
temporary migration steps.
