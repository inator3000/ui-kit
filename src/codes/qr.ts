import { correction, generate } from 'lean-qr'

// QR codes drawn in the browser with lean-qr (MIT, no network): the code is
// made here, from the text alone, and nothing is sent to a QR service.

/** A QR code as its modules: `size`×`size`, `get(x, y)` true on a dark one. */
export interface QrMatrix {
  readonly size: number
  get(x: number, y: number): boolean
}

export interface QrOptions {
  /** Light modules around the code, in modules; the standard asks for 4. */
  quiet?: number
}

/**
 * The code for `text`, at error correction M (15%: a label scuffed at a corner
 * still reads) or the higher level that fits the same size.
 */
export function qrMatrix(text: string): QrMatrix {
  if (!text) throw new RangeError('A QR code needs some text')
  return generate(text, { minCorrectionLevel: correction.M })
}

/** The dark modules as one SVG path, in a box of `size + 2·quiet` units. */
export function qrPath(code: QrMatrix, quiet = 4): string {
  const parts: string[] = []
  for (let y = 0; y < code.size; y++) {
    for (let x = 0; x < code.size; x++) {
      if (!code.get(x, y)) continue
      // One rectangle per run of dark modules in a row.
      let end = x
      while (end + 1 < code.size && code.get(end + 1, y)) end++
      parts.push(`M${x + quiet} ${y + quiet}h${end - x + 1}v1h${x - end - 1}z`)
      x = end
    }
  }
  return parts.join('')
}

/**
 * A standalone SVG document of the code for `text`, black on white, `px`
 * pixels wide (it scales without loss: print it any size).
 */
export function qrSvg(text: string, { quiet = 4, px = 512 }: QrOptions & { px?: number } = {}): string {
  const code = qrMatrix(text)
  const side = code.size + quiet * 2
  return [
    `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${side} ${side}" width="${px}" height="${px}" shape-rendering="crispEdges">`,
    `<rect width="${side}" height="${side}" fill="#fff"/>`,
    `<path d="${qrPath(code, quiet)}" fill="#000"/>`,
    '</svg>',
  ].join('')
}

/**
 * The code for `text` as a PNG, `scale` pixels to a module (8: about 300px
 * for a short link), black on white with the quiet zone.
 */
export function qrPng(text: string, { quiet = 4, scale = 8 }: QrOptions & { scale?: number } = {}): Promise<Blob> {
  const code = qrMatrix(text)
  const side = (code.size + quiet * 2) * scale
  const canvas = document.createElement('canvas')
  canvas.width = side
  canvas.height = side
  const context = canvas.getContext('2d')
  if (!context) return Promise.reject(new Error('The browser cannot draw the QR code'))
  context.fillStyle = '#fff'
  context.fillRect(0, 0, side, side)
  context.fillStyle = '#000'
  for (let y = 0; y < code.size; y++) {
    for (let x = 0; x < code.size; x++) {
      if (code.get(x, y)) context.fillRect((x + quiet) * scale, (y + quiet) * scale, scale, scale)
    }
  }
  return new Promise((resolve, reject) => {
    canvas.toBlob(blob => (blob ? resolve(blob) : reject(new Error('The browser cannot draw the QR code'))), 'image/png')
  })
}

/**
 * The code's pixels, RGBA, `scale` pixels to a module with the quiet zone,
 * as an `ImageData`'s fields: what a decoder reads.
 */
export function qrPixels(code: QrMatrix, { quiet = 4, scale = 4 }: QrOptions & { scale?: number } = {}) {
  const side = (code.size + quiet * 2) * scale
  const data = new Uint8ClampedArray(side * side * 4).fill(255)
  for (let y = 0; y < side; y++) {
    for (let x = 0; x < side; x++) {
      const mx = Math.floor(x / scale) - quiet
      const my = Math.floor(y / scale) - quiet
      if (mx >= 0 && my >= 0 && mx < code.size && my < code.size && code.get(mx, my)) {
        const at = (y * side + x) * 4
        data[at] = data[at + 1] = data[at + 2] = 0
      }
    }
  }
  return { data, width: side, height: side }
}
