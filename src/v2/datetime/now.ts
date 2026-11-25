import { getCurrentScope, onScopeDispose, shallowRef, type Ref } from 'vue'

// One "now" for the examples of the preferences: it moves on each minute
// while something shows it, and stops with the last one.
const TICK_MS = 30_000
const now = shallowRef(Date.now())
let timer: ReturnType<typeof setInterval> | null = null
let users = 0

export function useNow(): Readonly<Ref<number>> {
  users += 1
  if (!timer) {
    now.value = Date.now()
    timer = setInterval(() => { now.value = Date.now() }, TICK_MS)
  }
  if (getCurrentScope()) {
    onScopeDispose(() => {
      users -= 1
      if (users <= 0 && timer) {
        clearInterval(timer)
        timer = null
        users = 0
      }
    })
  }
  return now
}
