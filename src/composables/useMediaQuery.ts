import { ref, onMounted, onUnmounted, type Ref } from 'vue'

/**
 * Reactive matchMedia. Returns a Ref<boolean> that updates when the query
 * matches or unmatches. SSR-safe (returns false on the server).
 *
 *   const isNarrow = useMediaQuery('(max-width: 767px)')
 */
export function useMediaQuery(query: string): Ref<boolean> {
  const matches = ref(false)
  if (typeof window === 'undefined') return matches

  let mql: MediaQueryList | null = null
  const handler = (e: MediaQueryListEvent | MediaQueryList) => {
    matches.value = e.matches
  }

  onMounted(() => {
    mql = window.matchMedia(query)
    matches.value = mql.matches
    mql.addEventListener('change', handler)
  })
  onUnmounted(() => {
    mql?.removeEventListener('change', handler)
  })
  return matches
}
