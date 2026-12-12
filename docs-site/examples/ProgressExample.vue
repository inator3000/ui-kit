<script setup lang="ts">
import { onBeforeUnmount, ref } from 'vue'
import { Button, Progress } from '@inator3000/ui-kit/v2'

// A job of 240 items ticking along with the sheen, a fixed value, and a
// job of unknown length.
const done = ref(0)
const total = 240
let timer: ReturnType<typeof setInterval> | undefined

function start() {
  stop()
  done.value = 0
  timer = setInterval(() => {
    done.value = Math.min(total, done.value + 7)
    if (done.value >= total) stop()
  }, 120)
}

function stop() {
  if (timer) clearInterval(timer)
  timer = undefined
}

onBeforeUnmount(stop)
</script>

<template>
  <div class="ex-progress">
    <p class="ex-progress__status">
      {{ done >= total ? 'Imported' : done ? 'Importing…' : 'Ready' }}
      <span class="ex-progress__count">{{ done }} of {{ total }}</span>
    </p>
    <Progress :value="done" :max="total" :active="done > 0 && done < total" label="Import progress" />
    <Button variant="soft" size="small" @click="start">Run the import</Button>
    <p class="ex-progress__status">A fixed value, 4px tall</p>
    <Progress :value="62" :height="4" label="Storage used" />
    <p class="ex-progress__status">Unknown length</p>
    <Progress :value="null" label="Looking for the export" />
  </div>
</template>

<style scoped>
.ex-progress {
  display: grid;
  gap: 10px;
  max-width: 420px;
}

.ex-progress__status {
  display: flex;
  justify-content: space-between;
  gap: 12px;
  margin: 0;
  color: var(--color-text-muted);
  font-size: 13px;
}

.ex-progress__count {
  font-family: var(--font-mono, ui-monospace, monospace);
  color: var(--color-text-strong);
}
</style>
