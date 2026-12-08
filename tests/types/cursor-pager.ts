import {
  useCursorPager,
  type CursorPage,
  type CursorPager,
  type CursorPagerOptions,
  type CursorPagerResult,
} from '../../src/v2'

interface Item {
  id: string
}

interface ExtendedPage extends CursorPage<Item> {
  dashboard: {
    average: number | null
  }
  scope: 'personal' | 'shared'
}

type Equal<Left, Right> =
  (<Value>() => Value extends Left ? 1 : 2) extends
  (<Value>() => Value extends Right ? 1 : 2)
    ? true
    : false

type Expect<Value extends true> = Value

const extendedOptions: CursorPagerOptions<Item, ExtendedPage> = {
  async fetchPage() {
    return {
      items: [{ id: 'item-1' }],
      next_cursor: null,
      has_more: false,
      dashboard: { average: 8.5 },
      scope: 'personal',
    }
  },
}

const explicitPager = useCursorPager<Item, ExtendedPage>(extendedOptions)
const inferredPager = useCursorPager(extendedOptions)
const defaultPager = useCursorPager<Item>({
  async fetchPage() {
    return {
      items: [{ id: 'item-1' }],
      next_cursor: null,
      has_more: false,
    }
  },
})

type ExplicitPager = Expect<Equal<typeof explicitPager, CursorPager<Item, ExtendedPage>>>
type InferredPager = Expect<Equal<typeof inferredPager, CursorPager<Item, ExtendedPage>>>
type DefaultPager = Expect<Equal<typeof defaultPager, CursorPager<Item>>>
type ExplicitResult = Expect<
  Equal<Awaited<ReturnType<typeof explicitPager.reset>>, CursorPagerResult<Item, ExtendedPage>>
>
type DefaultResult = Expect<
  Equal<Awaited<ReturnType<typeof defaultPager.append>>, CursorPagerResult<Item>>
>

export type CursorPagerTypeAssertions =
  | ExplicitPager
  | InferredPager
  | DefaultPager
  | ExplicitResult
  | DefaultResult

export async function readExtendedPageMetadata(): Promise<number | null> {
  const result = await explicitPager.reset()
  return result.status === 'applied' ? result.page.dashboard.average : null
}
