import { computed, shallowRef } from 'vue'
import {
  AutoLoadMore,
  useCursorPager,
  usePageAutoLoad,
  type PageAutoLoad,
  type PageAutoLoadPager,
} from '../../src/v2'

interface Title {
  id: string
}

// useCursorPager's result fits as it is.
const pager = useCursorPager<Title>({
  async fetchPage() {
    return { items: [], next_cursor: null, has_more: false }
  },
})
const autoLoad: PageAutoLoad = usePageAutoLoad(pager, { aheadPx: 800 })

// A pager of numbered pages fits through refs and getters.
const page = shallowRef(1)
const totalPages = shallowRef(3)
const loading = shallowRef(false)
const numbered: PageAutoLoadPager = {
  hasMore: () => page.value < totalPages.value,
  canAppend: computed(() => page.value < totalPages.value && !loading.value),
  loadingMore: loading,
  loadMoreError: () => null,
  append: () => { page.value += 1 },
  items: () => [] as readonly Title[],
}
usePageAutoLoad(numbered)
// The pager and the look-ahead may be getters or refs.
usePageAutoLoad(() => numbered, { aheadPx: shallowRef(800) })
usePageAutoLoad(numbered, { manual: () => true })

// @ts-expect-error a pager without append cannot load anything.
usePageAutoLoad({ hasMore: true, canAppend: true, loadingMore: false, loadMoreError: null })

void [AutoLoadMore, autoLoad.sentinel, autoLoad.check, autoLoad.supported, autoLoad.paused.value, autoLoad.loadNext]
