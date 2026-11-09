/** The photo types an inator API takes; phones convert HEIC to JPEG when they upload. */
export const PHOTO_ACCEPT = 'image/jpeg,image/png,image/webp,image/avif'

/** Whether `file` matches an `<input accept>` list (MIME types, `type/*`, `.ext`); everything matches an empty list. */
export function matchesAccept(file: File, accept: string) {
  const rules = accept.split(',').map((rule) => rule.trim().toLowerCase()).filter(Boolean)
  if (!rules.length) return true
  const name = file.name.toLowerCase()
  const type = file.type.toLowerCase()
  return rules.some((rule) => {
    if (rule.startsWith('.')) return name.endsWith(rule)
    if (rule.endsWith('/*')) return type.startsWith(rule.slice(0, -1))
    return type === rule
  })
}

// A drag that starts inside the page — an image nudged with the mouse, say —
// can carry that image as a file too (Chrome does), so a drop zone that only
// looked for files took a photo of the page for a new upload (thinginator,
// Misaka 17830). Drop zones take files dragged in from outside the page only.
let inPage = false
let tracking = false

/**
 * Starts noting drags that begin in the page; every drop zone calls it in its
 * setup (`FileDropzone` and `PhotoGallery` do). Public for an application's
 * own drop target, together with `isOutsideFileDrag`.
 */
export function trackInPageDrags() {
  if (tracking || typeof document === 'undefined') return
  tracking = true
  document.addEventListener('dragstart', () => (inPage = true), true)
  document.addEventListener('dragend', () => (inPage = false), true)
  // A drag whose source left the page ends with no dragend reaching us; the
  // next press of the pointer is a new gesture either way.
  document.addEventListener('pointerdown', () => (inPage = false), true)
}

/** Whether this drag brings files from outside the page. */
export function isOutsideFileDrag(event: DragEvent) {
  return !inPage && !!event.dataTransfer?.types.includes('Files')
}
