import { ref, onMounted, onUnmounted, type Ref } from 'vue'

/**
 * Reactive matchMedia. Returns a Ref<boolean> that updates when the query
 * matches or unmatches. SSR-safe (returns false on the server).
 *
 *   const isNarrow = useMediaQuery('(max-width: 767px)')
 */
export function useMediaQuery(query: string): Ref<boolean> {
  // Read the query at once, so a component mounted already open (a modal
  // rendered with `show`) starts in the right layout instead of switching
  // after its first frame.
  const matches = ref(typeof window !== 'undefined' && typeof window.matchMedia === 'function'
    ? window.matchMedia(query).matches
    : false)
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
