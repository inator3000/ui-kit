<script setup lang="ts">
import { BuildOutline, CreateOutline } from '@vicons/ionicons5'
import { Card, CardAction, CardContent, CardHeader } from '@inator/ui-kit/v2'
</script>

<template>
  <div class="stack">
    <Card>
      <CardHeader title="Maintenance" badge="€42 spent">
        <template #icon><BuildOutline /></template>
        <template #actions>
          <CardAction label="Add maintenance"><CreateOutline /></CardAction>
        </template>
      </CardHeader>
      <CardContent><p class="text">An icon before the title, a badge beside it.</p></CardContent>
    </Card>
    <Card>
      <CardHeader title="API tokens" hint="2 active" description="Tokens let scripts and other apps call this workspace on your behalf." />
      <CardContent><p class="text">A description under the title, when the title alone does not say what the card is for.</p></CardContent>
    </Card>
  </div>
</template>

<style scoped>
.stack { display: grid; gap: 14px; }
.text { margin: 0; font-size: 14px; line-height: 1.5; }
</style>
