/**
 * Decoded images, kept so the browser keeps them decoded: a photo swapped in
 * from here paints at once, without a blank frame. The last few stay (the
 * current photo and its neighbours, a few pages back).
 */
const KEEP = 8
const decoded = new Map<string, Promise<void>>()
const held = new Map<string, HTMLImageElement>()

function load(src: string): Promise<void> {
  const image = new Image()
  image.decoding = 'async'
  const ready = typeof image.decode === 'function'
    ? (image.src = src, image.decode())
    : new Promise<void>((resolve, reject) => {
        image.onload = () => resolve()
        image.onerror = () => reject(new Error('image failed'))
        image.src = src
      })
  held.set(src, image)
  return ready
}

/** Resolves once `src` is decoded (at once when it already is); rejects when it cannot load. */
export function decodePhoto(src: string): Promise<void> {
  const known = decoded.get(src)
  if (known) {
    // Most recently used goes last.
    decoded.delete(src)
    decoded.set(src, known)
    return known
  }
  const ready = load(src)
  decoded.set(src, ready)
  ready.catch(() => {
    if (decoded.get(src) === ready) {
      decoded.delete(src)
      held.delete(src)
    }
  })
  while (decoded.size > KEEP) {
    const oldest = decoded.keys().next().value
    if (oldest === undefined) break
    decoded.delete(oldest)
    held.delete(oldest)
  }
  return ready
}

/** Forget an image (an object URL that was revoked). */
export function forgetPhoto(src: string) {
  decoded.delete(src)
  held.delete(src)
}
