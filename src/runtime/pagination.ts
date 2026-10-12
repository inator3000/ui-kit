export interface CursorCollectionPage<T> {
  readonly items: readonly T[]
  readonly has_more: boolean
  readonly next_cursor: string | null
}

export interface CollectCursorItemsOptions {
  cursor?: string | null
  label?: string
  maxPages?: number
  signal?: AbortSignal
}

export interface CollectCursorPagesOptions extends CollectCursorItemsOptions {
  /**
   * Stop after this many pages and return the cursor to continue from,
   * instead of reading to the end: reload the pages a list had shown, then
   * let it page on. Without it, every page is read (up to `maxPages`).
   */
  pageLimit?: number
}

export interface CursorCollection<T, TPage extends CursorCollectionPage<T> = CursorCollectionPage<T>> {
  readonly items: T[]
  /** Where the next page starts; `null` when there is none. */
  readonly nextCursor: string | null
  readonly hasMore: boolean
  /** How many pages were read. */
  readonly pages: number
  /** The first page as the endpoint returned it, for its totals or other fields. */
  readonly firstPage: TPage
}

function positiveInteger(value: number, name: string): number {
  if (!Number.isSafeInteger(value) || value < 1) {
    throw new TypeError(`${name} must be a positive safe integer`)
  }
  return value
}

/**
 * Read pages of a cursor endpoint from `cursor` on, and return the items with
 * where the collection stopped. A cursor that repeats or is missing while the
 * endpoint says there is more throws, as does reading more than `maxPages`
 * without a `pageLimit`.
 */
export async function collectCursorPages<T, TPage extends CursorCollectionPage<T> = CursorCollectionPage<T>>(
  fetchPage: (
    cursor: string | null,
    context: { page: number; signal?: AbortSignal },
  ) => Promise<TPage>,
  options: CollectCursorPagesOptions = {},
): Promise<CursorCollection<T, TPage>> {
  const maxPages = positiveInteger(options.maxPages ?? 10_000, 'maxPages')
  const pageLimit = options.pageLimit === undefined
    ? null
    : positiveInteger(options.pageLimit, 'pageLimit')
  const label = options.label ?? 'Cursor endpoint'
  const items: T[] = []
  let firstPage: TPage | null = null

  let cursor = options.cursor ?? null
  const seenCursors = new Set<string>(cursor ? [cursor] : [])

  for (let pageNumber = 1; pageNumber <= maxPages; pageNumber += 1) {
    options.signal?.throwIfAborted()
    const page = await fetchPage(cursor, {
      page: pageNumber,
      signal: options.signal,
    })
    firstPage ??= page
    items.push(...page.items)
    if (!page.has_more) {
      return { items, nextCursor: null, hasMore: false, pages: pageNumber, firstPage }
    }

    const nextCursor = page.next_cursor
    if (!nextCursor || seenCursors.has(nextCursor)) {
      throw new Error(`${label} returned an invalid pagination cursor`)
    }
    seenCursors.add(nextCursor)
    cursor = nextCursor
    if (pageNumber === pageLimit) {
      return { items, nextCursor, hasMore: true, pages: pageNumber, firstPage }
    }
  }

  throw new Error(`${label} exceeded ${maxPages} pages`)
}

/** Every item of a cursor endpoint, page after page from `cursor` on. */
export async function collectCursorItems<T>(
  fetchPage: (
    cursor: string | null,
    context: { page: number; signal?: AbortSignal },
  ) => Promise<CursorCollectionPage<T>>,
  options: CollectCursorItemsOptions = {},
): Promise<T[]> {
  return (await collectCursorPages<T>(fetchPage, options)).items
}
