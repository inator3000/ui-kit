// The data helpers from /v2 (thinginator3000's pager, loaders, polling,
// stored choices, dates) type an application's code and annotations.
import {
  localDateKey,
  parseLocalDate,
  useCursorPager,
  useStoredChoice,
  type CursorPager,
} from '../../src/v2'

interface Thing {
  id: string
  name: string
}

const pager: CursorPager<Thing> = useCursorPager<Thing>({
  async fetchPage() {
    return { items: [{ id: 'a', name: 'Server' }], next_cursor: null, has_more: false }
  },
})
const view = useStoredChoice('thinginator.things.view', ['list', 'grid'] as const, 'list')
const today: string | null = localDateKey()
const day: Date | null = parseLocalDate('2026-11-10')
void [pager, view, today, day]
