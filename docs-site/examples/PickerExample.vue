<script setup lang="ts">
import { computed, ref } from 'vue'
import { Button, ListSection, Loading, Modal, ModalFooter, Row, RowTile, SearchInput } from '@inator3000/ui-kit/v2'

// A picker: a search over two groups of rows, one of them the choice, the
// footer's primary installs it. `tall` keeps the dialog one height while
// the groups change; the lists are the kit's rows in a frame.
const show = ref(false)
const query = ref('')
const picked = ref<string | null>(null)
const looking = ref(false)
const inside = ['Kingston 16GB', 'Crucial 8GB']
const others = ['Samsung 980', 'Noctua NH-U12', 'Corsair RM750']
const match = (name: string) => name.toLowerCase().includes(query.value.trim().toLowerCase())
const insideShown = computed(() => inside.filter(match))
const othersShown = computed(() => others.filter(match))
function open() {
  query.value = ''
  picked.value = null
  show.value = true
  looking.value = true
  setTimeout(() => { looking.value = false }, 600)
}
</script>

<template>
  <Button @click="open">Fill RAM</Button>
  <Modal v-model:show="show" title="Fill RAM" subtitle="Server · 1 of 4" size="compact" tall>
    <div style="display: grid; gap: 12px">
      <SearchInput v-model="query" placeholder="Search memory modules and other things…" />
      <Loading v-if="looking" compact label="Looking…" />
      <template v-else>
        <ListSection title="Already inside" :count="insideShown.length" note="stays where it is, goes into the slot">
          <Row v-for="name in insideShown" :key="name" :selected="picked === name" @activate="picked = name">
            <template #leading><RowTile>{{ name[0] }}</RowTile></template>
            {{ name }}
          </Row>
          <template v-if="!insideShown.length" #empty>Nothing inside matches.</template>
        </ListSection>
        <ListSection title="Other things" :count="othersShown.length" note="allowed, with a warning">
          <Row v-for="name in othersShown" :key="name" :selected="picked === name" @activate="picked = name">
            <template #leading><RowTile>{{ name[0] }}</RowTile></template>
            {{ name }}
          </Row>
          <template v-if="!othersShown.length" #empty>Nothing else matches.</template>
        </ListSection>
      </template>
    </div>
    <template #footer="{ requestClose }">
      <ModalFooter>
        <Button @click="requestClose">Cancel</Button>
        <Button variant="primary" :disabled="!picked" @click="show = false">Install</Button>
      </ModalFooter>
    </template>
  </Modal>
</template>
