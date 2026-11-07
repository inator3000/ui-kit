<script setup lang="ts">
import { AddOutline } from '@vicons/ionicons5'
import { Card, CardAction, CardEmpty, CardHeader } from '@inator/ui-kit/v2'
</script>

<template>
  <div class="stack">
    <Card>
      <CardHeader title="Notes & tags">
        <template #actions>
          <CardAction label="Edit notes"><AddOutline /></CardAction>
        </template>
      </CardHeader>
      <CardEmpty>Add notes</CardEmpty>
    </Card>
    <Card>
      <CardHeader title="Documents" />
      <CardEmpty>Add a manual, receipt or warranty card</CardEmpty>
    </Card>
    <Card>
      <CardEmpty>No photos yet · add one</CardEmpty>
    </Card>
    <Card>
      <CardHeader title="Warranties ending" hint="next 60 days" />
      <CardEmpty :interactive="false">Nothing ends in the next 60 days.</CardEmpty>
    </Card>
  </div>
</template>

<style scoped>
.stack { display: grid; gap: 14px; }
</style>
