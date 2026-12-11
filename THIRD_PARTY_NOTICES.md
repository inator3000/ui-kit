# Third-party notices

The kit's own code is MIT-licensed (see [LICENSE](LICENSE)). The package also
ships the third-party works below, each under its own licence.

## Fonts (SIL Open Font License 1.1)

`src/assets/fonts/` holds the variable WOFF2 files the kit's stylesheet loads;
the build copies them to `dist/`. The `-Cyrillic` files are subsets of the same
fonts (the Cyrillic ranges only), made for this kit; neither font has a
Reserved Font Name.

| Font | Files | Copyright | Licence text |
| --- | --- | --- | --- |
| [Inter](https://github.com/rsms/inter) | `Inter-Variable.woff2`, `Inter-Variable-Cyrillic.woff2` | Copyright (c) 2016 The Inter Project Authors | [`src/assets/fonts/LICENSE-Inter.txt`](src/assets/fonts/LICENSE-Inter.txt) |
| [JetBrains Mono](https://github.com/JetBrains/JetBrainsMono) | `JetBrainsMono-Variable.woff2`, `JetBrainsMono-Variable-Cyrillic.woff2` | Copyright 2020 The JetBrains Mono Project Authors | [`src/assets/fonts/LICENSE-JetBrainsMono.txt`](src/assets/fonts/LICENSE-JetBrainsMono.txt) |

## Icons (ISC; some glyphs MIT)

The v2 icon set (`src/v2/icons/`, bundled under `dist/vendor/lucide/`) draws
glyphs from [Lucide](https://lucide.dev): ISC License, Copyright (c) Lucide
Icons and Contributors. The glyphs Lucide derived from
[Feather](https://feathericons.com) are also under the MIT License, Copyright
(c) 2013-present Cole Bemis. Both texts, with the list of Feather-derived
glyphs: [`src/v2/icons/LICENSE-lucide.txt`](src/v2/icons/LICENSE-lucide.txt).

## Dependencies

Packages the kit depends on (`js-yaml`, MIT) or expects as peers (Vue,
Vue Router, CodeMirror, `lean-qr`, `jsqr`) are installed by the application
from their own packages, under their own licences; the kit's build does not
bundle them.
