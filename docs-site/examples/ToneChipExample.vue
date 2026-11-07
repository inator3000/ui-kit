<script setup lang="ts">
import { CubeOutline, HardwareChipOutline, PricetagOutline, StarOutline, TvOutline } from '@vicons/ionicons5'
import { Card, CardRows, Icon, Row, RowTile, ToneChip } from '@inator/ui-kit/v2'

// The six tones with the dot (a state's light), compact ones with a glyph
// (a tag, a cover), one in a colour of its own (a class's), and compact
// chips at a row's trailing end, where most of them live.
</script>

<template>
  <div class="ex-chip">
    <div class="ex-chip__line">
      <ToneChip dot>neutral</ToneChip>
      <ToneChip tone="brand" dot>brand</ToneChip>
      <ToneChip tone="info" dot>info</ToneChip>
      <ToneChip tone="success" dot>success</ToneChip>
      <ToneChip tone="warning" dot>warning</ToneChip>
      <ToneChip tone="danger" dot>danger</ToneChip>
    </div>
    <div class="ex-chip__line">
      <ToneChip compact>Built-in</ToneChip>
      <ToneChip tone="brand" compact>Place</ToneChip>
      <ToneChip compact>
        <template #leading><Icon :size="12"><PricetagOutline /></Icon></template>
        homelab
      </ToneChip>
      <ToneChip tone="brand" compact>
        <template #leading><Icon :size="12"><StarOutline /></Icon></template>
        Cover
      </ToneChip>
      <ToneChip color="#7c6cff" compact>Server</ToneChip>
      <ToneChip tone="success" compact>complete</ToneChip>
    </div>
    <Card>
      <CardRows>
        <Row>
          <template #leading><RowTile><HardwareChipOutline /></RowTile></template>
          Proxmox host
          <template #trailing><ToneChip tone="warning" compact>wanted</ToneChip></template>
        </Row>
        <Row>
          <template #leading><RowTile><CubeOutline /></RowTile></template>
          Spare PSU
          <template #trailing><ToneChip tone="warning" compact>due in 3 days</ToneChip></template>
        </Row>
        <Row>
          <template #leading><RowTile><TvOutline /></RowTile></template>
          Monitor arm
          <template #trailing><ToneChip compact>here now</ToneChip></template>
        </Row>
      </CardRows>
    </Card>
  </div>
</template>

<style scoped>
.ex-chip {
  display: grid;
  gap: 14px;
}

.ex-chip__line {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  gap: 8px;
}
</style>
