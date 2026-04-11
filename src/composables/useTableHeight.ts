import { ref, onMounted, onUnmounted } from 'vue'

export function useTableHeight(offsetPx = 320) {
  const tableHeight = ref(600)

  function calc() {
    tableHeight.value = Math.max(300, window.innerHeight - offsetPx)
  }

  onMounted(() => {
    calc()
    window.addEventListener('resize', calc)
  })

  onUnmounted(() => {
    window.removeEventListener('resize', calc)
  })

  return tableHeight
}
