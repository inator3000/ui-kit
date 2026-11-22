// Finding codes in a camera's frames: the browser's own BarcodeDetector where
// it has one that reads QR codes (Chrome on Android, macOS), jsQR (pure
// JavaScript, QR only, loaded on first use) everywhere else, Safari among them.

export interface CodePoint {
  x: number
  y: number
}

/** A code seen in a frame: its text, its kind, and its corners in the frame's pixels. */
export interface DetectedCode {
  value: string
  /** BarcodeDetector's name for it: `qr_code`, `ean_13`, `code_128`… */
  format: string
  corners: readonly CodePoint[]
}

export type CodeSource = HTMLVideoElement | HTMLCanvasElement

export interface CodeDetector {
  readonly kind: 'native' | 'fallback'
  detect(source: CodeSource): Promise<DetectedCode[]>
}

interface NativeBarcode {
  rawValue: string
  format: string
  cornerPoints: readonly CodePoint[]
}
interface NativeDetector {
  detect(source: CodeSource): Promise<NativeBarcode[]>
}
interface NativeDetectorClass {
  new (options?: { formats: string[] }): NativeDetector
  getSupportedFormats(): Promise<string[]>
}

export interface CodeDetectorOptions {
  /**
   * The kinds a native detector looks for, of those it supports; all it
   * supports when left out. The fallback reads QR codes only.
   */
  formats?: readonly string[]
}

/** The best detector this browser has. */
export async function createCodeDetector(options: CodeDetectorOptions = {}): Promise<CodeDetector> {
  return (await nativeDetector(options)) ?? (await fallbackDetector())
}

async function nativeDetector({ formats }: CodeDetectorOptions): Promise<CodeDetector | null> {
  const Native = (globalThis as { BarcodeDetector?: NativeDetectorClass }).BarcodeDetector
  if (!Native) return null
  let supported: string[]
  try {
    supported = await Native.getSupportedFormats()
  } catch {
    return null
  }
  // Chrome on a desktop without a platform reader has the class and no formats.
  if (!supported.includes('qr_code')) return null
  const wanted = formats ? supported.filter(format => formats.includes(format)) : supported
  const detector = new Native({ formats: wanted.length ? wanted : ['qr_code'] })
  return {
    kind: 'native',
    async detect(source) {
      const found = await detector.detect(source)
      return found.map(code => ({ value: code.rawValue, format: code.format, corners: code.cornerPoints }))
    },
  }
}

// jsQR reads a frame of at most this many pixels across: a code a phone's
// camera fills a fifth of reads as well, several times faster than full size.
const FALLBACK_WIDTH = 720

async function fallbackDetector(): Promise<CodeDetector> {
  const { default: jsQR } = await import('jsqr')
  let canvas: HTMLCanvasElement | null = null
  return {
    kind: 'fallback',
    async detect(source) {
      const width = source instanceof HTMLVideoElement ? source.videoWidth : source.width
      const height = source instanceof HTMLVideoElement ? source.videoHeight : source.height
      if (!width || !height) return []
      const ratio = Math.min(1, FALLBACK_WIDTH / width)
      canvas ??= document.createElement('canvas')
      canvas.width = Math.round(width * ratio)
      canvas.height = Math.round(height * ratio)
      const context = canvas.getContext('2d', { willReadFrequently: true })
      if (!context) return []
      context.drawImage(source, 0, 0, canvas.width, canvas.height)
      const frame = context.getImageData(0, 0, canvas.width, canvas.height)
      const code = jsQR(frame.data, frame.width, frame.height, { inversionAttempts: 'dontInvert' })
      if (!code) return []
      const at = (point: CodePoint) => ({ x: point.x / ratio, y: point.y / ratio })
      const { topLeftCorner, topRightCorner, bottomRightCorner, bottomLeftCorner } = code.location
      return [{
        value: code.data,
        format: 'qr_code',
        corners: [topLeftCorner, topRightCorner, bottomRightCorner, bottomLeftCorner].map(at),
      }]
    },
  }
}
