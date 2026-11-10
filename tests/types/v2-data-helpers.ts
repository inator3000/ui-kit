// The data helpers from /v2 are the root's: an application moving off the
// root (thinginator3000's pager, loaders, polling, stored choices, dates)
// switches the import and its code and its annotations type as before.
import {
  useCursorPager as rootCursorPager,
  usePolling as rootPolling,
  useScopedLoader as rootScopedLoader,
  useStoredChoice as rootStoredChoice,
  type CursorPager as RootCursorPager,
  type EntityId,
  type LocalDateKey as RootLocalDateKey,
  type ScopedLoader as RootScopedLoader,
} from '../../src'
import {
  localDateKey,
  parseLocalDate,
  useCursorPager,
  usePolling,
  useScopedLoader,
  useStoredChoice,
  type CursorPager,
  type LocalDateKey,
  type ScopedLoader,
} from '../../src/v2'
import type { EntityId as ApiEntityId } from '../../src/api'

type Equal<Left, Right> =
  (<Value>() => Value extends Left ? 1 : 2) extends
  (<Value>() => Value extends Right ? 1 : 2)
    ? true
    : false

type Expect<Value extends true> = Value

interface Thing {
  id: string
  name: string
}

export type Checks = [
  Expect<Equal<CursorPager<Thing>, RootCursorPager<Thing>>>,
  Expect<Equal<ScopedLoader, RootScopedLoader>>,
  Expect<Equal<LocalDateKey, RootLocalDateKey>>,
  Expect<Equal<typeof useCursorPager, typeof rootCursorPager>>,
  Expect<Equal<typeof useScopedLoader, typeof rootScopedLoader>>,
  Expect<Equal<typeof usePolling, typeof rootPolling>>,
  Expect<Equal<typeof useStoredChoice, typeof rootStoredChoice>>,
  // `import type { EntityId } from '@inator/ui-kit'` becomes `/api`.
  Expect<Equal<ApiEntityId, EntityId>>,
]

const pager: CursorPager<Thing> = useCursorPager<Thing>({
  async fetchPage() {
    return { items: [{ id: 'a', name: 'Server' }], next_cursor: null, has_more: false }
  },
})
const view = useStoredChoice('thinginator.things.view', ['list', 'grid'] as const, 'list')
const today: string | null = localDateKey()
const day: Date | null = parseLocalDate('2026-11-10')
void [pager, view, today, day]
