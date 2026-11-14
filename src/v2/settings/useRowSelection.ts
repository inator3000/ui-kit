import { computed, ref, watch, type Ref } from 'vue'

// The rows picked for a settings list's bulk action (API tokens, Invites,
// Members, Users; any row with an `id`). What is picked is ids over every row the filter and the
// box find (`found`), loaded or not: "select all" picks all of them, rows
// loaded later come in picked, and when `found` changes only the picked
// rows still in it stay. A shift-pick picks the run of rows shown since the
// last one picked. `canPick` leaves out rows no bulk action applies to (a
// used invite): they are never picked, and "all" means all that can be.
export function useRowSelection<T extends { id: string }>(found: Readonly<Ref<T[]>>, shown: Readonly<Ref<T[]>>, canPick: (item: T) => boolean = () => true) {
  const picked = ref(new Set<string>())
  let anchor: string | null = null

  const pickable = computed(() => found.value.filter(canPick))
  const pickedItems = computed(() => found.value.filter(item => picked.value.has(item.id)))
  const allPicked = computed(() => pickable.value.length > 0 && pickedItems.value.length === pickable.value.length)
  const somePicked = computed(() => pickedItems.value.length > 0 && !allPicked.value)
  watch(found, () => {
    const still = new Set(found.value.map(item => item.id))
    const kept = [...picked.value].filter(id => still.has(id))
    if (kept.length !== picked.value.size) picked.value = new Set(kept)
  })

  function pick(item: T, on: boolean, range = false) {
    if (!canPick(item)) return
    const next = new Set(picked.value)
    const ids = shown.value.filter(canPick).map(one => one.id)
    const from = anchor ? ids.indexOf(anchor) : -1
    if (range && from >= 0) {
      const to = ids.indexOf(item.id)
      for (const id of ids.slice(Math.min(from, to), Math.max(from, to) + 1)) on ? next.add(id) : next.delete(id)
    } else on ? next.add(item.id) : next.delete(item.id)
    anchor = item.id
    picked.value = next
  }
  function pickAll(on: boolean) { picked.value = new Set(on ? pickable.value.map(item => item.id) : []) }

  return { picked, pickable, pickedItems, allPicked, somePicked, pick, pickAll, canPick }
}

export type RowSelection<T extends { id: string } = { id: string }> = ReturnType<typeof useRowSelection<T>>
