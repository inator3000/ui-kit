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

export async function collectCursorItems<T>(
  fetchPage: (
    cursor: string | null,
    context: { page: number; signal?: AbortSignal },
  ) => Promise<CursorCollectionPage<T>>,
  options: CollectCursorItemsOptions = {},
): Promise<T[]> {
  const items: T[] = []
  const maxPages = options.maxPages ?? 10_000
  if (!Number.isSafeInteger(maxPages) || maxPages < 1) {
    throw new TypeError('maxPages must be a positive safe integer')
  }

  let cursor = options.cursor ?? null
  const seenCursors = new Set<string>(cursor ? [cursor] : [])

  for (let pageNumber = 1; pageNumber <= maxPages; pageNumber += 1) {
    options.signal?.throwIfAborted()
    const page = await fetchPage(cursor, {
      page: pageNumber,
      signal: options.signal,
    })
    items.push(...page.items)
    if (!page.has_more) return items

    const nextCursor = page.next_cursor
    if (!nextCursor || seenCursors.has(nextCursor)) {
      throw new Error(
        `${options.label ?? 'Cursor endpoint'} returned an invalid pagination cursor`,
      )
    }
    seenCursors.add(nextCursor)
    cursor = nextCursor
  }

  throw new Error(`${options.label ?? 'Cursor endpoint'} exceeded ${maxPages} pages`)
}
