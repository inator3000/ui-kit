import { nextTick, watch, type Ref } from 'vue'

/** Ask for the next page this far before the last loaded row comes into view. */
export const TABLE_AUTO_LOAD_AHEAD_PX = 400

/** What auto-load needs of a pager; `useCursorPager`'s result fits. */
export interface TableAutoLoadPager {
  items: Readonly<Ref<readonly unknown[]>>
  canAppend: Readonly<Ref<boolean>>
  loadMoreError: Readonly<Ref<string | null>>
  append: () => PromiseLike<unknown>
}

export interface TableAutoLoadOptions {
  /**
   * The element around the `NDataTable` (a template ref). Auto-load measures
   * the table body inside it when no scroll happened: after the first page,
   * after every page, and when rows disappear locally.
   */
  container: Readonly<Ref<HTMLElement | null | undefined>>
  /** Default `TABLE_AUTO_LOAD_AHEAD_PX` (400); a negative value counts as 0. */
  aheadPx?: number
  /**
   * The rows the table shows, when they differ from the pager's items (for
   * example with locally deleted rows filtered out). Default: `pager.items`.
   */
  rows?: () => readonly unknown[]
}

export interface TableAutoLoad {
  /** The `NDataTable` `@scroll` handler. */
  onScroll: (event: Event) => void
  /** Measure the table now and ask for the next page if it ends within reach. */
  check: () => void
}

// naive-ui's scrolling table body: the virtual list with `virtual-scroll`,
// the scrollbar container without it.
const TABLE_BODY_SELECTORS = [
  '.n-data-table-base-table-body .v-vl',
  '.n-data-table-base-table-body .n-scrollbar-container',
]

function tableBody(container: HTMLElement): HTMLElement | null {
  for (const selector of TABLE_BODY_SELECTORS) {
    const body = container.querySelector<HTMLElement>(selector)
    if (body) return body
  }
  return null
}

/**
 * Near-end loading for a height-bounded `NDataTable` (`useTableHeight` and
 * `max-height`) fed by a cursor pager: the next page is requested when the
 * body is scrolled within `aheadPx` of its last row, and also without any
 * scroll while the rows do not reach that far, after the first page, after
 * each page and when rows are removed locally. Nothing is requested while a
 * page is loading, after the last page, or after a failed page until the
 * application retries it (`pager.append()`), so a broken server is not
 * polled by scrolling. A hidden table (no height) loads nothing more; call
 * `check()` when it is shown.
 */
export function useTableAutoLoad(
  pager: TableAutoLoadPager,
  options: TableAutoLoadOptions,
): TableAutoLoad {
  const aheadPx = Math.max(0, options.aheadPx ?? TABLE_AUTO_LOAD_AHEAD_PX)
  const rows = options.rows ?? (() => pager.items.value)

  function nearEnd(body: HTMLElement): boolean {
    // A hidden table (v-show, a collapsed card, an inactive tab) measures 0
    // everywhere and would look near its end after every page.
    if (body.clientHeight === 0) return false
    return body.scrollHeight - body.scrollTop - body.clientHeight <= aheadPx
  }

  function loadMore(): void {
    if (!pager.canAppend.value || pager.loadMoreError.value) return
    void pager.append()
  }

  function onScroll(event: Event): void {
    const body = event.target
    if (body instanceof HTMLElement && nearEnd(body)) loadMore()
  }

  function check(): void {
    const container = options.container.value
    const body = container ? tableBody(container) : null
    if (body && nearEnd(body)) loadMore()
  }

  async function checkAfterRender(): Promise<void> {
    // The virtual list sizes itself in the render after the rows changed.
    await nextTick()
    check()
  }

  watch(() => rows().length, checkAfterRender, { flush: 'post' })
  // A page that finished without changing the row count, or a retry that
  // cleared the error, makes the pager ready again.
  watch(
    () => pager.canAppend.value && !pager.loadMoreError.value,
    (ready) => { if (ready) void checkAfterRender() },
    { flush: 'post' },
  )

  return { onScroll, check }
}
