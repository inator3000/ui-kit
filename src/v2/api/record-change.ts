import { ApiError } from './error'

/** backend-kit's code (2.35.0) for a save refused because the record changed since the form was opened: a 409. */
export const RECORD_CHANGED_CODE = 'record_changed'

/** Who changed the record in the meantime, and when; null where the server does not say. */
export interface RecordChange {
  changedBy: string | null
  changedAt: string | null
  /** The user's own change, from another tab or device. */
  changedByYou: boolean
}

/**
 * The other change that made the server refuse a save (409
 * `record_changed`), or null for any other failure. For
 * `RecordChangedNotice`: `change.value = recordChange(error)`.
 */
export function recordChange(error: unknown): RecordChange | null {
  if (!(error instanceof ApiError) || error.status !== 409) return null
  const detail = (error.body as { detail?: { code?: unknown, params?: Record<string, unknown> } } | null)?.detail
  if (typeof detail !== 'object' || detail === null || detail.code !== RECORD_CHANGED_CODE) return null
  const { changed_by, changed_at, changed_by_you } = detail.params ?? {}
  return {
    changedBy: typeof changed_by === 'string' && changed_by ? changed_by : null,
    changedAt: typeof changed_at === 'string' && !Number.isNaN(Date.parse(changed_at)) ? changed_at : null,
    changedByYou: changed_by_you === true,
  }
}
