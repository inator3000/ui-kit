import { ref, onScopeDispose, getCurrentScope, type Ref } from 'vue'

/**
 * Single shared "now" ref that updates every `intervalMs` (default 10s).
 *
 * Use this from components that render relative timestamps so they all
 * re-render together on the same tick instead of each starting its own
 * setInterval. The timer is only running while at least one consumer
 * keeps the composable alive — last unmount stops it.
 */
const TICK_MS = 10_000

let sharedNow: Ref<number> | null = null
let timer: ReturnType<typeof setInterval> | null = null
let refCount = 0

export function useNowTick(): Ref<number> {
  if (!sharedNow) {
    sharedNow = ref(Date.now())
  }
  refCount++
  if (!timer) {
    timer = setInterval(() => {
      if (sharedNow) sharedNow.value = Date.now()
    }, TICK_MS)
  }
  if (getCurrentScope()) {
    onScopeDispose(() => {
      refCount--
      if (refCount <= 0 && timer) {
        clearInterval(timer)
        timer = null
        refCount = 0
      }
    })
  }
  return sharedNow
}
