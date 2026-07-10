# Branding & layout guide — *inator3000 projects

How moneyinator / steaminator / movieinator / mailinator share their
look-and-feel through `@misaka/ui-kit`. Everything in here is opt-in
once you import anything from the kit; nothing else needs to be
configured per-project.

## Quick-start

```vue
<script setup lang="ts">
import {
  AppLayout, BrandFooter, InatorLogo,
  menuItem, menuGroup, menuDivider,
} from '@misaka/ui-kit'
import '@misaka/ui-kit/style.css'

const menu = [
  menuItem('Dashboard', '/'),
  menuItem('Envelopes', '/envelopes'),
  menuItem('Settings', '/settings'),
]
</script>

<template>
  <AppLayout :menu-options="menu" @menu-select="$router.push">
    <template #brand><InatorLogo name="Money" /></template>
    <template #footer><BrandFooter /></template>
    <router-view />
  </AppLayout>
</template>
```

That's the whole brand integration. Colors, font, mobile drawer, icons
all flow from the kit + your project's `--color-brand`.

## Brand color — one CSS variable

Each project defines its identity by setting `--color-brand` (and
optionally `--color-accent`) on `:root`. Everything in ui-kit that
needs a brand color reads from there, falling back to `#ffffff` if you
forgot.

| Project        | `--color-brand` | Notes                              |
|----------------|-----------------|------------------------------------|
| moneyinator    | `#fbbf24`       | yellow                             |
| steaminator    | `#63e2b7`       | mint                               |
| movieinator    | `#a78bfa`       | purple                             |
| mailinator     | `#70c0e8`       | sky blue                           |
| todoinator     | `#d87557`       | muted terracotta                   |
| netrunner      | `#22d3ee`       | CT/cyber cyan                      |
| (shared sup)   | `#f2c97d`       | "3000" superscript across all      |
| (favicon bg)   | `#1c1d20`       | dark rounded square                |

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
ui-kit (see Fonts); no `<link>` in `index.html` required.

## Footer — `BrandFooter`

```vue
<template #footer><BrandFooter /></template>
```

`VersionFooter` + "built by misaka & asuka" credit. Misaka link gets
`var(--color-brand, #ffffff)`, asuka link gets the shared `#f2c97d`.
Override per-call via `misaka-color` / `asuka-color` props.

## Auth Pages — `AuthLayout` + `AuthCard`

Use the shared auth shell for login/register pages so every inator app
has the same centered card and footer placement.

```vue
<script setup lang="ts">
import { AuthLayout, AuthCard, SignInForm, InatorLogo } from '@misaka/ui-kit'
</script>

<template>
  <AuthLayout>
    <AuthCard eyebrow="sign in" headline="Welcome back.">
      <template #brand><InatorLogo name="Steam" :size="22" /></template>
      <SignInForm @submit="onSubmit" />
    </AuthCard>
  </AuthLayout>
</template>
```

Keep page-specific copy inside `AuthCard`; do not rebuild the card chrome with
raw Naive UI components in individual apps.

## Layout — `AppLayout`

`NLayoutSider` + content on desktop. Below the **mobile breakpoint**
(default `767px`) it switches to a header bar with a hamburger +
slide-in `NDrawer` containing the same menu, brand, and footer slots.
Selecting an item in the drawer auto-closes it.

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

For ad-hoc responsive logic in your own components: `useMediaQuery`.

```ts
import { useMediaQuery } from '@misaka/ui-kit'
const isNarrow = useMediaQuery('(max-width: 640px)')
```

## Menu — `menuItem` / `menuGroup` / `menuDivider`

The icon argument is **optional** — ui-kit looks up `navIcons` by the
key's last path segment, then by lowercased label. Pass `null` to
skip the lookup explicitly.

```ts
menuItem('Dashboard', '/')             // → HomeOutline
menuItem('Envelopes', '/envelopes')    // → WalletOutline
menuItem('Library', selfLibraryPath)   // → FilmOutline (by label)
menuItem('Custom', '/x', SomeIcon)     // explicit
menuItem('No icon', '/y', null)        // skip
menuGroup('CS2 Farm', '/farm', null, [ /* children */ ])
```

### Splitting primary nav from utility actions

`AppLayout` accepts a second `bottom-menu-options` prop and renders
it as its own `NMenu` pinned to the foot of the sider (and the
mobile drawer). Use it for Settings / Sign out / anything that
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
<AppLayout
  :menu-options="menuOptions"
  :bottom-menu-options="bottomMenuOptions"
  @menu-select="…"
/>
```

Convention: don't put a username in the Sign-out label
(`Sign out (alice)`). The current user is already visible in
Settings; the label stays concise.

`navIcons` already maps the common names across all sister projects:

- generic: `dashboard`, `home`, `settings`, `stats`, `logout`, `search`, `profile`
- mail: `accounts`, `providers`, `proxies`, `services`, `domains`, `mail`, `secrets`
- money: `envelopes`, `wallets`, `transactions`, `categories`, `buckets`, `projects`, `year`, `people`
- movie: `library`, `movies`, `watchlist`, `reviews`
- trading: `inventory`, `trades`, `pipeline`, `farm`
- misc: `logs`, `tasks`, `servers`, `reports`

Add new entries to `src/components/navIcons.ts` rather than importing
icons in app code.

## Fonts — self-hosted

ui-kit ships **two variable fonts**, registered globally on first
import. No Google Fonts `<link>` needed in `index.html`.

| Font                    | Size   | Subset                                                                                          |
|-------------------------|--------|-------------------------------------------------------------------------------------------------|
| Inter Variable          | ~75 KB | Latin-1 + punctuation + superscripts + currency + arrows + math + box drawing. Weights 100–900. |
| JetBrains Mono Variable | ~33 KB | Same character set. Weights 100–800.                                                            |

`base.css` sets `body { font-family: 'Inter', system-ui, ... }`. Any
element with class `font-mono` or explicit `'JetBrains Mono'` picks up
JBM.

### Regenerating subsets

```bash
curl -fsSLg -o inter-var.ttf \
  "https://github.com/rsms/inter/raw/master/docs/font-files/InterVariable.ttf"
curl -fsSLg -o jbm-var.ttf \
  "https://github.com/JetBrains/JetBrainsMono/raw/master/fonts/variable/JetBrainsMono%5Bwght%5D.ttf"

UNI="U+0020-007F,U+00A0-00FF,U+2010-2027,U+2030-203A,U+2070-209F,U+20A0-20BF,U+2190-21FF,U+2200-22FF,U+25A0-25FF,U+2600-27BF"

uv tool run --from "fonttools[woff]" pyftsubset inter-var.ttf \
  --unicodes="$UNI" \
  --output-file=src/assets/fonts/Inter-Variable.woff2 \
  --flavor=woff2 --no-hinting --desubroutinize --layout-features=''

uv tool run --from "fonttools[woff]" pyftsubset jbm-var.ttf \
  --unicodes="$UNI" \
  --output-file=src/assets/fonts/JetBrainsMono-Variable.woff2 \
  --flavor=woff2 --no-hinting --desubroutinize --layout-features=''
```

## Favicon

Convention: 64×64 dark rounded square + project's initial letter in
JetBrains Mono Bold drawn as an SVG `<path>` extracted from the real
font outline. No `@font-face` inside the SVG, no font dependency,
renders identically in every browser favicon pipeline.

```xml
<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 64 64">
  <rect width="64" height="64" rx="12" fill="#1c1d20"/>
  <path fill="{BRAND_COLOR}"
        transform="translate(32 32) scale(0.06 -0.06) translate(-300 -365)"
        d="{GLYPH_PATH}"/>
</svg>
```

Transform recipe (applied right-to-left): center the glyph at origin
(`translate(-300 -365)` because the bbox is roughly x:54–546, y:0–730
in font units), scale + flip Y (`scale(0.06 -0.06)`), move to the
viewBox centre (`translate(32 32)`).

### Extracting a new glyph

```bash
uv tool run --from fonttools python - <<'PY'
from fontTools.ttLib import TTFont
from fontTools.pens.svgPathPen import SVGPathPen

font = TTFont('jbm-bold.ttf')
glyph_set = font.getGlyphSet()
gid = font.getBestCmap()[ord('X')]   # change letter here
pen = SVGPathPen(glyph_set)
glyph_set[gid].draw(pen)
print(pen.getCommands())
PY
```

### Cached paths

| Letter | Path |
|--------|------|
| `M` | `M54 0V730H217L299 416L382 730H546V0H429V307Q429 370 432.5 437.5Q436 505 441.0 568.5Q446 632 452 684L349 317H246L147 675Q156 606 163.5 510.5Q171 415 171 307V0Z` |
| `S` | `M303 -10Q229 -10 173.5 16.0Q118 42 87.5 90.5Q57 139 57 206H180Q180 157 213.5 128.0Q247 99 303 99Q357 99 388.5 127.5Q420 156 420 204Q420 240 399.5 267.5Q379 295 341 305L243 330Q164 350 118.0 405.0Q72 460 72 536Q72 629 133.0 684.5Q194 740 296 740Q365 740 416.5 715.0Q468 690 496.0 644.5Q524 599 524 538H402Q402 580 373.0 606.0Q344 632 296 632Q249 632 221.5 606.5Q194 581 194 540Q194 506 213.5 484.0Q233 462 268 452L369 427Q450 407 496.5 347.0Q543 287 543 204Q543 139 513.5 91.0Q484 43 430.0 16.5Q376 -10 303 -10Z` |

Add new letters here as new sister projects pop up.

## Auth — `AuthCard` + `SignInForm` / `SignUpForm`

Sign-in / sign-up flows are assembled from three pieces:

- **`AuthCard`** — glass-card chrome with three header slots (eyebrow,
  headline, tagline) and `#brand` / `#footer` slots.
- **`SignInForm`** — username + password with field-level error states.
- **`SignUpForm`** — invite + username + (optional) email + password
  with a built-in strength meter.

Everything reads `--color-brand`, `--color-surface-1`, `--color-text-*`
from the host project, so the form already matches the brand without
any per-project styling.

```vue
<script setup lang="ts">
import { AuthCard, SignInForm, InatorLogo } from '@misaka/ui-kit'

async function onSubmit({ username, password }) {
  await auth.login(username, password)
}
</script>

<template>
  <AuthCard
    eyebrow="sign in"
    headline="Welcome back."
    tagline="Your data is waiting."
  >
    <template #brand><InatorLogo name="Money" /></template>
    <SignInForm
      :loading="loading"
      :error="error"
      @submit="onSubmit"
      @forgot="$router.push('/register')"
    />
    <template #footer>
      no account?
      <router-link to="/register">use an invite</router-link>
    </template>
  </AuthCard>
</template>
```

### `SignInForm`

| Prop          | Type                | Default     | Notes |
|---------------|---------------------|-------------|-------|
| `loading`     | boolean             | `false`     | Disables submit + shows "Signing in…" |
| `error`       | string \| null      | `null`      | Field-level: `'wrong-password'`, `'unknown-user'`. Anything else renders as a generic error block. |
| `showForgot`  | boolean             | `true`      | Renders "forgot?" link on the password field |
| `submitLabel` | string              | `'Sign in'` | |

Emits: `submit({ username, password })`, `forgot()`.

### `SignUpForm`

| Prop                | Type                | Default            | Notes |
|---------------------|---------------------|--------------------|-------|
| `loading`           | boolean             | `false`            | |
| `error`             | string \| null      | `null`             | Field-level: `'bad-invite'`, `'username-taken'`, `'invalid-email'`, `'weak-password'`. Others → generic block. |
| `showInvite`        | boolean             | `true`             | Hide if the project allows open signup |
| `initialInvite`     | string              | `''`               | Pre-fill from a `?invite=` URL parameter |
| `inviteHint`        | string              | "Ask whoever runs…" | |
| `invitePlaceholder` | string              | `'WI-XXXX-XX'`     | |
| `showEmail`         | boolean             | `true`             | |
| `requireEmail`      | boolean             | `false`            | |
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

### Backdrop

The kit doesn't ship a backdrop / collage component — each project
keeps that look local. The convention is a `stage` div around the
`<AuthCard>` with the project's own background imagery + a vignette,
positioned via `position: relative; min-height: 100vh`.

Auth pages should follow the same sizing contract across all inator
apps:

- Center the card in a full viewport `.stage`.
- Keep the actual auth card box at `340px`, including padding:
  `box-sizing: border-box; width: 340px; max-width: calc(100vw - 64px)`.
- Keep the app logo inside the card width. Long names should use a
  shorter `name` prop in auth (`"Netrunner"` instead of the full product
  name) and `size="22"`.
- Put `BrandFooter` directly under `.stage`, not inside the padded card
  wrapper. Pin it with `position: absolute; bottom: 24px; left: 0;
  right: 0; text-align: center`.
- Do not put the footer under the card via `top: calc(100% + ...)`;
  that makes auth pages differ between viewport heights.

```vue
<template>
  <div class="stage">
    <div class="card-wrap">
      <AuthCard eyebrow="sign in" headline="Welcome back." tagline="Your app is waiting.">
        <template #brand><InatorLogo name="Todo" :size="22" /></template>
        <SignInForm :loading="loading" :error="error" :show-forgot="false" @submit="submit" />
        <template #footer>
          no account?
          <router-link to="/register">use an invite</router-link>
        </template>
      </AuthCard>
    </div>
    <footer class="brand-footer-wrap"><BrandFooter /></footer>
  </div>
</template>
```

```css
.stage {
  position: relative;
  min-height: 100vh;
  width: 100%;
  overflow: hidden;
  background:
    radial-gradient(circle at 50% -10%,
      color-mix(in srgb, var(--color-brand) 16%, transparent),
      transparent 36%),
    var(--app-bg);
}
.card-wrap {
  position: relative;
  display: grid;
  place-items: center;
  box-sizing: border-box;
  min-height: 100vh;
  padding: 32px;
}
.card-wrap :deep(.ak-card) {
  box-sizing: border-box;
  width: 340px;
  max-width: calc(100vw - 64px);
}
.card-wrap :deep(.inator-logo) {
  max-width: 100%;
}
.brand-footer-wrap {
  position: absolute;
  bottom: 24px;
  left: 0;
  right: 0;
  text-align: center;
}
```

Auth microcopy convention:

- Login footer: `no account?` + `use an invite`.
- Register footer: `already have one?` + `sign in`.
- Signup should read `?invite=` from the URL and pass it as
  `initialInvite`.

## Mobile

`AppLayout` already handles the hamburger + drawer below `767px`.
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
`misaka-backend-kit` (`create_tokens_router`, `make_jwt_or_token_auth`).

```vue
<script setup lang="ts">
import { ref } from 'vue'
import {
  TokenList, CreateTokenModal, TokenRevealModal, RevokeTokenModal,
} from '@misaka/ui-kit'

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

Theming is inherited from your project's `--color-brand` / `--color-surface-*`
vars — same convention as the auth components.

## Invite codes — `InviteList` + modals

Invite management should use the shared list and modals in Settings,
not project-local input rows. Pair it with the auth footer convention
above so "use an invite" always leads to the same flow.

```vue
<script setup lang="ts">
import {
  InviteList, GenerateInviteModal, InviteRevealModal, RevokeInviteModal,
} from '@misaka/ui-kit'

const baseUrl = computed(() => window.location.origin)
</script>

<template>
  <InviteList
    :invites="invites"
    :base-url="baseUrl"
    title="Invite codes"
    subtitle="Invite-only account creation for this instance."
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
- API keys come next when the app exposes token auth.
- Invite codes come after API keys.
- App-specific settings, if any, sit before tokens/invites and stay
  local to the app.
