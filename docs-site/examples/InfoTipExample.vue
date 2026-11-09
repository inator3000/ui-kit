<script setup lang="ts">
import { Card, CardHeader, CardRows, Icon, InfoTip, Row, ToneChip } from '@inator/ui-kit/v2'
import { CubeOutline } from '@vicons/ionicons5'

// A chip at a row's end with what a Thing's contents cost (thinginator's
// ContentsValueChip): hovering it opens the breakdown, a tap does on a
// touch screen, and the keyboard reaches it with Tab. A word in a line of
// text as the trigger, for a term that wants a definition.
const things = [
  { name: 'Camera bag', total: '€1,240', parts: '€980', inside: '€260' },
  { name: 'Tool chest', total: '€412', parts: '€412', inside: null },
]
</script>

<template>
  <div class="ex-tips">
    <Card>
      <CardHeader title="In the office" />
      <CardRows>
        <Row v-for="thing in things" :key="thing.name">
          {{ thing.name }}
          <template #trailing>
            <InfoTip>
              <template #trigger>
                <ToneChip compact>
                  <template #leading><Icon :size="12"><CubeOutline /></Icon></template>
                  {{ thing.total }} inside
                </ToneChip>
              </template>
              <dl class="ex-tips__list">
                <dt>Parts &amp; slots</dt>
                <dd>{{ thing.parts }}</dd>
                <template v-if="thing.inside">
                  <dt>Inside</dt>
                  <dd>{{ thing.inside }}</dd>
                </template>
              </dl>
            </InfoTip>
          </template>
        </Row>
      </CardRows>
    </Card>
    <p class="ex-tips__prose">
      A warranty's
      <InfoTip>
        <template #trigger><span class="ex-tips__term">grace period</span></template>
        The days after the warranty ends in which the maker still answers a claim raised before it did.
      </InfoTip>
      counts from the day of purchase.
    </p>
  </div>
</template>

<style scoped>
.ex-tips {
  display: grid;
  gap: 16px;
}
.ex-tips__list {
  display: grid;
  grid-template-columns: auto auto;
  gap: 2px 12px;
  margin: 0;
}
.ex-tips__list dt {
  color: var(--color-text-muted);
}
.ex-tips__list dd {
  margin: 0;
  font-family: var(--ik-font-mono);
  text-align: right;
}
.ex-tips__prose {
  margin: 0;
  color: var(--color-text);
  font-size: 14px;
}
.ex-tips__term {
  text-decoration: underline dotted;
  text-underline-offset: 3px;
}
</style>
