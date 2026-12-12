# Branding & layout guide — *inator3000 projects

> **3.0.0:** this guide was written for the root entry (`@inator3000/ui-kit`),
> which 3.0.0 removed together with `style.css` and naive-ui. The tokens,
> fonts, glass and brand colours it describes still hold (they are in
> `style/core.css`); for components read [v2.md](v2.md) (its Status table
> maps every root name to its v2 one) and CHANGELOG "Migrating to 3.0".

How the inator3000 apps share their look-and-feel through
`@inator3000/ui-kit` while keeping distinct names and brand colors.
Everything in here is opt-in once you import anything from the kit;
nothing else needs to be configured per-project.

## Quick-start

```vue
<script setup lang="ts">
import {
  AppScaffold, createInatorTheme, menuItem,
} from '@inator3000/ui-kit'
import '@inator3000/ui-kit/style.css'

const themeOverrides = createInatorTheme({
  primary: '#fbbf24',
  primaryHover: '#fcd34d',
  primaryPressed: '#f59e0b',
})

const menu = [
  menuItem('Dashboard', '/'),
  menuItem('Envelopes', '/envelopes'),
  menuItem('Settings', '/settings'),
]
</script>

<template>
  <AppScaffold
    :authenticated="auth.isAuthenticated"
    :public-page="isPublic"
    :menu-options="menu"
    brand-name="Money"
    :theme-overrides="themeOverrides"
    @menu-select="$router.push"
  >
    <template #public><router-view /></template>
    <router-view />
  </AppScaffold>
</template>
```

That's the whole brand integration. Providers, layout, logo, footer, colors,
font, mobile drawer, and icons flow from the kit plus the app's brand inputs.

## Brand color — one CSS variable

Each project's identity is the `primary` colour it passes to
`createInatorTheme`. `AppScaffold` sets `--color-brand`,
`--color-brand-hover` and `--color-brand-pressed` on the document element from
the `theme-overrides` it is given (`inatorBrandCssVars(theme)` returns the same
map), so the naive-ui theme, the kit's stylesheet, popups teleported to
`<body>` and an application's Tailwind utilities read one value. An app no
longer writes the colour into `:root` a second time; a Tailwind `@theme` entry
for `--color-brand` only names the utility, its value is overridden while the
scaffold is mounted. `--color-accent` and `--color-brand-fg` stay the app's.
Everything in ui-kit that needs a brand colour reads `--color-brand`, with the
neutral `--inator-color-text-muted` as the one fallback.

| Project               | `--color-brand` | Notes                              |
|-----------------------|-----------------|------------------------------------|
| Moneyinator3000       | `#fbbf24`       | yellow                             |
| Steaminator3000       | `#63e2b7`       | mint                               |
| Movieinator3000       | `#a78bfa`       | purple                             |
| Mailinator3000        | `#70c0e8`       | sky blue                           |
| Todoinator3000        | `#d87557`       | muted terracotta                   |
| Healthinator3000      | `#fb7185`       | rose                               |
| Netruninator3000      | `#22d3ee`       | cyber cyan                         |
| Dashinator3000        | `#f472b6`       | raspberry pink                     |
| Fitnessinator3000     | `#a3e635`       | electric lime                      |
| Cheatinator3000       | `#e7e800`       | sulfur yellow                      |
| Thinginator3000       | `#ff7a1a`       | orange                             |
| Familyinator3000      | `#8b9ef7`       | periwinkle                         |
| Cookinator3000        | `#5cbf6e`       | basil green                        |
| Deviceinator3000      | `#ef4444`       | signal red, close to Health's rose |
| (shared superscript)  | `#f2c97d`       | `3000` superscript across all      |
| (favicon background)  | `#1c1d20`       | dark rounded square                |

Tailwind v4 setup (used by all sister projects):

```css
/* src/styles/tailwind.css */
@layer theme, utilities;
@import "tailwindcss/theme.css" layer(theme);
@import "tailwindcss/utilities.css" layer(utilities);

:root {
  --color-brand:  #63e2b7;
  --color-brand-fg: #07110d;
  --color-accent: #f2c97d;
}

@theme {
  --color-brand:  #63e2b7;
  --color-brand-fg: #07110d;
  --color-accent: #f2c97d;
}
```

Imported once from `main.ts`: `import './styles/tailwind.css'`.

Set these project-level aliases next to the brand tokens if the app has
its own CSS namespace (`--todo-bg`, `--net-bg`, etc.). ui-kit uses the
generic tokens first; app-local tokens are for domain pages.

```css
:root {
  --color-brand: #22d3ee;
  --color-brand-fg: #061116;
  --color-accent: #f2c97d;

  --net-bg: #070a0f;
  --net-panel: #0f1621;
  --net-line: rgba(255,255,255,.09);
  --net-text: #e6edf7;
  --net-muted: #8a96a8;
  --net-dim: #5f6b7c;
}
```

Keep every inator on a distinct main hue. Do not reuse another active
project's brand color unless the products are intentionally paired.

## Surfaces — the dark elevation scale

The kit's neutral surfaces (`src/styles/base.css`) are one scale for the
content, where a higher layer is lighter, and one colour of its own for the
shell around it:

| Token | Value | What sits on it |
| --- | --- | --- |
| `--color-surface-0` | `#131316` | the canvas (the page behind the cards), and `body` |
| `--color-surface-1` | `#18181c` | cards (`Card`, `PageCard`) |
| `--color-surface-raised` | `#1d1d20` | modals, confirm dialogs, sheets, drawers |
| `--color-surface-2` | `#212125` | popovers, menus, toasts, a row's tile, a select's list: one step above raised, so a tile in a modal is still its own layer |
| `--color-surface-raised-card` | `#242427` | a `ToggleField`'s box and the phone More sheet's cards, wherever they sit (a modal, a sheet, a card, the canvas). A box's colour, not a layer: one step above surface-2, the lightest of the content colours. Its value is what white at 3% painted over raised, the form's box in a modal; solid, so it does not move with what is under it |
| `--color-surface-inset` | `#141418` | wells sunk into a card |
| `--inator-app-chrome-background` | `#0f1012` | the desktop sidebar and the phone top bar, darker than the canvas |
| `--color-border` | `#2a2a2e` | frames |
| `--color-divider` | `#1f1f23` | lines between parts of one surface |

`AppLayout` hands the same hex values to Naive (`bodyColor`, `cardColor`,
`modalColor`, `popoverColor`, the layout's `color` and `siderColor`),
because Naive mixes its colours in JavaScript and cannot read a CSS
variable. A form control and a `FormSection`'s band are white at 3% over
whatever they sit on, and a primary button is the brand at 12% over it:
they follow the surface, so the same control reads the same on a card and
in a modal. A `ToggleField`'s box and the More sheet's cards are
`--color-surface-raised-card`, solid: one colour wherever they sit. An app
that paints its own boxes takes these tokens,
not copies of their values: a copied hex stays behind when the scale moves.

## Logo — `InatorLogo`

```vue
<InatorLogo name="Money" />              <!-- inherits --color-brand -->
<InatorLogo name="Steam" color="..." />  <!-- explicit override -->
```

| Prop       | Type    | Default                          | Notes |
|------------|---------|----------------------------------|-------|
| `name`     | string  | —                                | Project prefix (e.g. `"Steam"`) |
| `color`    | string  | `var(--color-brand, #ffffff)`    | Prefix color |
| `size`     | number  | `18`                             | Base font-size in px |
| `sup`      | string  | `"3000"`                         | Superscript text |
| `supColor` | string  | `"#f2c97d"`                      | Superscript color — keep default unless brand clashes |

Renders in **JetBrains Mono Bold 700**. The font is self-hosted by
`@inator3000/ui-kit/style.css` (see Fonts); no `<link>` in `index.html` required.

## Footer — `BrandFooter`

```vue
<template #footer><BrandFooter /></template>
```

`VersionFooter` + "built by misaka, asuka & rei" credit, each name a
Telegram link that opens in a new tab. Misaka link gets
`var(--color-brand, var(--inator-color-text-muted))`, asuka link red
`#ff6b6b`, rei link blue `#6cb6ff`; "built by" itself stays
`--inator-brand-footer-color` (`#555`). Override per-call via
`misaka-color` / `asuka-color` / `rei-color` props.

`VersionFooter` fetches `/api/version` and renders its canonical `version`
field verbatim (for example, `1.1.0` or `1.0.2+150.g9c6611b4`). It never adds a
leading `v` or reconstructs a version from Git metadata. Footer typography is
owned by ui-kit and uses the shared `--inator-brand-footer-font-size` token
(`11px` by default), so it remains identical in sidebars and auth pages across
projects.

## Auth Pages — `AuthPageTemplate`

Use the shared auth page template for login/register pages so every
inator app has the same centered card, logo sizing, viewport shell, and
footer placement.

```vue
<script setup lang="ts">
import { AuthBackdrop, AuthPageTemplate, SignInForm } from '@inator3000/ui-kit/v2'
import SteamBackdropArt from '@/components/auth/SteamBackdropArt.vue'
</script>

<template>
  <AuthPageTemplate
    logo-name="Steam"
    headline="Sign in"
    tagline="Your library is waiting."
  >
    <template #background>
      <AuthBackdrop>
        <SteamBackdropArt />
      </AuthBackdrop>
    </template>
    <SignInForm @submit="onSubmit" />
    <template #footer>
      no account?
      <router-link to="/register">Create account</router-link>
    </template>
  </AuthPageTemplate>
</template>
```

Auth screens are the intentional exception to the authenticated-page rule that
usually omits supporting copy. Give login/register cards a concise action
headline, a useful product-specific tagline, and an explicit alternate action
such as `Create account` or `Sign in`. Keep the copy specific to what the user
is doing or returning to; do not rebuild the stage, card chrome, logo, or
footer with raw Naive UI components in individual apps.

### The backdrop: the app's art in the kit's frame

The art behind the card belongs to the application; the kit owns only the
frame it is drawn in. `SignInPage` and `SignUpPage` forward the
`#background` slot to `AuthPageTemplate`. Put an `AuthBackdrop` there and draw
the art in its default slot:

- The frame is the same for every app: a brand glow, a field box that is
  tilted (−5°, scaled 1.08, 6 % past each edge) and faint (opacity .075, .055
  at 640 px wide and below), and a vignette into `--color-bg`. The whole
  backdrop is `aria-hidden`, takes no pointer events and sits behind the card.
- The art inherits `currentColor` = `--color-brand`; draw strokes and fills in
  `currentColor`, cut-outs in `var(--color-bg)`. A single root element
  stretches over the field box; lay out its glyphs inside it (a grid of
  6 × 5 at desktop width and 4 columns on a phone reads like the kit's own).
- Thin line art drawn across the whole page (a few long lines and nodes)
  sets `art="lines"` or `art="trace"`: the art's box is then the page itself,
  untilted, at the strength of the kit's own line drawings at every width —
  `lines` .11 like `netrun`'s network, `trace` .13 like the `health` and
  `fitness` traces. An app moving one of those variants keeps its look this
  way.
- With `prefers-reduced-motion: reduce` the frame stops CSS animations and
  transitions inside the art.
- Keep ids inside the art unique (`useId()`), since a page may draw two.

The `backdrop` prop of `AuthPageTemplate` (and `variant` of `AuthBackdrop`)
with the nine kit arts (`dash`, `fitness`, `health`, `mail`, `money`, `movie`,
`netrun`, `todo`, `steam`) is **deprecated since 1.14.0**. It keeps working
throughout 1.x; each app moves its art into its own code on its next kit bump,
and the variants are removed in 3.0.0 (2.0.0 keeps them).

## Application scaffold — `AppScaffold`

New and migrated apps should use `AppScaffold`. It owns the repeated provider
chain (`NConfigProvider` → message/dialog providers), `AppLayout`, default logo,
and version footer. The app only supplies navigation, authentication state,
brand name, and route content.

```vue
<script setup lang="ts">
import { AppScaffold, createInatorTheme } from '@inator3000/ui-kit'

const themeOverrides = createInatorTheme({
  primary: '#fb7185',
  primaryHover: '#fda4af',
  primaryPressed: '#e11d48',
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
    favicon-src="/favicon.svg?v=2"
    brand-name="Health"
    :theme-overrides="themeOverrides"
    :sign-out="auth.logout"
    @menu-select="onMenuSelect"
  >
    <template #public><router-view /></template>
    <router-view />
  </AppScaffold>
</template>
```

Use the `brand` and `footer` slots only when an app genuinely needs something
other than `InatorLogo` and `BrandFooter`.

**Selected menu item.** Without `menu-value`, `AppScaffold` selects the route
key (a key starting with `/`, in either menu or a submenu) that is the current
path or its longest parent path, segment by segment: `/lists/12/tasks/3`
selects `/lists/12` over `/lists` and `/`, and `/rulesets` does not select
`/rules`. Pass `menu-value` only for a page that belongs to a menu item outside
its path (todo's `/tasks/:id` under `/history`); `activeMenuKey(path, menu,
bottomMenu)` gives the default to fall back on.

**Sign out.** With `:sign-out="auth.logout"`, choosing the `__logout` item
calls it and then opens `login-path` (default `/login`), whether or not the
server confirmed the sign-out: the store has cleared the local session either
way, so the private page must not stay without its shell. When the server did
not confirm it, the login page shows `sign-out-failed-message` (default: the
auth store's `logoutUnavailable` text, "Local session cleared, but server
sign-out could not be confirmed. Reloading may restore the session…") with a
**Retry sign-out** button. `__logout` is then not emitted as `menu-select`; an
app's handler keeps only its own keys. Do not override the store's
`logoutUnavailable` with "Couldn't sign out… try again": the local sign-out did
happen, and the text has to say that a reload can restore the session.

**Toasts.** `AppScaffold` renders the v2 `Toaster` itself, on the public and
the private branch alike, so `useToast()` (and the kit's own `CopyButton`,
`BatchActionBar`, `BatchRunner` and `SignUpPage`) are heard without the app
mounting one. Two `Toaster`s on a page draw one column, the first set up: an
app's own `<Toaster />` inside the slot or after `</AppScaffold>` shows nothing
twice and its props have no effect; the ×'s name for a screen reader is
`toast-dismiss-label` (default "Dismiss"). Do not place one before
`<AppScaffold>`: it would draw instead, and the scaffold's label would do
nothing.

Pass a cache-versioned `favicon-src` when the collapsed desktop sidebar icon
changes. `AppScaffold` forwards `favicon-src`, `favicon-alt`, and `favicon-size`
to `AppLayout`; do not replace the shared collapsed-brand rendering locally.

Set `focus-mode` for an authenticated route that must own the full mobile
viewport. The mobile scaffold then omits its header, drawer, pull-to-refresh,
content padding, and page scroll, and supplies a safe-area-aware `100dvh`
overflow-hidden frame. The desktop scaffold remains standard, while compact
landscape viewports retain the legacy focus frame by default. Set
`:compact-height-focus="false"` for maps, editors, or other desktop tools that
must keep global navigation in short windows. Height focus removes the entire
global shell, so leave it enabled only when the route owns its own navigation
and escape controls. Focus content can also consume
`--inator-focus-safe-top/right/bottom/left` when positioning its own controls.

## Low-level layout — `AppLayout`

> **Deprecated since 0.10.0, removed in 0.11.0.** No application renders
> `AppLayout` itself; use `AppScaffold`, which renders it. Mounting it logs a
> warning.

`NLayoutSider` + content on desktop. Below the **mobile breakpoint**
(default `767px`) it switches to a compact header with the hamburger and app
brand, plus a
slide-in `NDrawer` containing the menu, brand, and footer slots. The persistent
mobile brand fills the space required by the menu control and links back to the
dashboard; the drawer repeats it as navigation context.
Selecting an item in the drawer auto-closes it. Applications get it through
`AppScaffold`; rendering `AppLayout` directly is deprecated (above) and has no
replacement for an exceptional shell after 0.11.0.

```vue
<AppLayout
  :menu-options="menu"
  :menu-value="$route.path"
  :sider-width="220"
  :mobile-breakpoint="767"
  @menu-select="onSelect"
>
  <template #brand><InatorLogo name="…" /></template>
  <template #footer><BrandFooter /></template>
  <router-view />
</AppLayout>
```

Every authenticated route should use `PageShell`, rather than recreating a
local page wrapper. It owns width, horizontal gutter, responsive top padding,
safe-area-aware bottom padding, and page-level section spacing.

```vue
<PageShell :padding-bottom="96" content-class="health-dashboard-page">
  <DashboardHeader :username="auth.user?.username ?? ''" />
  <PageCard>...</PageCard>
</PageShell>
```

See [dashboard.md](dashboard.md) for the dashboard greeting/subtitle contract
and [migration.md](migration.md) for the complete page, card, section-header,
modal, and token migration rules.

For ad-hoc responsive logic in your own components: `useMediaQuery`.

```ts
import { useMediaQuery } from '@inator3000/ui-kit/v2'
const isNarrow = useMediaQuery('(max-width: 640px)')
```

## Menu — `menuItem` / `menuGroup` / `menuDivider`

The icon argument is **optional** — ui-kit looks up `navIcons` by the
key's last path segment, then by lowercased label. Pass `null` to
skip the lookup explicitly.

Each entry's label is something the keyboard reaches. A key that starts with
`/` makes the entry a link to that route (its `href` comes from the
application's router): Tab reaches it and Enter opens it; a plain click (an
Alt click too) still goes through `menu-select`, where the application
navigates as before; a Ctrl/Cmd, Shift or middle click opens the page in a
new tab or window and selects nothing. The selected entry is
`aria-current="page"`. Any other key (`__logout`) and a `menuGroup` header
are buttons. The link or button covers the whole row, icon included, the
look is naive's as before, and a keyboard focus rings the row.

```ts
menuItem('Dashboard', '/')             // → HomeOutline
menuItem('Envelopes', '/envelopes')    // → WalletOutline
menuItem('Library', selfLibraryPath)   // → FilmOutline (by label)
menuItem('Custom', '/x', SomeIcon)     // explicit
menuItem('No icon', '/y', null)        // skip
menuGroup('CS2 Farm', '/farm', null, [ /* children */ ])
```

### A live badge after the label

`menuItem`'s fourth argument takes `{ badge }`: a short text after the
label, such as how far something has got (`45%`) or a count (`3`). It is a
`MenuBadge`: a ref, a computed or a getter the menu follows while it is
open, or a fixed string. An empty, blank, `null` or `undefined` value shows
nothing, so the application clears the badge by clearing its value; the
menu options themselves never change.

```ts
const progress = computed(() => (pouring.value ? `${percent.value}%` : null))

const menuOptions = [
  menuItem('Recipes', '/recipes'),
  menuItem('Coffee',  '/coffee', undefined, { badge: progress }),
]
```

- **Sidebar and phone drawer:** the badge sits at the row's end, in the
  brand colour (`--color-brand`), 12px JetBrains Mono with tabular figures,
  so `9%` → `45%` → `100%` do not jiggle. A long label gives way to it with
  an ellipsis; the badge stays whole.
- **Collapsed sidebar:** the labels are hidden, so an entry with a badge
  shows an 8px brand dot on its icon's top right corner instead (ringed in
  the sidebar's colour, `--inator-app-chrome-background`); the tooltip of
  the collapsed entry reads the label and the badge. An entry without an
  icon (`null`) has nowhere to show the dot.
- **Reading:** the badge is part of the entry's text, so the link reads as
  "Coffee 45%". Keep it short and self-explaining; it is not announced as
  it changes (it is not a live region).
- An entry built with a `badge` keeps the same layout whether or not a
  value is showing; entries without one render exactly as before.
  `menuGroup` headers take no badge, so a badged entry inside a group
  shows nothing in the collapsed sidebar until the group's popover opens:
  give a value that matters at a glance a top-level entry.

### Splitting primary nav from utility actions

`AppScaffold` accepts a second `bottom-menu-options` prop and its
layout renders it as its own `NMenu` pinned to the foot of the sider
(and the mobile drawer). Use it for Settings / Sign out / anything that
maintains the account rather than navigates the app — vertical
separation reads cleaner than a dividerline.

```ts
const menuOptions = [
  menuItem('Dashboard',    '/'),
  menuItem('Envelopes',    '/envelopes'),
  menuItem('Transactions', '/transactions'),
  menuItem('Categories',   '/categories'),
]

const bottomMenuOptions = [
  menuItem('Settings', '/settings'),
  menuItem('Sign out', '__logout'),
]
```

```vue
<AppScaffold
  :menu-options="menuOptions"
  :bottom-menu-options="bottomMenuOptions"
  @menu-select="…"
/>
```

Convention: don't put a username in the Sign-out label
(`Sign out (alice)`). The current user is already visible in
Settings; the label stays concise.

`navIcons` already maps the common names across all sister projects:

- generic: `dashboard`, `home`, `places`, `settings`, `stats`, `logout`, `search`, `add`, `profile`, `workspaces`, `newWorkspace`
- mail: `accounts`, `providers`, `proxies`, `services`, `domains`, `mail`, `secrets`
- money: `envelopes`, `wallets`, `transactions`, `categories`, `buckets`, `projects`, `year`, `people`
- movie: `library`, `movies`, `watchlist`, `reviews`
- trading: `inventory`, `trades`, `pipeline`, `farm`
- misc: `logs`, `tasks`, `servers`, `reports`
- things: `lists`, `storage` (the rooms, shelves and boxes things are kept in: thinginator's Places pass it explicitly, since `places` stays the map pin for real places), `classes` (Lucide `shapes`, the kinds of things: thinginator's Classes, unlike `categories`' tags; v2 only)
- records: `sources` (familyinator's Sources, v2 only)

No two entries draw the same, so no two items of one menu look alike,
except the names `navIconSynonyms` lists as one concept (`dashboard` and
`home`, `add` and `newWorkspace`, …). v2's `preferences` draws
`sliders-vertical`, not Settings' gear: Preferences is a section of the
Settings dialog beside Account (`settingsSections.preferences`); the root's map has no
`preferences` entry. A new name for a concept already
here joins its group there; a new concept gets a drawing of its own
(`tests/nav-icons.test.mjs` holds both maps to it).

v2's entries are the menu part of `icons` (`docs/v2.md` § Icons), Lucide's
drawings; the root's stay Ionicons until the last application has moved.
Add new entries to v2's `src/v2/icons/icons.ts` (and the root's
`src/components/navIcons.ts` while a root application needs one) rather
than importing icons in app code.

## Links in hint text — `.ik-quiet-link`

A link inside a line of hint text ("Times in Europe/Kyiv · change in
Preferences") is a quiet link, not a brand-coloured one: the line's colour,
a faint underline at rest (40% of the colour, so it is still seen as a link
where nothing can point at it — WCAG 1.4.1 asks for a cue besides colour),
the full underline on hover and keyboard focus; the focus ring stays the
kit's. A link in a `SettingsRow`'s description has the look by itself; a
line of the application's own gives its link `class="ik-quiet-link"`. Links
that stand alone (an auth page's footer, a card's action) keep the brand
colour.

## Fonts — self-hosted

ui-kit ships **two variable fonts**, registered globally by
`@inator3000/ui-kit/style.css`. No Google Fonts `<link>` is needed in
`index.html`.

| Font                 | File                                    | Size   | Subset (`unicode-range`)                                                                        |
|----------------------|-----------------------------------------|--------|-------------------------------------------------------------------------------------------------|
| Inter Variable 4.1   | `Inter-Variable.woff2`                  | ~75 KB | Latin-1 + punctuation + superscripts + currency + arrows + math + box drawing. Weights 100–900. |
|                      | `Inter-Variable-Cyrillic.woff2`         | ~26 KB | Cyrillic: Ukrainian (і ї є ґ, apostrophe ʼ), Russian, Belarusian, №, combining grave/acute.                   |
| JetBrains Mono 2.305 | `JetBrainsMono-Variable.woff2`          | ~33 KB | Same Latin set. Weights 100–800.                                                                |
|                      | `JetBrainsMono-Variable-Cyrillic.woff2` | ~11 KB | Same Cyrillic set.                                                                              |

Each family is two `@font-face` rules with the same weights and
`font-display`, and each states its `unicode-range`. A browser downloads the
Cyrillic file only for a page that shows Cyrillic text, and draws that text
in Inter at every weight. Before 1.8.0 the subset was Latin-only, and
Cyrillic fell back to `system-ui`, which on many desktops (DejaVu Sans,
Segoe UI) has no 500: a 500 name looked like a 400 one. An app that draws
text into a canvas with the kit fonts (a PNG export, a measured label) must
inline or load every face of the family, not only the first `@font-face`
rule, and must load the Cyrillic face by a Cyrillic sample
(`document.fonts.load('500 12px Inter', 'Ґї')`): a load with the default
sample text loads only the Latin face.

`base.css` sets `body { font-family: 'Inter', system-ui, ... }`. Any
element with class `font-mono` or explicit `'JetBrains Mono'` picks up
JBM.

The WOFF2 binaries are emitted as standalone package assets rather than
base64 inside `index.js`. Consumer bundlers resolve the relative URLs from
`style.css`, fingerprint the files, and let browsers cache them independently
from JavaScript.

It also owns the shared application baseline: universal `border-box`
sizing, root height/margins, text sizing, and inherited typography for
native form controls. Apps should only set product colors/surfaces in
their global stylesheet; do not duplicate resets for `box-sizing`, root
margins, or `button`/`input` fonts.

### Regenerating subsets

Both sources are pinned: Inter by its `v4.1` tag (name table `Version
4.001;git-9221beed3`), JetBrains Mono by commit `02bb50b0` (`Version
2.305`; it has no 2.305 tag). These commands reproduce all four shipped
files byte for byte with fonttools 4.67.0 (pinned below: another
fonttools or brotli may write other bytes). `UNI` and `CYR` must stay equal to the
`unicode-range` of the matching faces in `src/styles/fonts.css`.

```bash
curl -fsSLg -o inter-var.ttf \
  "https://github.com/rsms/inter/raw/v4.1/docs/font-files/InterVariable.ttf"
curl -fsSLg -o jbm-var.ttf \
  "https://github.com/JetBrains/JetBrainsMono/raw/02bb50b082dad9ef8a0f33ac393839202b760223/fonts/variable/JetBrainsMono%5Bwght%5D.ttf"

UNI="U+0020-007F,U+00A0-00FF,U+2010-2027,U+2030-203A,U+2070-209F,U+20A0-20BF,U+2190-21FF,U+2200-22FF,U+25A0-25FF,U+2600-27BF"
CYR="U+02BC,U+0300-0301,U+0400-045F,U+0490-0491,U+04B0-04B1,U+2116"
FLAGS=(--flavor=woff2 --no-hinting --desubroutinize --layout-features='')

subset() { # source, unicodes, output file
  uv tool run --from "fonttools[woff]==4.67.0" pyftsubset "$1" --unicodes="$2" \
    --output-file="src/assets/fonts/$3" "${FLAGS[@]}"
}
subset inter-var.ttf "$UNI" Inter-Variable.woff2
subset inter-var.ttf "$CYR" Inter-Variable-Cyrillic.woff2
subset jbm-var.ttf "$UNI" JetBrainsMono-Variable.woff2
subset jbm-var.ttf "$CYR" JetBrainsMono-Variable-Cyrillic.woff2
```

## Browser page titles

Every route must set a descriptive browser title in this exact format:

```text
Page name - Nameinator3000
```

Use the short ASCII hyphen (`-`) with one space on each side, not an en dash
or em dash. Keep `3000` in the browser title even though mobile manifest
`name` and `short_name` omit it. Examples:

```text
Dashboard - Fitnessinator3000
Equipment - Fitnessinator3000
Login - Fitnessinator3000
```

For Vue Router, store the page name in route metadata and update the title
centrally so new pages cannot drift into one-off formats:

```ts
const router = createRouter({
  history: createWebHistory(),
  routes: [
    { path: '/', component: DashboardView, meta: { title: 'Dashboard' } },
  ],
})

router.afterEach((to) => {
  const pageName = typeof to.meta.title === 'string' ? to.meta.title : null
  document.title = pageName ? `${pageName} - Fitnessinator3000` : 'Fitnessinator3000'
})
```

Keep `<title>Nameinator3000</title>` in `index.html` as the loading and
no-route fallback.

## App icon, favicon & mobile manifest

Every inator app icon uses the same construction:

- `64×64` SVG viewBox;
- `#1c1d20` rounded-square background with `rx="14"`;
- the project's initial in its `--color-brand` value;
- the **actual JetBrains Mono Bold 700 outline**, not an approximate
  hand-drawn letter and not an SVG `<text>` element.
- one shared glyph scale based on the font's cap height, so `F`, `G`,
  `S`, etc. have the same visual height across projects.

Keep the background dark and identical across the whole project family.
Only the letter changes to the project's accent color. Do not alternate
between colored and dark backgrounds: the shared dark tile makes the set
coherent on a phone home screen, while the colored glyph preserves quick
recognition.

SVG `<text>` is forbidden here. A favicon loads independently from app
CSS and ui-kit's font stylesheet, so browsers may substitute a system font.
Converting the glyph to a path makes it deterministic.

### Generate `public/favicon.svg`

Run this from the app root after installing `@inator3000/ui-kit`. Change only
`LETTER` and `BRAND`; the script reads ui-kit's bundled variable font,
selects weight 700, applies the same cap-height scale used by every project,
centres the actual glyph outline, and writes two purpose-specific SVGs:
`favicon.svg` with a larger glyph that survives 16–32 px rendering, and
`app-icon.svg` with extra air for Android/iOS launcher normalization.

```bash
LETTER=F BRAND='#a3e635' uv run --with 'fonttools[woff]' python - <<'PY'
import os
from pathlib import Path

from fontTools.pens.boundsPen import BoundsPen
from fontTools.pens.svgPathPen import SVGPathPen
from fontTools.ttLib import TTFont

letter = os.environ['LETTER']
brand = os.environ['BRAND']
if len(letter) != 1:
    raise SystemExit('LETTER must contain exactly one character')

font_path = Path(
    'node_modules/@inator3000/ui-kit/src/assets/fonts/'
    'JetBrainsMono-Variable.woff2'
)
font = TTFont(font_path)
glyphs = font.getGlyphSet(location={'wght': 700})
glyph_name = font.getBestCmap()[ord(letter)]
glyph = glyphs[glyph_name]

bounds_pen = BoundsPen(glyphs)
glyph.draw(bounds_pen)
x_min, y_min, x_max, y_max = bounds_pen.bounds

path_pen = SVGPathPen(glyphs)
glyph.draw(path_pen)

cap_height = font['OS/2'].sCapHeight

def write_icon(path: str, cap_height_units: int) -> None:
    # Use shared cap-height sizes across projects; never fit each glyph
    # independently. Favicons need a stronger 42-unit mark, while launchers
    # need a compact 30-unit mark because the OS normalizes adaptive icons.
    scale = cap_height_units / cap_height
    translate_x = 32 - scale * (x_min + x_max) / 2
    translate_y = 32 + scale * (y_min + y_max) / 2
    svg = f'''<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 64 64">
  <rect width="64" height="64" rx="14" fill="#1c1d20"/>
  <path
    d="{path_pen.getCommands()}"
    fill="{brand}"
    transform="translate({translate_x:.4f} {translate_y:.4f}) scale({scale:.6f} {-scale:.6f})"
  />
</svg>
'''
    Path(path).write_text(svg, encoding='utf-8')

write_icon('public/favicon.svg', 42)
write_icon('public/app-icon.svg', 30)
PY
```

Reference it from `index.html`. Increment the query value whenever the
artwork changes because browsers cache favicons aggressively:

```html
<link rel="icon" href="/favicon.svg?v=1" />
```

### Generate mobile/PWA icons

Rasterize `app-icon.svg`, not `favicon.svg`. Both files come from the same
glyph generator, but their optical sizes intentionally differ. CairoSVG
preserves the launcher-safe geometry and produces deterministic PNGs:

```bash
uv run --with cairosvg python - <<'PY'
from cairosvg import svg2png

outputs = (
    ('public/icon-192.png', 192),
    ('public/icon-512.png', 512),
    ('public/icon-maskable-512.png', 512),
    ('public/apple-touch-icon.png', 180),
)

for output, size in outputs:
    svg2png(
        url='public/app-icon.svg',
        write_to=output,
        output_width=size,
        output_height=size,
    )
PY
```

The glyph already sits inside the central safe area, so the same artwork
is valid for a maskable icon: Android may crop the dark outer corners but
must not crop the letter. Keep a dedicated `icon-maskable-512.png` file so
the manifest purpose is explicit and future artwork can diverge safely.

Add the Apple icon and manifest to `index.html`:

```html
<link rel="icon" href="/favicon.svg?v=1" />
<link rel="apple-touch-icon" href="/apple-touch-icon.png?v=1" />
<link rel="manifest" href="/manifest.webmanifest?v=1" />
<meta name="theme-color" content="#1c1d20" />
```

### `public/manifest.webmanifest`

Every mobile-ready project should ship a manifest. Both `name` and
`short_name` must use the public **`<Name>inator`** product name without the
development/repository suffix `3000` (for example, `Fitnessinator`, not
`Fitnessinator3000`). Android uses these fields for the home-screen label,
app drawer, install prompt, and system UI. Keep `description` and `start_url`
project-specific; keep the icon/background contract shared:

```json
{
  "name": "Fitnessinator",
  "short_name": "Fitnessinator",
  "description": "Workout and equipment tracker",
  "start_url": "/",
  "scope": "/",
  "display": "standalone",
  "background_color": "#1c1d20",
  "theme_color": "#1c1d20",
  "icons": [
    {
      "src": "/icon-192.png",
      "sizes": "192x192",
      "type": "image/png",
      "purpose": "any"
    },
    {
      "src": "/icon-512.png",
      "sizes": "512x512",
      "type": "image/png",
      "purpose": "any"
    },
    {
      "src": "/icon-maskable-512.png",
      "sizes": "512x512",
      "type": "image/png",
      "purpose": "maskable"
    }
  ]
}
```

Use root-relative paths when the app is served at `/`. If deployment uses
a subpath, update `start_url`, `scope`, icon URLs, and Vite `base` together.
Do not set `orientation`; mobile users should be able to rotate unless the
product has a genuine hardware/layout requirement.

Before shipping a new project, verify that:

- the glyph visually matches `InatorLogo` / JetBrains Mono Bold;
- its cap height matches the initials of the other inator apps;
- no white canvas or stroke appears around the rounded square;
- the letter remains legible at `16×16` and `32×32`;
- a production build contains `dist/favicon.svg`;
- a production build contains all PNG icons and `manifest.webmanifest`;
- Chrome DevTools → Application reports no manifest/icon errors;
- Add to Home Screen shows the dark tile with the accent letter, without
  clipping in both regular and maskable previews;
- favicon, Apple icon, and manifest URL versions were bumped after any
  replacement.

## Auth — `AuthPageTemplate` + `SignInForm` / `SignUpForm`

Sign-in / sign-up pages are assembled from one page template plus the
right form:

- **`AuthPageTemplate`** — canonical viewport shell, glass card, logo,
  and pinned footer.
- **`AuthCard`** — lower-level glass-card chrome. Use directly only when
  a page intentionally needs a custom outer shell.
- **`SignInForm`** — username + password with field-level error states.
- **`SignUpForm`** — invite + username + (optional) email + password
  with a built-in strength meter.

Everything reads `--color-brand`, `--color-surface-1`, `--color-text-*`
from the host project, so the form already matches the brand without
any per-project styling.

```vue
<script setup lang="ts">
import { AuthPageTemplate, SignInForm } from '@inator3000/ui-kit/v2'

async function onSubmit({ username, password }) {
  await auth.login(username, password)
}
</script>

<template>
  <AuthPageTemplate
    logo-name="Money"
    headline="Sign in"
    tagline="Your finances are ready."
  >
    <SignInForm
      :loading="loading"
      :error="error"
      @submit="onSubmit"
    />
    <template #footer>
      no account?
      <router-link to="/register">Create account</router-link>
    </template>
  </AuthPageTemplate>
</template>
```

### `SignInForm`

| Prop          | Type                | Default     | Notes |
|---------------|---------------------|-------------|-------|
| `loading`     | boolean             | `false`     | Disables submit + shows "Signing in…" |
| `error`       | string \| null      | `null`      | Field-level: `'wrong-password'`, `'unknown-user'`. Anything else renders as a generic error block. |
| `submitLabel` | string              | `'Sign in'` | |

Emits: `submit({ username, password })`.

### `SignUpForm`

| Prop                | Type                | Default            | Notes |
|---------------------|---------------------|--------------------|-------|
| `loading`           | boolean             | `false`            | |
| `error`             | string \| null      | `null`             | Field-level: `'bad-invite'`, `'username-taken'`, `'invalid-email'`, `'weak-password'`. Others → generic block. |
| `showInvite`        | boolean             | `true`             | Hide if the project allows open signup |
| `initialInvite`     | string              | `''`               | Pre-fill from a `?invite=` URL parameter |
| `inviteHint`        | string              | "Ask whoever runs…" | |
| `invitePlaceholder` | string              | `'WI-XXXX-XXXX-XXXX'` | Shown in the focused, empty invite field. The default is the shape inator-backend-kit ≥ 0.14.0 issues; an app on an older backend kit passes `'WI-XXXX-XX'` |
| `showEmail`         | boolean             | `true`             | |
| `requireEmail`      | boolean             | `false`            | |
| `emailHint`         | string              | `'Optional.'`      | Helper text under the email field. No hint by default when `requireEmail`; `''` hides it. `SignUpPage` passes it through |
| `minPasswordLength` | number              | `6`                | |
| `submitLabel`       | string              | `'Create account'` | |

Emits: `submit({ invite, username, email, password })`.

### Low-level atoms

- **`FloatingField`** — animated floating-label input. `v-model="value"`
  + `label`, `type`, `autocomplete`, `mono`, `invalid`, `hint`, `error`,
  `action`. Built-in password eye-toggle when `type="password"`.
  Override via `#suffix` slot.
- **`PasswordStrengthMeter`** — five-bar meter, colored mint→amber→pink
  based on entropy + character classes.
- **`usePasswordStrength(passwordRef)`** — reactive `{ score, label,
  color, bars }`.

### Page Template

`AuthPageTemplate` owns the sizing contract across all inator apps:

- Center the card in a full viewport `.stage`.
- Keep the actual auth card box at `340px`, including padding:
  `box-sizing: border-box; width: 340px; max-width: calc(100vw - 64px)`.
- Keep the app logo inside the card width. Long names should use a short
  `logo-name` value in auth (`"Netrun"` instead of a full product
  name). Default `logo-size` is `22`.
- `BrandFooter` is pinned by the template. Apps should not add another
  footer around auth pages.

Auth microcopy convention:

- auth screens are an intentional exception to the ordinary `PageHeader`
  convention: use `headline` as the clear action title (`Sign in` or
  `Create account`) and `tagline` for one useful supporting sentence;
- a tagline should set relevant product context, such as what the user will
  return to after authenticating; omit it when it would only restate the title
  or make an unsupported marketing promise;
- keep `eyebrow` optional and reserve it for durable context the user needs
  before authenticating, such as a real environment/tenant boundary, invite
  restriction, or security requirement;
- put actionable warnings and recovery guidance beside the relevant field or in
  the shared notice/error surface rather than in decorative auth copy.

- Login footer: `no account?` + an explicit `Create account` action.
- Register footer: `already have one?` + an explicit `Sign in` action.
- Signup should read `?invite=` from the URL and pass it as
  `initialInvite`.

## Mobile

`AppScaffold`'s layout already handles the hamburger + drawer below `767px`.
For the rest of your UI:

- Page wrappers: prefer `px-4 sm:px-6 md:px-10 pt-5 sm:pt-7` over a
  fixed 40px gutter.
- Multi-column grids: `grid-cols-1 sm:grid-cols-3` or
  `grid-cols-1 lg:grid-cols-[2fr_1fr]` rather than locked
  `grid-template-columns: ...`.
- Modals: `w-[min(480px,calc(100vw-1.5rem))] p-4 sm:px-6 sm:pt-[22px] sm:pb-5`.
- Sparkline already stretches to 100% width via its viewBox.
- Hide non-essential row hints (`hidden sm:inline`) when they overlap
  the value column on narrow screens.


## API tokens — `TokenList` + modals

Drop-in management UI for long-lived API tokens. Backend side lives in
`inator-backend-kit` (`create_tokens_router`, `make_jwt_or_token_auth`).

```vue
<script setup lang="ts">
import { ref } from 'vue'
import {
  TokenList,
  CreateTokenModal,
  TokenRevealModal,
  RevokeTokenModal,
} from '@inator3000/ui-kit/v2'

interface Token {
  id: string
  name: string
  prefix: string
  last4: string
  created: string
  last_used: string | null
  status: 'active' | 'expired' | 'revoked'
}

const tokens = ref<Token[]>([])
const showCreate = ref(false)
const reveal = ref<{ token: string; meta: { name: string; expires?: string|null } } | null>(null)
const revoking = ref<Token | null>(null)

async function onCreate(payload: { name: string; expiresIn: string }) {
  const { plaintext, ...meta } = await api.createToken(payload)
  tokens.value.push(meta)
  reveal.value = { token: plaintext, meta }
  showCreate.value = false
}
</script>

<template>
  <TokenList :tokens="tokens" @create="showCreate = true" @revoke="t => revoking = t" />
  <CreateTokenModal v-if="showCreate" @close="showCreate = false" @submit="onCreate" />
  <TokenRevealModal v-if="reveal" :token="reveal.token" :meta="reveal.meta" @close="reveal = null" />
  <RevokeTokenModal v-if="revoking" :token="revoking" @close="revoking = null" @confirm="onRevoke" />
</template>
```

An expired token stays in the list until it is deleted. Its ⋮ menu offers
Delete instead of Revoke; Delete emits the same `revoke` event, because backend
kit's `DELETE /tokens/{id}` removes a token whatever its status. Given an
expired token, `RevokeTokenModal` asks "Delete token?", says the token already
stopped working, and wants `delete-confirm-word` (default `delete`) typed
instead of `confirm-word`. A revoked token has no menu item.

The default Quick start snippet is a command that works as shown: `curl` with
the new token in `X-API-Token` against backend-kit's `GET /api/tokens/whoami`
(1.12), which answers who the token is (v2: `whoamiPath` for another path, and
a Copy for the command). It resolves its host from `window.location.origin`.
Pass `base-url` only when the API is hosted on a different origin. The
`quickStart` slot remains available for an app-specific endpoint or a
completely custom example.

An application that knows more about a token than the kit does can show it in
one extra column. Give the `extraColumn` slot, which receives `{ token }`, and
name the column with `extra-column-title`. The column sits before Status; on
narrow screens its cell drops under the token's name. Without the slot the list
has no such column.

Its own row actions go in the same ⋮ menu as Revoke. `row-actions` returns the
items for one token (`ActionMenuOption[]`, the `ActionMenu` shape); they are
listed above Revoke, and picking one emits `rowAction` with the item's key and
the token. The list only reports the choice: confirming it and calling the API
stay with the application. Return no items for a token that has no action; a
row whose menu would be empty shows it disabled, as it already does for a
revoked token. With `can-revoke="false"` the menu holds only these items. Every
key is the application's to use, `revoke` included, except
`inator-token-revoke`: that one belongs to the kit's own Revoke/Delete item.

```vue
<TokenList
  :tokens="tokens"
  extra-column-title="Scope"
  :row-actions="t => (scopes[t.id] === 'full' ? [{ key: 'narrow', label: 'Restrict' }] : [])"
  @create="tokenManager.openCreate"
  @revoke="tokenManager.openRevoke"
  @row-action="(key, t) => key === 'narrow' && confirmNarrow(t)"
>
  <template #extraColumn="{ token }">
    <ToneChip compact>{{ scopes[token.id] }}</ToneChip>
  </template>
</TokenList>
```

Theming is inherited from your project's `--color-brand` / `--color-surface-*`
vars — same convention as the auth components.

## Invites — `InviteList` + modals

Invite management should use the shared list and modals in Settings,
not project-local input rows. Pair it with the auth footer convention
above so "use an invite" always leads to the same flow.

```vue
<script setup lang="ts">
import {
  InviteList,
  GenerateInviteModal,
  InviteRevealModal,
  RevokeInviteModal,
} from '@inator3000/ui-kit/v2'

const baseUrl = computed(() => window.location.origin)
</script>

<template>
  <InviteList
    :invites="invites"
    :base-url="baseUrl"
    @generate="showGenerateInvite = true"
    @revoke="invite => (revokingInvite = invite)"
  />
  <GenerateInviteModal v-if="showGenerateInvite" default-expiry="30d" @submit="createInvite" />
  <InviteRevealModal v-if="inviteReveal" :code="inviteReveal.code" :meta="inviteReveal.meta" :base-url="baseUrl" />
  <RevokeInviteModal v-if="revokingInvite" :invite="revokingInvite" @confirm="revokeInvite" />
</template>
```

Settings convention for inator apps:

- `Settings` / `Account` page has the signed-in user card first.
- API tokens come next when the app exposes token auth.
- Invites come after API tokens.
- App-specific settings, if any, come after Invites and stay local to the app.
