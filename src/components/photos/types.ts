import type { EntityId } from '../../types'

/** One photo as `PhotoGallery` shows it; the application maps its API's photo onto it. */
export interface PhotoGalleryPhoto {
  id: EntityId
  /** The small image of the grid and the lightbox's first paint. */
  thumbnailUrl: string
  /** The full image of the lightbox and of Download; the thumbnail without it. */
  originalUrl?: string | null
  /** The file name: the lightbox title and the downloaded file's name. */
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
