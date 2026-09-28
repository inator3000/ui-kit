export interface DownloadBlobOptions {
  /**
   * How long the object URL outlives the click, in milliseconds. Defaults to
   * a minute.
   */
  readonly revokeAfterMs?: number
}

// A browser reads a blob URL after the click that starts its download, not
// during it. Revoking in the same task can cancel the download in Firefox and
// Safari, or hand a save dialog that is still open a dead URL. A minute is long
// past the start and frees the blob soon enough.
const DEFAULT_REVOKE_AFTER_MS = 60_000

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
