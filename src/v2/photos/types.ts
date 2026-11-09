import type { Component } from 'vue'

/** One photo as `PhotoGallery` shows it; the application maps its API's photo onto it. */
export interface PhotoGalleryPhoto {
  id: string
  /** The small image of the grid and the viewer's first paint. */
  thumbnailUrl: string
  /** The full image of the viewer and of Download; the thumbnail without it. */
  originalUrl?: string | null
  /** The file name: the viewer's title and the downloaded file's name. */
  name?: string | null
  sizeBytes?: number | null
  width?: number | null
  height?: number | null
  /** The image's alt text; by default `"<label>, photo <n>"` (or `"Photo <n>"`). */
  alt?: string | null
}

/** Where one file of an upload the application runs stands. */
export type PhotoGalleryUploadState = 'queued' | 'uploading' | 'done' | 'failed'

/** One file of the batch the gallery emitted with `upload`, as the application reports it back. */
export interface PhotoGalleryUpload {
  name: string
  state: PhotoGalleryUploadState
  /** Why a `failed` file was not added; shown as `"<name>: <error>"`. */
  error?: string | null
}

/** One item `PhotoViewer` pages through; the application maps its photos (or documents) onto it. */
export interface PhotoViewerItem {
  id: string
  /**
   * The image the stage shows and the neighbours preload. Without it the
   * stage shows a placeholder in the same frame (a document without a preview).
   */
  previewUrl?: string | null
  /** The filmstrip's small image; the preview without it. */
  thumbnailUrl?: string | null
  /** The full-size file, loaded as `originals` says: once zoomed in, by default. */
  originalUrl?: string | null
  /** The info's heading; also the image's alt text without `alt`. */
  title?: string | null
  /** Lines under the title (a date and a place, a file's size), one per entry. */
  meta?: readonly string[] | null
  description?: string | null
  alt?: string | null
  /** What a placeholder says the item is ("PDF"); "No preview" without it. */
  placeholder?: string | null
}

/** A confirmation an action asks for, centred, before it is emitted. */
export interface PhotoViewerConfirm {
  title: string
  text: string
  /** Default "Confirm". */
  confirmLabel?: string
  /** Default "Cancel". */
  cancelLabel?: string
}

/** One of the application's actions in the viewer's top row: an icon button with a tooltip. */
export interface PhotoViewerAction {
  key: string
  /** The tooltip, the button's accessible name and the ⋯ menu's row. */
  label: string
  /** The glyph: an `<svg>` component (a `@vicons` one, or an inline one). */
  icon: Component
  /** `danger` colours it, and its confirmation, as destructive. */
  tone?: 'neutral' | 'danger'
  disabled?: boolean
  hidden?: boolean
  /** Asked first; the action is emitted only once it is confirmed. */
  confirm?: PhotoViewerConfirm | null
}
