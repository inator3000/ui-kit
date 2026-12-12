# QR codes and the camera scanner

`@inator3000/ui-kit/codes` draws QR codes in the browser and reads codes from a
camera. Nothing leaves the page: the codes are made by
[lean-qr](https://github.com/davidje13/lean-qr) (MIT) from the text alone, and
read by the browser's own `BarcodeDetector` where it has one that reads QR
codes (Chrome on Android and macOS), by [jsQR](https://github.com/cozmo/jsQR)
(Apache-2.0, plain JavaScript, QR only) everywhere else, Safari among them.

It is an entry of its own with its own sheet, so the two libraries reach only
the pages that show a code. Both are optional peer dependencies:

```sh
npm install lean-qr jsqr
```

```ts
import '@inator3000/ui-kit/codes.css'
import { CodeScanner, QrCode, qrPng, qrSvg } from '@inator3000/ui-kit/codes'
```

jsQR is loaded on the first look at a picture, and only where the browser
has no detector of its own. Its last release, 1.4.0, is from April 2021: it is
small and has no dependencies, but a decoding bug or advisory there has no
upstream fix to wait for. Swapping it means changing `fallbackDetector` in
`src/codes/detector.ts` only. Neither needs a CSP exception (no WebAssembly,
no `eval`). The camera does: the page must be served over HTTPS (or from
`localhost`), and a `Permissions-Policy` that denies `camera` (the backend
kit's default `camera=()`) must allow it for the app's own origin,
`camera=(self)`.

## QrCode

A square SVG, black modules on white with the standard's quiet zone of four
modules whatever the theme, filling its box's width. Sharp at any size and in
print.

| Prop | Type | Default | |
| --- | --- | --- | --- |
| `value` | `string` | | The text the code holds. Empty draws nothing; past a version-40 code's capacity (at level M about 2,300 characters of a link, fewer of other text: about 1,400 Cyrillic, under 600 emoji) it throws, as `qrSvg` and `qrPng` do. |
| `label` | `string` | `'QR code'` | Its accessible name (`role="img"`). |
| `quiet` | `number` | `4` | The light margin, in modules; 0 when the box has its own. |

## Helpers

- `qrSvg(text, { px = 512, quiet = 4 })`: a standalone SVG document, for a download.
- `qrPng(text, { scale = 8, quiet = 4 })`: a PNG `Blob`, `scale` pixels to a module.
- `qrMatrix(text)`, `qrPath(matrix, quiet)`, `qrPixels(matrix, { scale, quiet })`:
  the modules, as an SVG path, and as RGBA pixels (what a decoder reads).
- `createCodeDetector({ formats })`: the detector `CodeScanner` uses, for a
  canvas or video of your own.
- `openCamera(deviceId?)`, `listCameras()`, `cameraPrecheck()`, `CameraError`
  (`problem`: `insecure`, `unsupported`, `denied`, `none`, `busy`, `failed`).

## CodeScanner

The camera's picture, covering the scanner's box (`object-fit: cover`), with
a square to hold the code in. It asks for the camera when mounted and
`active`, and lets go of it when inactive, unmounted, or while the tab is in
the background. It asks for the camera facing away from the user; with more
than one camera a choice of them stands under the picture, and the one chosen
is kept in `localStorage` under `storageKey` and opened next time (a kept
camera that is gone gives way to the back one). Without a picture it says
why, over the box (`role="alert"`), with Try again where trying again can
help: not HTTPS, no camera API, refused, none there, in use.

Give it a height (the picture's frame is at least 240px tall and grows with
`flex`).

| Prop | Type | Default | |
| --- | --- | --- | --- |
| `active` | `boolean` | `true` | The camera is on while it is. |
| `storageKey` | `string` | `'inator.scanner.camera'` | Where the chosen camera is kept. |
| `formats` | `string[]` | all | The kinds a native detector looks for (`qr_code`, `ean_13`…). |
| `interval` | `number` | `150` | Milliseconds between two looks at the picture. |
| `startingLabel`, `retryLabel`, `cameraLabel` | `string` | English | Its words. |
| `messages` | `Partial<Record<CameraProblem, string>>` | English | What it says for each problem. |

| Event | Payload | |
| --- | --- | --- |
| `code` | `(value, code)` | A code came into view: once, and again only after it has been out of view for a moment. |
| `codes` | `ScannedCode[]` | Every look: the codes in view, each with `box` (`left`, `top`, `width`, `height` in the scanner's CSS pixels). |
| `problem` | `CameraProblem \| null` | Why there is no picture, or `null` once there is. |

| Slot | Props | |
| --- | --- | --- |
| `overlay` | `{ codes }` | Over the picture while it shows: cards placed by each code's `box` (an "AR" view). Its children take the pointer; the rest of it lets it through. |
| `problem` | `{ problem, retry }` | In place of the message and Try again. |

Exposed: `start()`, `stop()`.

```vue
<CodeScanner @code="open">
  <template #overlay="{ codes }">
    <div v-for="code in codes" :key="code.value" class="card"
      :style="{ left: `${code.box.left}px`, top: `${code.box.top + code.box.height + 8}px` }">
      {{ code.value }}
    </div>
  </template>
</CodeScanner>
```
