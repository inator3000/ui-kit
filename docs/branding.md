# Branding guide — *inator3000 projects

Conventions for logo, favicon, and color across all sister projects
(moneyinator3000, steaminator3000, movieinator3000, …).

## Logo

Use the shared `InatorLogo` component from this kit. Each project picks
its own brand color for the prefix; the `inator` middle is always light
grey and the `3000` superscript is the shared soft gold `#f2c97d` by
default.

```vue
<script setup lang="ts">
import { InatorLogo } from '@misaka/ui-kit'
</script>

<template>
  <!-- moneyinator -->
  <InatorLogo name="Money" color="#fbbf24" :size="20" />

  <!-- steaminator -->
  <InatorLogo name="Steam" color="#63e2b7" :size="20" />

  <!-- movieinator -->
  <InatorLogo name="Movie" color="#a78bfa" :size="20" />
</template>
```

Props:

| Prop       | Type    | Default                            | Notes                                  |
|------------|---------|------------------------------------|----------------------------------------|
| `name`     | string  | —                                  | Project prefix (e.g. `"Steam"`)        |
| `color`    | string  | `var(--color-brand, #fbbf24)`     | CSS color for the prefix — defaults to the host project's brand var |
| `size`     | number  | `18`                               | Base font-size in px                   |
| `sup`      | string  | `"3000"`                           | Superscript text                       |
| `supColor` | string  | `"#f2c97d"`                        | Superscript color (keep default unless you have a strong reason) |

Each project should expose `--color-brand` (and ideally `--color-accent`)
as CSS variables on `:root` or `html`/`body`. With that in place the
logo and `BrandFooter` will both pick up the project's identity
without any per-call overrides.

Do **not** override `supColor` per-project — it ties the family
together visually. Override only if the brand color clashes hard with
gold (none of the current projects do).

Font: ui-kit **self-hosts both Inter (UI sans) and JetBrains Mono
(mono) variable fonts**, subsetted to Latin-1 + punctuation +
symbols (~75 KB Inter + ~33 KB JBM). On first import of ui-kit, an
`@font-face` rule for each is injected into `document.head`. The
default body font in ui-kit's `base.css` is `'Inter', system-ui, …`.

Consuming projects can drop their own Google Fonts `<link>` tags for
either font.

The subset is at `src/assets/fonts/JetBrainsMono-Variable.woff2` and
can be regenerated with `pyftsubset`:

```bash
curl -fsSLg -o jbm-var.ttf \
  "https://github.com/JetBrains/JetBrainsMono/raw/master/fonts/variable/JetBrainsMono%5Bwght%5D.ttf"

uv tool run --from fonttools[woff] pyftsubset jbm-var.ttf \
  --unicodes="U+0020-007F,U+00A0-00FF,U+2010-2027,U+2030-203A,U+2070-209F,U+20A0-20BF,U+2190-21FF,U+2200-22FF,U+25A0-25FF,U+2600-27BF" \
  --output-file=src/assets/fonts/JetBrainsMono-Variable.woff2 \
  --flavor=woff2 --no-hinting --desubroutinize --layout-features=''
```

## Favicon

All projects share the same favicon shape: 64×64 dark rounded square
with the project's initial letter centered in **JetBrains Mono Bold**.
The letter is drawn as a **vector `<path>`** extracted from the actual
font — no `@font-face`, no `<style>` block. This is the only format
that renders identically across browser favicon pipelines, including
Firefox-on-Linux and tab-thumbnail caches that strip stylesheets.

Template (just change the colour + glyph path):

```xml
<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 64 64">
  <rect width="64" height="64" rx="12" fill="#1c1d20"/>
  <path fill="{BRAND_COLOR}"
        transform="translate(32 32) scale(0.06 -0.06) translate(-300 -365)"
        d="{GLYPH_PATH}"/>
</svg>
```

The `transform` recipe:
1. `translate(-300 -365)` centers the glyph at the origin (glyph bbox
   spans roughly x:54–546, y:0–730 in font-units; centre ≈ (300, 365)).
2. `scale(0.06 -0.06)` shrinks 730-unit-tall cap height to ~44 px and
   flips Y (SVG goes down, font goes up).
3. `translate(32 32)` moves to the viewBox centre.

### Generating the glyph path

```bash
curl -fsSL -o jbm-bold.ttf \
  "https://github.com/JetBrains/JetBrainsMono/raw/master/fonts/ttf/JetBrainsMono-Bold.ttf"

uv tool run --from fonttools python - <<'PY'
from fontTools.ttLib import TTFont
from fontTools.pens.svgPathPen import SVGPathPen

font = TTFont('jbm-bold.ttf')
glyph_set = font.getGlyphSet()
gid = font.getBestCmap()[ord('X')]   # ← change letter here
pen = SVGPathPen(glyph_set)
glyph_set[gid].draw(pen)
print(pen.getCommands())
PY
```

Drop the printed `d="…"` into the template above.

### Existing path data

| Letter | Path (JetBrains Mono Bold) |
|--------|----------------------------|
| `M`    | `M54 0V730H217L299 416L382 730H546V0H429V307Q429 370 432.5 437.5Q436 505 441.0 568.5Q446 632 452 684L349 317H246L147 675Q156 606 163.5 510.5Q171 415 171 307V0Z` |
| `S`    | `M303 -10Q229 -10 173.5 16.0Q118 42 87.5 90.5Q57 139 57 206H180Q180 157 213.5 128.0Q247 99 303 99Q357 99 388.5 127.5Q420 156 420 204Q420 240 399.5 267.5Q379 295 341 305L243 330Q164 350 118.0 405.0Q72 460 72 536Q72 629 133.0 684.5Q194 740 296 740Q365 740 416.5 715.0Q468 690 496.0 644.5Q524 599 524 538H402Q402 580 373.0 606.0Q344 632 296 632Q249 632 221.5 606.5Q194 581 194 540Q194 506 213.5 484.0Q233 462 268 452L369 427Q450 407 496.5 347.0Q543 287 543 204Q543 139 513.5 91.0Q484 43 430.0 16.5Q376 -10 303 -10Z` |

Add new letters here as new sister projects pop up.

## Brand colors

| Project        | Hex       | Use                                |
|----------------|-----------|------------------------------------|
| moneyinator    | `#fbbf24` | brand-yellow                       |
| steaminator    | `#63e2b7` | mint                               |
| movieinator    | `#a78bfa` | purple                             |
| (shared sup)   | `#f2c97d` | "3000" superscript across all      |
| (shared bg)    | `#1c1d20` | favicon background                 |
