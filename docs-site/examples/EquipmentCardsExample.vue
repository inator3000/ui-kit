<script setup lang="ts">
import { ref } from 'vue'
import { EquipmentCards, type Equipment } from '@inator3000/ui-kit/v2'
import { seeded } from './equipmentDemo'

// The cards on their own: the page decides what each action does, so here
// every one writes a line. Test connection spins its arrows while `testing`
// says so. A card with `notes` shows them; an error state shows its detail
// in red and tints the card's frame.
const items = seeded()
const testing = ref<Record<string, boolean>>({})
const last = ref('Press an action on a card.')

function test(item: Equipment) {
  testing.value = { ...testing.value, [item.id]: true }
  setTimeout(() => {
    testing.value = { ...testing.value, [item.id]: false }
    last.value = `${item.name}: ${item.state.health === 'error' ? 'connection failed' : 'connected'}`
  }, 900)
}
</script>

<template>
  <div class="ex-eqcards">
    <EquipmentCards
      :equipment="items"
      :testing="testing"
      @diagnostics="last = `Diagnostics of ${$event.name}`"
      @test="test"
      @configure="last = `Configure ${$event.name}`"
      @remove="last = `Delete ${$event.name}?`"
    />
    <p class="ex-eqcards__log" role="status">{{ last }}</p>
  </div>
</template>

<style scoped>
.ex-eqcards__log { margin: 12px 0 0; color: var(--color-text-muted); font-family: var(--ik-font-mono); font-size: 12px; }
</style>
