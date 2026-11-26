/**
 * One file in a `FileList`: picked a moment ago (`file`) or saved long since
 * (`name`, `type`, `size`, `thumbnailUrl`). Both kinds are the same row.
 */
export type FileListItem = {
  /** The row's identity across moves (a saved file's id, a picked file's own key). */
  key: string
  /** A file picked in the form: its name, type and size are the row's unless given, and a picture of it the thumbnail. */
  file?: File | null
  /** The name shown; a picked file's own name without it. */
  name?: string
  /** The MIME type, for the meta line ("image/jpeg · 356.8 KB"). */
  type?: string
  /** The size in bytes, for the meta line. */
  size?: number | null
  /** A saved photo's thumbnail (loaded through the list's `images` when given). */
  thumbnailUrl?: string | null
  /** What the picture shows, for its alt text and its Open button ("Lamp, photo 2"); the name without it. */
  label?: string
  /** Whether its picture opens (`open`), against the list's `openable`: a photo not saved yet has nothing to open. */
  openable?: boolean
  /** The line under the name instead of the type and size: an upload going, one that failed. */
  meta?: string
  /** `busy` (an upload going), `error` (the meta in the danger ink), `removed` (faded, taken off until saved). */
  state?: 'busy' | 'error' | 'removed' | null
}

/** Whether a picked file can be shown as a picture of itself. */
export function isPicturedFile(file: File | null | undefined): file is File {
  return !!file && /^image\//i.test(file.type)
}
