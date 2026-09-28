export interface DownloadBlobOptions {
  /**
   * How long the object URL outlives the click, in milliseconds. Defaults to
   * a minute. Anything but a positive finite delay a timer can hold (up to
   * 2^31 - 1) throws a `TypeError`: a browser would revoke at once.
   */
  readonly revokeAfterMs?: number
}

// A browser reads a blob URL after the click that starts its download, not
// during it. Revoking in the same task can cancel the download in Firefox and
// Safari, or hand a save dialog that is still open a dead URL. A minute is long
// past the start and frees the blob soon enough.
const DEFAULT_REVOKE_AFTER_MS = 60_000
// Browsers store a timer delay as a signed 32-bit integer; anything larger, or
// not finite, becomes 0 and would revoke at once.
const MAX_TIMER_DELAY_MS = 2_147_483_647

/**
 * Save `blob` as a file named `filename`, through a hidden anchor attached to
 * the document (a detached one is ignored by some browsers). The object URL is
 * revoked `revokeAfterMs` after the click, not during it.
 */
export function downloadBlob(
  blob: Blob,
  filename: string,
  { revokeAfterMs = DEFAULT_REVOKE_AFTER_MS }: DownloadBlobOptions = {},
): void {
  if (!Number.isFinite(revokeAfterMs) || revokeAfterMs <= 0 || revokeAfterMs > MAX_TIMER_DELAY_MS) {
    throw new TypeError('revokeAfterMs must be a positive finite number of milliseconds up to 2147483647')
  }
  const url = URL.createObjectURL(blob)
  const link = document.createElement('a')
  link.href = url
  link.download = filename
  link.hidden = true
  document.body.appendChild(link)
  try {
    link.click()
  } finally {
    link.remove()
    setTimeout(() => URL.revokeObjectURL(url), revokeAfterMs)
  }
}
