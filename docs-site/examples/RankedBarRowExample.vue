<script setup lang="ts">
import { CafeOutline, CartOutline, HomeOutline, TrainOutline } from '@vicons/ionicons5'
import { Card, CardContent, CardHeader, Icon, RankedBarRow } from '@inator/ui-kit/v2'

// A card of classes ranked by how many things, each row a link to its
// class (thinginator's dashboard); and a card of what was spent, the
// figures as money in words, a glyph before each name, in the danger tone
// with one row in a colour of its own.
const classes = [
  { id: 'camera', name: 'Camera', count: 48 },
  { id: 'lens', name: 'Lens', count: 31 },
  { id: 'cable', name: 'Cable', count: 27 },
  { id: 'tool', name: 'Tool', count: 12 },
  { id: 'book', name: 'Book with a name long enough to be cut', count: 4 },
]
const spent = [
  { name: 'Groceries', icon: CartOutline, amount: 1240.5 },
  { name: 'Rent', icon: HomeOutline, amount: 980 },
  { name: 'Transport', icon: TrainOutline, amount: 312.2, color: '#c4b5fd' },
  { name: 'Coffee', icon: CafeOutline, amount: 86.4 },
]
const money = (amount: number) => amount.toLocaleString('en-US', { style: 'currency', currency: 'USD' })
</script>

<template>
  <div class="ex-ranked">
    <Card>
      <CardHeader title="Classes" hint="5 of 12" />
      <CardContent>
        <RankedBarRow
          v-for="cls in classes"
          :key="cls.id"
          :label="cls.name"
          :value="cls.count"
          :max="classes[0].count"
          :to="`/classes/${cls.id}`"
        />
      </CardContent>
    </Card>

    <Card>
      <CardHeader title="Spent" hint="October" />
      <CardContent>
        <RankedBarRow
          v-for="row in spent"
          :key="row.name"
          :label="row.name"
          :value="row.amount"
          :max="spent[0].amount"
          :value-label="money(row.amount)"
          tone="danger"
          :color="row.color"
        >
          <template #leading><Icon :size="16"><component :is="row.icon" /></Icon></template>
        </RankedBarRow>
      </CardContent>
    </Card>
  </div>
</template>

<style scoped>
.ex-ranked {
  display: grid;
  gap: 16px;
}
</style>
