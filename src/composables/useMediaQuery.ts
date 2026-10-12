import { ref, onMounted, onUnmounted, type Ref } from 'vue'

/**
 * Reactive matchMedia. Returns a Ref<boolean> that updates when the query
 * matches or unmatches. Reads false, without listening, where there is no
 * matchMedia: on the server and in jsdom, so an application's component
 * tests need no stub of their own.
 *
 *   const isNarrow = useMediaQuery('(max-width: 767px)')
 */
export function useMediaQuery(query: string): Ref<boolean> {
  // Read the query at once, so a component mounted already open (a modal
  // rendered with `show`) starts in the right layout instead of switching
  // after its first frame.
  const supported = typeof window !== 'undefined' && typeof window.matchMedia === 'function'
  const matches = ref(supported ? window.matchMedia(query).matches : false)
  if (!supported) return matches

  let mql: MediaQueryList | null = null
  const handler = (e: MediaQueryListEvent | MediaQueryList) => {
    matches.value = e.matches
  }

  onMounted(() => {
    if (typeof window.matchMedia !== 'function') return
    mql = window.matchMedia(query)
    matches.value = mql.matches
    mql.addEventListener('change', handler)
  })
  onUnmounted(() => {
    mql?.removeEventListener('change', handler)
  })
  return matches
}
