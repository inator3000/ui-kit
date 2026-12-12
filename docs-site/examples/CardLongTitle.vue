<script setup lang="ts">
import { Card, CardContent, CardHeader, icons, CardAction } from '@inator3000/ui-kit/v2'
</script>

<template>
  <Card>
    <CardHeader title="Patagonia Down Sweater Hoody winter jacket with hood, navy, size L" hint="×2">
      <template #actions>
        <CardAction label="Edit"><icons.edit /></CardAction>
      </template>
    </CardHeader>
    <CardContent>
      <p class="text">A long title is cut with an ellipsis; the hint and the actions keep their place.</p>
    </CardContent>
  </Card>
</template>

<style scoped>
.text { margin: 0; font-size: 14px; line-height: 1.5; }
</style>
